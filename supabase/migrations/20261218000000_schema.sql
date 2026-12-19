-- =============================================================================
-- Plataforma de citas: esquema, seguridad (RLS), lógica de likes/matches,
-- mensajería, notificaciones, suscripciones y administración.
-- Todas las funciones SECURITY DEFINER fijan search_path y comprueban auth.uid().
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
create type public.gender as enum ('woman', 'man', 'nonbinary', 'other');
create type public.relationship_goal as enum ('serious', 'casual', 'friendship', 'unsure');
create type public.plan as enum ('free', 'premium', 'vip');
create type public.photo_status as enum ('pending', 'approved', 'rejected');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.notification_type as enum ('like', 'match', 'message', 'visit', 'account', 'subscription', 'verification');

-- ---------- Ajustes de la aplicación (precios, límites) ----------
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values
  ('free_daily_likes', '25'),
  ('premium_daily_likes', '250'),          -- "ilimitados" en la práctica, con tope antiabuso
  ('vip_daily_likes', '1000'),
  ('premium_monthly_boosts', '1'),
  ('vip_monthly_boosts', '5'),
  ('max_photos', '9'),
  ('photo_moderation', '"post"'),           -- "pre": las fotos esperan revisión; "post": visibles y revisables
  ('show_demo_profiles', 'true'),           -- en producción: false
  ('prices', '{"premium":{"amount":999,"currency":"eur"},"vip":{"amount":1999,"currency":"eur"}}');

-- ---------- Administradores ----------
create table public.admin_users (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'moderator')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where user_id = uid);
$$;

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users on delete set null,
  action text not null,
  target_user_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------- Perfiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  birthdate date not null,
  city text not null check (char_length(city) between 2 and 80),
  city_lat double precision,          -- centro de la ciudad, nunca la ubicación exacta
  city_lon double precision,
  gender public.gender,
  show_gender boolean not null default true,
  seeking public.gender[] not null default '{}',
  age_min int not null default 18 check (age_min >= 18),
  age_max int not null default 99 check (age_max <= 120),
  max_distance_km int not null default 100 check (max_distance_km between 1 and 20000),
  bio text not null default '' check (char_length(bio) <= 600),
  hobbies text[] not null default '{}',
  interests text[] not null default '{}',
  music text[] not null default '{}',
  activities text[] not null default '{}',
  languages text[] not null default '{}',
  relationship_goal public.relationship_goal not null default 'unsure',
  main_photo_path text,
  -- campos que solo el servidor/administración puede cambiar
  photo_verified boolean not null default false,
  phone_verified boolean not null default false,
  is_suspended boolean not null default false,
  suspended_reason text,
  is_demo boolean not null default false,
  -- privacidad
  show_profile_visits boolean not null default false,
  hide_from_discovery boolean not null default false,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint age_range check (age_min <= age_max)
);
create index profiles_discovery_idx on public.profiles (is_suspended, hide_from_discovery, gender);
create index profiles_city_idx on public.profiles (city);

-- Mayores de 18: comprobado en servidor en cada alta y cambio de fecha
create or replace function public.enforce_adult()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.birthdate > (current_date - interval '18 years')::date then
    raise exception 'Debes ser mayor de 18 años' using errcode = 'check_violation';
  end if;
  if new.birthdate < (current_date - interval '120 years')::date then
    raise exception 'Fecha de nacimiento no válida' using errcode = 'check_violation';
  end if;
  new.updated_at = now();
  return new;
end $$;
create trigger profiles_adult before insert or update on public.profiles
  for each row execute function public.enforce_adult();

create or replace function public.age_of(b date) returns int language sql immutable as $$
  select date_part('year', age(current_date, b))::int;
$$;

-- distancia aproximada (km) entre centros de ciudad, redondeada a 5 km
create or replace function public.approx_km(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns int language sql immutable as $$
  select case when lat1 is null or lat2 is null then null else
    (greatest(5, round(6371 * 2 * asin(sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
    )) / 5) * 5))::int end;
$$;

-- ---------- Fotos ----------
create table public.profile_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  path text not null unique,                 -- profile-photos/<user_id>/<archivo>
  position int not null default 0,
  is_main boolean not null default false,
  status public.photo_status not null default 'approved',
  moderated_by uuid references auth.users on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  check (path like user_id::text || '/%')
);
create index profile_photos_user_idx on public.profile_photos (user_id, position);
create unique index profile_photos_one_main on public.profile_photos (user_id) where is_main;

