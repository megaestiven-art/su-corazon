-- Encuentros, citas y modo invisible. Migración ADITIVA: no borra ni modifica datos existentes.

alter type public.notification_type add value if not exists 'date';

-- =============================================================================
-- 1. MODO INVISIBLE
--    Con el modo activo, last_active_at queda congelado en el pasado. Así ninguna
--    función (chat, cerca, inicio, voz…) puede revelar que la persona está en línea.
-- =============================================================================
alter table public.profiles add column if not exists invisible_mode boolean not null default false;
grant update (invisible_mode) on public.profiles to authenticated;

create or replace function public.apply_invisible_mode()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.invisible_mode then
    new.last_active_at := case when old.invisible_mode then old.last_active_at
                               else least(old.last_active_at, now() - interval '25 hours') end;
  elsif old.invisible_mode then
    new.last_active_at := now();
  end if;
  return new;
end $$;
revoke execute on function public.apply_invisible_mode() from public, anon, authenticated;
drop trigger if exists profiles_invisible on public.profiles;
create trigger profiles_invisible before update on public.profiles
  for each row execute function public.apply_invisible_mode();

-- =============================================================================
-- 2. EDAD de 18 a 100 por defecto en los perfiles nuevos
-- =============================================================================
alter table public.profiles alter column age_max set default 100;

-- =============================================================================
-- 3. DESCUBRIR: ordenado por distancia (los perfiles destacados siguen primero)
-- =============================================================================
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
    public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon) asc nulls last,
    p.last_active_at desc
  limit least(max_results, 50);
end $$;

-- =============================================================================
-- 4. ENCUENTROS: tarjetas con foto de personas compatibles, de más cerca a más lejos.
--    A diferencia de Descubrir, conserva a quienes ya te gustan o tienen conexión contigo.
-- =============================================================================
create or replace function public.encounter_profiles(min_age int default 18, max_age int default 100, lim int default 48)
returns table (id uuid, display_name text, age int, city text, distance_km int, bio text, interests text[], main_photo_path text,
               photo_verified boolean, is_demo boolean, recently_active boolean, liked boolean, conversation_id uuid)
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; demo_ok boolean;
begin
  perform public.assert_active_user();
  select * into me from public.profiles where profiles.id = auth.uid();
  select coalesce((value #>> '{}')::boolean, false) into demo_ok from public.app_settings where key = 'show_demo_profiles';
  return query
  select p.id, p.display_name, public.age_of(p.birthdate), p.city,
         public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon), left(p.bio, 140), p.interests, p.main_photo_path,
         p.photo_verified, p.is_demo, p.last_active_at > now() - interval '24 hours',
         exists (select 1 from public.likes l where l.liker_id = me.id and l.likee_id = p.id),
         (select c.id from public.matches m join public.conversations c on c.match_id = m.id
           where m.user_a = least(me.id, p.id) and m.user_b = greatest(me.id, p.id) and m.unmatched_at is null)
  from public.profiles p
  where public._discoverable_for(me.id, p.id) and (demo_ok or not p.is_demo)
    and public.age_of(p.birthdate) between greatest(18, coalesce(min_age, 18)) and least(100, coalesce(max_age, 100))
    and public.age_of(me.birthdate) between p.age_min and p.age_max
    and (cardinality(me.seeking) = 0 or p.gender = any (me.seeking))
    and (cardinality(p.seeking) = 0 or me.gender is null or me.gender = any (p.seeking))
    and not exists (select 1 from public.passes s where s.user_id = me.id and s.target_id = p.id)
  order by public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon) asc nulls last, p.last_active_at desc
  limit greatest(1, least(coalesce(lim, 48), 60));
end $$;
revoke execute on function public.encounter_profiles(int, int, int) from public, anon;
grant execute on function public.encounter_profiles(int, int, int) to authenticated, service_role;

-- =============================================================================
-- 5. CITAS: solo entre dos personas con conexión. Se leen y escriben únicamente
--    con las funciones de abajo (tabla con RLS y sin políticas ni permisos directos).
-- =============================================================================
create table if not exists public.dates (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches on delete cascade,
  proposer_id uuid not null references public.profiles on delete cascade,
  invitee_id uuid not null references public.profiles on delete cascade,
  starts_at timestamptz not null,
  place text not null check (char_length(place) between 2 and 120),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (proposer_id <> invitee_id)
);
create index if not exists dates_match_idx on public.dates (match_id, starts_at);
create index if not exists dates_proposer_idx on public.dates (proposer_id);
create index if not exists dates_invitee_idx on public.dates (invitee_id);
alter table public.dates enable row level security;
revoke all on public.dates from anon, authenticated;

create or replace function public.propose_date(conv uuid, starts timestamptz, place text, note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); m public.matches; other uuid; d uuid;
        v_place text := btrim(coalesce(place, '')); v_note text := btrim(coalesce(note, ''));