create or replace function public.photos_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int; maxn int; mode text;
begin
  select count(*) into n from public.profile_photos where user_id = new.user_id;
  select (value #>> '{}')::int into maxn from public.app_settings where key = 'max_photos';
  if n >= coalesce(maxn, 9) then raise exception 'Has alcanzado el máximo de fotos'; end if;
  select value #>> '{}' into mode from public.app_settings where key = 'photo_moderation';
  if not public.is_admin() then
    new.status := case when mode = 'pre' then 'pending'::public.photo_status else 'approved'::public.photo_status end;
    new.moderated_by := null; new.moderated_at := null;
  end if;
  if n = 0 then new.is_main := true; end if;
  new.position := n;
  return new;
end $$;
create trigger photos_bi before insert on public.profile_photos for each row execute function public.photos_before_insert();

-- mantiene profiles.main_photo_path sincronizado
create or replace function public.photos_sync_main()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := coalesce(new.user_id, old.user_id);
begin
  update public.profiles p set main_photo_path = (
    select path from public.profile_photos where user_id = uid and is_main limit 1)
  where p.id = uid;
  return null;
end $$;
create trigger photos_sync after insert or update or delete on public.profile_photos
  for each row execute function public.photos_sync_main();

-- elegir foto principal (cambia la anterior en una sola operación)
create or replace function public.set_main_photo(photo uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profile_photos where id = photo and user_id = auth.uid()) then
    raise exception 'No autorizado';
  end if;
  update public.profile_photos set is_main = false where user_id = auth.uid() and is_main;
  update public.profile_photos set is_main = true where id = photo;
end $$;

-- ---------- Bloqueos ----------
create table public.blocks (
  blocker_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

-- ---------- Likes, descartes, favoritos ----------
create table public.likes (
  liker_id uuid not null references public.profiles on delete cascade,
  likee_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (liker_id, likee_id),
  check (liker_id <> likee_id)
);
create index likes_likee_idx on public.likes (likee_id, created_at desc);
create index likes_liker_time_idx on public.likes (liker_id, created_at desc);

create table public.passes (
  user_id uuid not null references public.profiles on delete cascade,
  target_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id)
);

create table public.favorites (
  user_id uuid not null references public.profiles on delete cascade,
  target_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id),
  check (user_id <> target_id)
);

-- ---------- Matches y conversaciones ----------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles on delete cascade,
  user_b uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  unmatched_at timestamptz,
  unique (user_a, user_b),
  check (user_a < user_b)
);
create index matches_b_idx on public.matches (user_b);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz
);

create or replace function public.is_conversation_member(conv uuid, uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c join public.matches m on m.id = c.match_id
    where c.id = conv and uid in (m.user_a, m.user_b));
$$;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  sender_id uuid not null references public.profiles on delete cascade,
  body text check (char_length(body) <= 2000),
  image_path text,                     -- chat-images/<conversation_id>/<archivo>
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (body is not null or image_path is not null),
  check (image_path is null or image_path like conversation_id::text || '/%')
);
create index messages_conv_idx on public.messages (conversation_id, created_at);

-- ---------- Notificaciones, visitas ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  type public.notification_type not null,
  actor_id uuid references public.profiles on delete cascade,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.profile_visits (
  visitor_id uuid not null references public.profiles on delete cascade,
  visited_id uuid not null references public.profiles on delete cascade,
  visited_on date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (visitor_id, visited_id, visited_on)
);

-- ---------- Denuncias y verificación ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles on delete cascade,
  target_user_id uuid not null references public.profiles on delete cascade,
  conversation_id uuid references public.conversations on delete set null,
  message_id uuid references public.messages on delete set null,
  reason text not null check (reason in ('fake', 'scam', 'harassment', 'inappropriate', 'underage', 'spam', 'other')),
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'open',
  resolved_by uuid references auth.users on delete set null,
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz not null default now(),
  check (reporter_id <> target_user_id)
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_target_idx on public.reports (target_user_id);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  selfie_path text not null,          -- verification/<user_id>/<archivo> (bucket privado)
  gesture text not null,
  status public.photo_status not null default 'pending',
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Suscripciones y pagos (solo los escribe el servidor con Stripe) ----------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  stripe_customer_id text not null,
  stripe_subscription_id text not null unique,
  plan public.plan not null,
  status text not null,               -- active, trialing, past_due, canceled, incomplete…
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id);

create table public.stripe_customers (
  user_id uuid primary key references public.profiles on delete cascade,
  stripe_customer_id text not null unique
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles on delete set null,
  stripe_invoice_id text unique,
  amount_cents int not null,
  currency text not null,
  status text not null,
  created_at timestamptz not null default now()
);

create table public.profile_boosts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index profile_boosts_active_idx on public.profile_boosts (ends_at);

-- Plan vigente: SOLO según suscripciones verificadas por el webhook de Stripe
create or replace function public.current_plan(uid uuid default auth.uid())
returns public.plan language sql stable security definer set search_path = public as $$
  select coalesce((
    select s.plan from public.subscriptions s
    where s.user_id = uid and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
    order by case s.plan when 'vip' then 2 when 'premium' then 1 else 0 end desc
    limit 1), 'free'::public.plan);
$$;

create or replace function public.setting_int(k text, fallback int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from public.app_settings where key = k), fallback);
$$;

-- ---------- Limitación antiabuso genérica ----------
create table public.rate_events (
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index rate_events_idx on public.rate_events (user_id, kind, created_at desc);

create or replace function public.check_rate(kind text, max_n int, window_s int)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from public.rate_events r
  where r.user_id = auth.uid() and r.kind = check_rate.kind and r.created_at > now() - make_interval(secs => window_s);
  if n >= max_n then raise exception 'Demasiadas acciones seguidas. Espera un momento.' using errcode = 'P0001'; end if;
  insert into public.rate_events (user_id, kind) values (auth.uid(), kind);
end $$;

-- =============================================================================
-- LÓGICA DE NEGOCIO (RPC)
-- =============================================================================

create or replace function public.assert_active_user()
returns uuid language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'Completa tu perfil primero'; end if;
  if exists (select 1 from public.profiles where id = uid and is_suspended) then raise exception 'Cuenta suspendida'; end if;
  return uid;
end $$;

create or replace function public.likes_today(uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.likes where liker_id = uid and created_at > now() - interval '24 hours';
$$;

create or replace function public.daily_like_limit(uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select case public.current_plan(uid)
    when 'vip' then public.setting_int('vip_daily_likes', 1000)
    when 'premium' then public.setting_int('premium_daily_likes', 250)
    else public.setting_int('free_daily_likes', 25) end;
$$;

-- Me gusta: crea el match automáticamente si es mutuo
create or replace function public.like_profile(target uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_active_user();
  a uuid; b uuid; m_id uuid; c_id uuid; mutual boolean; lim int; used int;
begin
  if target = uid then raise exception 'No puedes darte Me gusta'; end if;
  if not exists (select 1 from public.profiles where id = target and not is_suspended) then raise exception 'Perfil no disponible'; end if;
  if public.is_blocked_between(uid, target) then raise exception 'Perfil no disponible'; end if;
  lim := public.daily_like_limit(uid); used := public.likes_today(uid);
  if used >= lim then
    return jsonb_build_object('ok', false, 'reason', 'limit', 'limit', lim);
  end if;
  insert into public.likes (liker_id, likee_id) values (uid, target) on conflict do nothing;
  delete from public.passes where user_id = uid and target_id = target;
  mutual := exists (select 1 from public.likes where liker_id = target and likee_id = uid);
  if mutual then
    a := least(uid, target); b := greatest(uid, target);
    insert into public.matches (user_a, user_b) values (a, b)
      on conflict (user_a, user_b) do update set unmatched_at = null
      returning id into m_id;
    insert into public.conversations (match_id) values (m_id) on conflict (match_id) do nothing;
    select id into c_id from public.conversations where match_id = m_id;
    insert into public.notifications (user_id, type, actor_id, data) values
      (uid, 'match', target, jsonb_build_object('match_id', m_id, 'conversation_id', c_id)),
      (target, 'match', uid, jsonb_build_object('match_id', m_id, 'conversation_id', c_id));
  else
    -- el destinatario sabe que alguien le ha dado Me gusta; quién, solo con Premium
    -- sin actor_id: así la tabla de notificaciones no revela quién fue (eso es Premium, vía who_liked_me)
    insert into public.notifications (user_id, type) values (target, 'like');
  end if;
  return jsonb_build_object('ok', true, 'matched', mutual, 'match_id', m_id, 'conversation_id', c_id,
                            'remaining', greatest(0, lim - used - 1));
end $$;

create or replace function public.pass_profile(target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  if target = uid then return; end if;
  insert into public.passes (user_id, target_id) values (uid, target) on conflict do nothing;
end $$;

-- Deshacer la última acción (solo Premium/VIP, verificado en servidor)
create or replace function public.undo_last_action()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); last_like record; last_pass record; t uuid;
begin
  if public.current_plan(uid) = 'free' then raise exception 'Función Premium'; end if;
  select * into last_like from public.likes where liker_id = uid order by created_at desc limit 1;
  select * into last_pass from public.passes where user_id = uid order by created_at desc limit 1;
  if last_pass.user_id is not null and (last_like.liker_id is null or last_pass.created_at > last_like.created_at) then
    delete from public.passes where user_id = uid and target_id = last_pass.target_id;
    t := last_pass.target_id;
  elsif last_like.liker_id is not null then
    if exists (select 1 from public.matches where user_a = least(uid, last_like.likee_id) and user_b = greatest(uid, last_like.likee_id)) then
      raise exception 'Ya tenéis una conexión: no se puede deshacer';
    end if;
    delete from public.likes where liker_id = uid and likee_id = last_like.likee_id;
    t := last_like.likee_id;
  else
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'profile_id', t);
end $$;

-- Descubrir: excluye a uno mismo, ya vistos, bloqueos, suspendidos y matches.
-- Los filtros avanzados (verificados, idiomas, objetivo) solo se aplican con Premium/VIP.
create or replace function public.discover_profiles(
  max_results int default 20,
  only_verified boolean default false,
  goal public.relationship_goal default null,
  language text default null
) returns table (
  id uuid, display_name text, age int, city text, distance_km int, gender public.gender,
  bio text, interests text[], hobbies text[], relationship_goal public.relationship_goal,
  main_photo_path text, photo_verified boolean, is_demo boolean, boosted boolean
) language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; premium boolean; demo_ok boolean;
begin
  perform public.assert_active_user();
  select * into me from public.profiles where profiles.id = auth.uid();
  premium := public.current_plan() <> 'free';
  select coalesce((value #>> '{}')::boolean, false) into demo_ok from public.app_settings where key = 'show_demo_profiles';
  return query
  select p.id, p.display_name, public.age_of(p.birthdate), p.city,
         public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon),
         case when p.show_gender then p.gender end,
         p.bio, p.interests, p.hobbies, p.relationship_goal, p.main_photo_path, p.photo_verified, p.is_demo,
         exists (select 1 from public.profile_boosts bo where bo.user_id = p.id and now() between bo.starts_at and bo.ends_at)
  from public.profiles p
  where p.id <> me.id
    and not p.is_suspended and not p.hide_from_discovery
    and (demo_ok or not p.is_demo)
    and p.main_photo_path is not null
    and public.age_of(p.birthdate) between me.age_min and me.age_max
    and public.age_of(me.birthdate) between p.age_min and p.age_max
    and (cardinality(me.seeking) = 0 or p.gender = any (me.seeking))
    and (cardinality(p.seeking) = 0 or me.gender is null or me.gender = any (p.seeking))
    and (me.city_lat is null or p.city_lat is null
         or public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon) <= me.max_distance_km)
    and not exists (select 1 from public.likes l where l.liker_id = me.id and l.likee_id = p.id)
    and not exists (select 1 from public.passes s where s.user_id = me.id and s.target_id = p.id)
    and not public.is_blocked_between(me.id, p.id)
    and not exists (select 1 from public.matches m where m.user_a = least(me.id, p.id) and m.user_b = greatest(me.id, p.id))
    and (not premium or not only_verified or p.photo_verified)
    and (not premium or goal is null or p.relationship_goal = goal)
    and (not premium or language is null or language = any (p.languages))
  order by
    exists (select 1 from public.profile_boosts bo where bo.user_id = p.id and now() between bo.starts_at and bo.ends_at) desc,
    p.last_active_at desc
  limit least(max_results, 50);
end $$;

-- Quién me ha dado Me gusta (Premium/VIP). Free recibe solo el número.
create or replace function public.who_liked_me()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); total int;
begin
  select count(*) into total from public.likes l
  where l.likee_id = uid
    and not exists (select 1 from public.likes r where r.liker_id = uid and r.likee_id = l.liker_id)
    and not exists (select 1 from public.passes s where s.user_id = uid and s.target_id = l.liker_id)
    and not public.is_blocked_between(uid, l.liker_id);
  if public.current_plan(uid) = 'free' then
    return jsonb_build_object('locked', true, 'count', total, 'profiles', '[]'::jsonb);
  end if;
  return jsonb_build_object('locked', false, 'count', total, 'profiles', coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'age', public.age_of(p.birthdate),
           'city', p.city, 'main_photo_path', p.main_photo_path, 'liked_at', l.created_at) order by l.created_at desc)
    from public.likes l join public.profiles p on p.id = l.liker_id
    where l.likee_id = uid and not p.is_suspended
      and not exists (select 1 from public.likes r where r.liker_id = uid and r.likee_id = l.liker_id)
      and not exists (select 1 from public.passes s where s.user_id = uid and s.target_id = l.liker_id)
      and not public.is_blocked_between(uid, l.liker_id)), '[]'::jsonb));