begin
  select x.* into m from public.conversations c join public.matches x on x.id = c.match_id where c.id = conv;
  if m.id is null or uid not in (m.user_a, m.user_b) or m.unmatched_at is not null then raise exception 'Necesitáis una conexión activa'; end if;
  other := case when m.user_a = uid then m.user_b else m.user_a end;
  if public.is_blocked_between(uid, other) or not public.profile_is_active(other) then raise exception 'Perfil no disponible'; end if;
  if starts is null or starts < now() + interval '15 minutes' then raise exception 'Elige una fecha futura'; end if;
  if starts > now() + interval '1 year' then raise exception 'Elige una fecha dentro del próximo año'; end if;
  if char_length(v_place) not between 2 and 120 then raise exception 'Indica un lugar (de 2 a 120 caracteres)'; end if;
  if char_length(v_note) > 300 then raise exception 'La nota admite como máximo 300 caracteres'; end if;
  perform public.check_rate('date', 10, 3600);
  if (select count(*) from public.dates x where x.match_id = m.id and x.status = 'pending' and x.starts_at > now()) >= 3 then
    raise exception 'Ya hay 3 propuestas pendientes entre vosotros';
  end if;
  insert into public.dates (match_id, proposer_id, invitee_id, starts_at, place, note)
    values (m.id, uid, other, starts, v_place, v_note) returning id into d;
  insert into public.notifications (user_id, type, actor_id, data)
    values (other, 'date', uid, jsonb_build_object('date_id', d, 'event', 'proposed'));
  return d;
end $$;

create or replace function public.respond_date(date_id uuid, accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); d public.dates;
begin
  if accept is null then raise exception 'Respuesta no válida'; end if;
  select * into d from public.dates where id = date_id and invitee_id = uid for update;
  if d.id is null then raise exception 'No autorizado'; end if;
  if d.status <> 'pending' then raise exception 'Esta propuesta ya no está pendiente'; end if;
  if d.starts_at < now() then raise exception 'La fecha de esta cita ya ha pasado'; end if;
  if public.is_blocked_between(uid, d.proposer_id)
     or exists (select 1 from public.matches where id = d.match_id and unmatched_at is not null) then
    raise exception 'Esta conexión ya no está activa';
  end if;
  update public.dates set status = case when accept then 'accepted' else 'declined' end, responded_at = now() where id = d.id;
  insert into public.notifications (user_id, type, actor_id, data)
    values (d.proposer_id, 'date', uid, jsonb_build_object('date_id', d.id, 'event', case when accept then 'accepted' else 'declined' end));
end $$;

create or replace function public.cancel_date(date_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); d public.dates; other uuid;
begin
  select * into d from public.dates where id = date_id and uid in (proposer_id, invitee_id) for update;
  if d.id is null then raise exception 'No autorizado'; end if;
  if d.status not in ('pending', 'accepted') or (d.status = 'pending' and d.proposer_id <> uid) then raise exception 'Esta cita no se puede cancelar'; end if;
  if d.starts_at < now() then raise exception 'La fecha de esta cita ya ha pasado'; end if;
  update public.dates set status = 'cancelled', responded_at = now() where id = d.id;
  other := case when d.proposer_id = uid then d.invitee_id else d.proposer_id end;
  if not public.is_blocked_between(uid, other) and exists (select 1 from public.matches where id = d.match_id and unmatched_at is null) then
    insert into public.notifications (user_id, type, actor_id, data)
      values (other, 'date', uid, jsonb_build_object('date_id', d.id, 'event', 'cancelled'));
  end if;
end $$;

-- Al deshacer la conexión o bloquear, las citas dejan de verse para las dos personas.
create or replace function public.my_dates()
returns table (id uuid, conversation_id uuid, other_id uuid, other_name text, other_photo text, mine boolean,
               starts_at timestamptz, place text, note text, status text)
language sql stable security definer set search_path = public as $$
  select d.id, c.id, o.id, o.display_name, o.main_photo_path, d.proposer_id = auth.uid(), d.starts_at, d.place, d.note, d.status
  from public.dates d
  join public.matches m on m.id = d.match_id and m.unmatched_at is null
  join public.conversations c on c.match_id = m.id
  join public.profiles o on o.id = case when d.proposer_id = auth.uid() then d.invitee_id else d.proposer_id end
  where auth.uid() in (d.proposer_id, d.invitee_id) and not o.is_suspended
    and not public.is_blocked_between(d.proposer_id, d.invitee_id)
    and d.starts_at > now() - interval '90 days'
  order by d.starts_at desc limit 100;
$$;

revoke execute on function public.propose_date(uuid, timestamptz, text, text), public.respond_date(uuid, boolean),
  public.cancel_date(uuid), public.my_dates() from public, anon;
grant execute on function public.propose_date(uuid, timestamptz, text, text), public.respond_date(uuid, boolean),
  public.cancel_date(uuid), public.my_dates() to authenticated, service_role;

-- Dos funciones auxiliares sin search_path fijo (aviso del analizador de Supabase)
alter function public.age_of(date) set search_path = public;
alter function public.approx_km(double precision, double precision, double precision, double precision) set search_path = public;