end $$;

-- Perfil público de otra persona (sin datos sensibles); registra visita si procede
create or replace function public.view_profile(target uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); p public.profiles; me public.profiles; res jsonb;
begin
  select * into p from public.profiles where id = target;
  select * into me from public.profiles where id = uid;
  if p.id is null or (p.is_suspended and target <> uid) or public.is_blocked_between(uid, target) then
    raise exception 'Perfil no disponible';
  end if;
  res := jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'age', public.age_of(p.birthdate), 'city', p.city,
    'distance_km', public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon),
    'gender', case when p.show_gender then p.gender end, 'bio', p.bio, 'hobbies', p.hobbies,
    'interests', p.interests, 'music', p.music, 'activities', p.activities, 'languages', p.languages,
    'relationship_goal', p.relationship_goal, 'photo_verified', p.photo_verified, 'is_demo', p.is_demo,
    'liked', exists (select 1 from public.likes where liker_id = uid and likee_id = target),
    'favorite', exists (select 1 from public.favorites where user_id = uid and target_id = target),
    'match', (select jsonb_build_object('match_id', m.id, 'conversation_id', c.id) from public.matches m
              left join public.conversations c on c.match_id = m.id
              where m.user_a = least(uid, target) and m.user_b = greatest(uid, target) and m.unmatched_at is null),
    'photos', coalesce((select jsonb_agg(ph.path order by ph.is_main desc, ph.position)
               from public.profile_photos ph where ph.user_id = target and (ph.status = 'approved' or target = uid)), '[]'::jsonb));
  if target <> uid then
    insert into public.profile_visits (visitor_id, visited_id) values (uid, target) on conflict do nothing;
    if found and p.show_profile_visits then
      insert into public.notifications (user_id, type, actor_id) values (target, 'visit', uid);
    end if;
  end if;
  return res;
end $$;

-- Lista de conversaciones con último mensaje y no leídos
create or replace function public.my_conversations()
returns table (conversation_id uuid, match_id uuid, other_id uuid, other_name text, other_photo text,
               other_last_active timestamptz, last_body text, last_at timestamptz, last_sender uuid, unread int, matched_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, m.id, o.id, o.display_name, o.main_photo_path, o.last_active_at,
         lm.body, lm.created_at, lm.sender_id,
         (select count(*)::int from public.messages x where x.conversation_id = c.id and x.sender_id <> auth.uid() and x.read_at is null),
         m.created_at
  from public.matches m
  join public.conversations c on c.match_id = m.id
  join public.profiles o on o.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (select body, created_at, sender_id from public.messages where conversation_id = c.id order by created_at desc limit 1) lm on true
  where auth.uid() in (m.user_a, m.user_b) and m.unmatched_at is null
    and not public.is_blocked_between(m.user_a, m.user_b)
  order by coalesce(lm.created_at, m.created_at) desc;
$$;

create or replace function public.mark_conversation_read(conv uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_conversation_member(conv) then raise exception 'No autorizado'; end if;
  update public.messages set read_at = now() where conversation_id = conv and sender_id <> auth.uid() and read_at is null;
  update public.notifications set read_at = now()
    where user_id = auth.uid() and type = 'message' and read_at is null and data->>'conversation_id' = conv::text;
end $$;

-- Mensajes: validación, antispam y notificación
create or replace function public.messages_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.matches; other uuid;
begin
  if new.sender_id <> auth.uid() then raise exception 'No autorizado'; end if;
  select m2.* into m from public.conversations c join public.matches m2 on m2.id = c.match_id where c.id = new.conversation_id;
  if m.id is null or auth.uid() not in (m.user_a, m.user_b) then raise exception 'No autorizado'; end if;
  if m.unmatched_at is not null then raise exception 'Esta conexión ya no está activa'; end if;
  other := case when m.user_a = auth.uid() then m.user_b else m.user_a end;
  if public.is_blocked_between(auth.uid(), other) then raise exception 'No puedes escribir a esta persona'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and is_suspended) then raise exception 'Cuenta suspendida'; end if;
  perform public.check_rate('message', 30, 60);           -- máx. 30 mensajes por minuto
  new.body := nullif(btrim(new.body), '');
  new.read_at := null; new.created_at := now();
  return new;
end $$;
create trigger messages_bi before insert on public.messages for each row execute function public.messages_before_insert();

create or replace function public.messages_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare m public.matches; other uuid;
begin
  select m2.* into m from public.conversations c join public.matches m2 on m2.id = c.match_id where c.id = new.conversation_id;
  other := case when m.user_a = new.sender_id then m.user_b else m.user_a end;
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.profiles set last_active_at = now() where id = new.sender_id;
  insert into public.notifications (user_id, type, actor_id, data)
    values (other, 'message', new.sender_id, jsonb_build_object('conversation_id', new.conversation_id,
            'preview', left(coalesce(new.body, '📷'), 80)));
  return null;
end $$;
create trigger messages_ai after insert on public.messages for each row execute function public.messages_after_insert();

-- Bloquear: deshace la conexión y oculta en ambos sentidos
create or replace function public.block_user(target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  if target = uid then raise exception 'No puedes bloquearte'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (uid, target) on conflict do nothing;
  update public.matches set unmatched_at = now() where user_a = least(uid, target) and user_b = greatest(uid, target);
  delete from public.favorites where (user_id = uid and target_id = target) or (user_id = target and target_id = uid);
end $$;

create or replace function public.unmatch(match uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.matches set unmatched_at = now() where id = match and auth.uid() in (user_a, user_b);
  if not found then raise exception 'No autorizado'; end if;
end $$;

create or replace function public.report_user(target uuid, reason text, details text default null,
                                              conversation uuid default null, message uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); rid uuid;
begin
  perform public.check_rate('report', 10, 3600);
  if conversation is not null and not public.is_conversation_member(conversation) then raise exception 'No autorizado'; end if;
  insert into public.reports (reporter_id, target_user_id, reason, details, conversation_id, message_id)
    values (uid, target, reason, details, conversation, message) returning id into rid;
  return rid;
end $$;

-- Destacar perfil (Premium: 1/mes, VIP: 5/mes), 30 minutos
create or replace function public.boost_profile()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); plan public.plan := public.current_plan(uid); allowed int; used int; until timestamptz;
begin
  allowed := case plan when 'vip' then public.setting_int('vip_monthly_boosts', 5)
                       when 'premium' then public.setting_int('premium_monthly_boosts', 1) else 0 end;
  if allowed = 0 then raise exception 'Función Premium'; end if;
  select count(*) into used from public.profile_boosts where user_id = uid and starts_at > date_trunc('month', now());
  if used >= allowed then return jsonb_build_object('ok', false, 'reason', 'limit', 'allowed', allowed); end if;
  until := now() + interval '30 minutes';
  insert into public.profile_boosts (user_id, ends_at) values (uid, until);
  return jsonb_build_object('ok', true, 'ends_at', until, 'remaining', allowed - used - 1);
end $$;

create or replace function public.my_account_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'plan', public.current_plan(),
    'likes_today', public.likes_today(auth.uid()),
    'daily_like_limit', public.daily_like_limit(auth.uid()),
    'unread_notifications', (select count(*) from public.notifications where user_id = auth.uid() and read_at is null),
    'unread_messages', (select count(*) from public.messages x join public.conversations c on c.id = x.conversation_id
                        join public.matches m on m.id = c.match_id
                        where auth.uid() in (m.user_a, m.user_b) and x.sender_id <> auth.uid() and x.read_at is null),
    'is_admin', public.is_admin(),
    'subscription', (select jsonb_build_object('plan', plan, 'status', status, 'current_period_end', current_period_end,
                     'cancel_at_period_end', cancel_at_period_end) from public.subscriptions
                     where user_id = auth.uid() order by updated_at desc limit 1));
$$;

create or replace function public.touch_activity()
returns void language sql security definer set search_path = public as $$
  update public.profiles set last_active_at = now() where id = auth.uid();
$$;

-- Perfiles sospechosos (para administración): denuncias, ritmo de likes, enlaces en la bio
create or replace view public.admin_risk_view with (security_invoker = true) as
select p.id, p.display_name, p.city, p.created_at, p.is_suspended, p.photo_verified,
  (select count(*) from public.reports r where r.target_user_id = p.id and r.status in ('open', 'reviewing')) as open_reports,
  (select count(*) from public.likes l where l.liker_id = p.id and l.created_at > now() - interval '1 hour') as likes_last_hour,
  (p.bio ~* '(https?://|www\.|telegram|whatsapp|\+?\d[\d\s]{8,})') as bio_has_contact,
  (select count(*) from public.blocks b where b.blocked_id = p.id) as times_blocked
from public.profiles p;

-- =============================================================================
-- RLS
-- =============================================================================
alter table public.app_settings enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_photos enable row level security;
alter table public.blocks enable row level security;
alter table public.likes enable row level security;
alter table public.passes enable row level security;
alter table public.favorites enable row level security;
alter table public.matches enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.profile_visits enable row level security;
alter table public.reports enable row level security;
alter table public.verification_requests enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_customers enable row level security;
alter table public.payments enable row level security;
alter table public.profile_boosts enable row level security;
alter table public.rate_events enable row level security;

-- ajustes: lectura pública (precios/límites); escritura solo servidor (service_role)
create policy settings_read on public.app_settings for select using (true);

create policy admins_read on public.admin_users for select using (public.is_admin());
create policy audit_read on public.admin_audit_log for select using (public.is_admin());

-- perfiles: cada uno el suyo; los demás, vía RPC (discover_profiles/view_profile) que filtran campos.
create policy profiles_own on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_insert on public.profiles for insert with check (id = auth.uid());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- columnas protegidas: el usuario no puede cambiarlas aunque la política le deje actualizar su fila
revoke update on public.profiles from authenticated, anon;
grant update (display_name, city, city_lat, city_lon, gender, show_gender, seeking, age_min, age_max,
              max_distance_km, bio, hobbies, interests, music, activities, languages, relationship_goal,
              show_profile_visits, hide_from_discovery, last_active_at) on public.profiles to authenticated;
revoke insert on public.profiles from authenticated, anon;
grant insert (id, display_name, birthdate, city, city_lat, city_lon, gender, show_gender, seeking, age_min, age_max,
              bio, relationship_goal, languages, interests, hobbies) on public.profiles to authenticated;

-- fotos
create policy photos_own on public.profile_photos for select using (user_id = auth.uid() or public.is_admin());
-- (funciones SECURITY DEFINER: las políticas no pueden leer perfiles ajenos por RLS)
create or replace function public.profile_is_active(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = uid and not is_suspended);
$$;
create or replace function public.can_view_photo(object_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public.profile_photos ph join public.profiles p on p.id = ph.user_id
    where ph.path = object_path and (
      ph.user_id = auth.uid() or public.is_admin()
      or (ph.status = 'approved' and not p.is_suspended and not public.is_blocked_between(auth.uid(), ph.user_id))));
$$;
create policy photos_visible on public.profile_photos for select using (
  auth.uid() is not null and status = 'approved'
  and public.profile_is_active(user_id) and not public.is_blocked_between(auth.uid(), user_id));
create policy photos_insert on public.profile_photos for insert with check (user_id = auth.uid());
create policy photos_delete on public.profile_photos for delete using (user_id = auth.uid());
revoke update on public.profile_photos from authenticated, anon;
grant update (position) on public.profile_photos to authenticated;
create policy photos_update on public.profile_photos for update using (user_id = auth.uid());
revoke insert on public.profile_photos from authenticated, anon;
grant insert (user_id, path) on public.profile_photos to authenticated;

create policy blocks_own on public.blocks for select using (blocker_id = auth.uid());
create policy blocks_delete on public.blocks for delete using (blocker_id = auth.uid());

create policy likes_own on public.likes for select using (liker_id = auth.uid());
create policy passes_own on public.passes for select using (user_id = auth.uid());

create policy favorites_own on public.favorites for select using (user_id = auth.uid());
create policy favorites_insert on public.favorites for insert with check (user_id = auth.uid() and not public.is_blocked_between(user_id, target_id));
create policy favorites_delete on public.favorites for delete using (user_id = auth.uid());

create policy matches_member on public.matches for select using (auth.uid() in (user_a, user_b));
create policy conversations_member on public.conversations for select using (public.is_conversation_member(id));

create policy messages_member on public.messages for select using (public.is_conversation_member(conversation_id));
create policy messages_insert on public.messages for insert with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));
revoke update, delete on public.messages from authenticated, anon;
revoke insert on public.messages from authenticated, anon;
grant insert (conversation_id, sender_id, body, image_path) on public.messages to authenticated;

create policy notifications_own on public.notifications for select using (user_id = auth.uid());
create policy notifications_update on public.notifications for update using (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete using (user_id = auth.uid());
revoke update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

create policy visits_own on public.profile_visits for select using (
  visited_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and show_profile_visits));

create policy reports_own on public.reports for select using (reporter_id = auth.uid() or public.is_admin());

create policy verif_own on public.verification_requests for select using (user_id = auth.uid() or public.is_admin());
create policy verif_insert on public.verification_requests for insert with check (user_id = auth.uid() and status = 'pending');
revoke insert on public.verification_requests from authenticated, anon;
grant insert (user_id, selfie_path, gesture) on public.verification_requests to authenticated;

create policy subs_own on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
create policy payments_own on public.payments for select using (user_id = auth.uid() or public.is_admin());
create policy boosts_own on public.profile_boosts for select using (user_id = auth.uid());
-- stripe_customers y rate_events: sin políticas => solo service_role

-- las RPC no se exponen a usuarios anónimos
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon;

-- =============================================================================
-- STORAGE (buckets privados)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('profile-photos', 'profile-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('chat-images', 'chat-images', false, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('verification', 'verification', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- fotos de perfil: subir/borrar en tu carpeta; ver las tuyas o las aprobadas de perfiles visibles
create policy "photos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos read" on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and (
    (storage.foldername(name))[1] = auth.uid()::text or public.can_view_photo(name)));

-- imágenes del chat: solo los dos miembros de la conversación
create policy "chat upload member" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images' and public.is_conversation_member(((storage.foldername(name))[1])::uuid));
create policy "chat read member" on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and public.is_conversation_member(((storage.foldername(name))[1])::uuid));

-- selfies de verificación: el usuario sube la suya; solo administración puede verlas
create policy "verif upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "verif read admin" on storage.objects for select to authenticated
  using (bucket_id = 'verification' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- =============================================================================
-- REALTIME: mensajes y notificaciones (RLS se aplica a las suscripciones)
-- =============================================================================
alter publication supabase_realtime add table public.messages, public.notifications;

-- =============================================================================
-- ALTA: el perfil se crea en el servidor a partir de los datos del registro.
-- Si la persona es menor de 18, enforce_adult() aborta y el registro falla.
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare md jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if md ? 'display_name' and md ? 'birthdate' and md ? 'city' then
    insert into public.profiles (id, display_name, birthdate, city, city_lat, city_lon, gender, seeking, relationship_goal)
    values (new.id, left(md->>'display_name', 40), (md->>'birthdate')::date, left(md->>'city', 80),
            nullif(md->>'city_lat', '')::double precision, nullif(md->>'city_lon', '')::double precision,
            nullif(md->>'gender', '')::public.gender,
            coalesce((select array_agg(x::public.gender) from jsonb_array_elements_text(md->'seeking') x), '{}'),
            coalesce(nullif(md->>'relationship_goal', '')::public.relationship_goal, 'unsure'));
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Teléfono verificado por Supabase Auth (proveedor SMS) => marca el perfil
create or replace function public.handle_user_phone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set phone_verified = (new.phone_confirmed_at is not null) where id = new.id;
  return new;
end $$;
create trigger on_auth_user_phone after update of phone_confirmed_at on auth.users
  for each row execute function public.handle_user_phone();

-- Mensajes de contacto (formulario público, solo lo lee administración)
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject text not null check (char_length(subject) between 2 and 120),
  body text not null check (char_length(body) between 10 and 3000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
create policy contact_admin on public.contact_messages for select using (public.is_admin());

-- Intentos de inicio de sesión (limitación por correo e IP; solo el servidor con service_role)
create table public.login_attempts (
  id bigint generated always as identity primary key,
  email text not null,
  ip text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index login_attempts_email_idx on public.login_attempts (email, created_at desc);
create index login_attempts_ip_idx on public.login_attempts (ip, created_at desc);
alter table public.login_attempts enable row level security;

-- =============================================================================
-- ADMINISTRACIÓN (solo se llama desde el servidor tras comprobar is_admin)
-- =============================================================================
create or replace function public.admin_search_users(q text default '', only_flagged boolean default false, lim int default 50)
returns table (id uuid, email text, display_name text, city text, created_at timestamptz, last_active_at timestamptz,
               is_suspended boolean, is_demo boolean, photo_verified boolean, plan public.plan, open_reports bigint,
               likes_last_hour bigint, bio_has_contact boolean, times_blocked bigint)
language sql stable security definer set search_path = public as $$
  select p.id, u.email::text, p.display_name, p.city, p.created_at, p.last_active_at, p.is_suspended, p.is_demo, p.photo_verified,
         public.current_plan(p.id), r.open_reports, r.likes_last_hour, r.bio_has_contact, r.times_blocked
  from public.profiles p
  join auth.users u on u.id = p.id
  join public.admin_risk_view r on r.id = p.id
  where (q = '' or p.display_name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.id::text = q)
    and (not only_flagged or r.open_reports > 0 or r.likes_last_hour > 60 or r.bio_has_contact or r.times_blocked >= 3)
  order by (r.open_reports + r.times_blocked) desc, p.created_at desc
  limit least(lim, 200);
$$;
revoke execute on function public.admin_search_users(text, boolean, int) from public, anon, authenticated;
grant execute on function public.admin_search_users(text, boolean, int) to service_role;

create or replace function public.admin_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles where not is_demo),
    'demo_users', (select count(*) from public.profiles where is_demo),
    'active_7d', (select count(*) from public.profiles where not is_demo and last_active_at > now() - interval '7 days'),
    'new_7d', (select count(*) from public.profiles where not is_demo and created_at > now() - interval '7 days'),
    'matches', (select count(*) from public.matches),
    'messages', (select count(*) from public.messages),
    'active_subscriptions', (select count(*) from public.subscriptions where status in ('active', 'trialing')),
    'revenue_cents', (select coalesce(sum(amount_cents), 0) from public.payments where status = 'paid'),
    'open_reports', (select count(*) from public.reports where status in ('open', 'reviewing')),
    'pending_photos', (select count(*) from public.profile_photos where status = 'pending'),
    'pending_verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'unhandled_contact', (select count(*) from public.contact_messages where not handled),
    'signups_14d', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'n', (select count(*) from public.profiles where not is_demo and created_at::date = d::date)) order by d), '[]')
                    from generate_series(current_date - 13, current_date, interval '1 day') d)
  );
$$;
revoke execute on function public.admin_stats() from public, anon, authenticated;
grant execute on function public.admin_stats() to service_role;
