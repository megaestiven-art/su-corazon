-- =============================================================================
-- Actualización social: reacciones a fotos, ROSITAS (moneda virtual sin valor
-- monetario), recompensas, desbloqueos, cerca de ti, preguntas, juegos para dos,
-- llamadas de voz, comunidad y soporte. Migración ADITIVA: no borra datos.
-- =============================================================================

alter type public.notification_type add value if not exists 'game';
alter type public.notification_type add value if not exists 'voice';
alter type public.notification_type add value if not exists 'reward';
alter type public.notification_type add value if not exists 'support';
alter type public.notification_type add value if not exists 'comment';

-- ---------- Perfil: campos nuevos ----------
alter table public.profiles add column if not exists looking_for text not null default '' check (char_length(looking_for) <= 300);
alter table public.profiles add column if not exists favorite_plans text[] not null default '{}';
alter table public.profiles add column if not exists prefers_voice boolean not null default false;
grant update (looking_for, favorite_plans, prefers_voice) on public.profiles to authenticated;

alter table public.likes add column if not exists photo_id uuid references public.profile_photos on delete set null;
alter table public.reports add column if not exists comment_id uuid;

insert into public.app_settings (key, value) values
  ('rose_mystery_cost', '30'),
  ('rose_admirer_cost', '20'),
  ('rose_daily_earn_cap', '300'),
  ('mystery_daily_slots', '6')
on conflict (key) do nothing;

-- =============================================================================
-- ROSITAS
-- =============================================================================
create table public.rose_wallets (
  user_id uuid primary key references public.profiles on delete cascade,
  balance int not null default 0 check (balance >= 0),
  lifetime_earned int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.rose_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  amount int not null check (amount <> 0),
  kind text not null check (kind in ('reward', 'spend', 'admin', 'refund')),
  ref text not null,
  description text not null,
  balance_after int not null,
  created_at timestamptz not null default now()
);
create index rose_tx_user_idx on public.rose_transactions (user_id, created_at desc);

create table public.reward_tasks (
  key text primary key,
  title text not null,
  description text not null default '',
  category text not null check (category in ('profile', 'daily', 'activity', 'video', 'welcome')),
  amount int not null check (amount >= 0),
  daily_limit int,              -- null = una sola vez en la vida de la cuenta
  active boolean not null default true,
  sort int not null default 0
);
insert into public.reward_tasks (key, title, description, category, amount, daily_limit, sort) values
  ('welcome', 'Bienvenida', 'Regalo por unirte', 'welcome', 50, null, 0),
  ('profile_main_photo', 'Añadir foto principal', 'Sube una foto donde se te vea bien', 'profile', 20, null, 1),
  ('profile_extra_photos', 'Añadir más fotografías', 'Ten al menos 3 fotos', 'profile', 15, null, 2),
  ('profile_bio', 'Escribir una biografía', 'Al menos 40 caracteres sobre ti', 'profile', 15, null, 3),
  ('profile_interests', 'Completar intereses', 'Al menos 3 intereses', 'profile', 10, null, 4),
  ('profile_hobbies', 'Completar aficiones', 'Al menos 2 aficiones', 'profile', 10, null, 5),
  ('profile_music', 'Añadir música favorita', 'Al menos 1 estilo o artista', 'profile', 10, null, 6),
  ('profile_plans', 'Indicar tus planes favoritos', 'Al menos 2 planes', 'profile', 10, null, 7),
  ('profile_goal', 'Indicar qué tipo de relación buscas', 'Elige un objetivo concreto', 'profile', 5, null, 8),
  ('profile_preferences', 'Elegir preferencias', 'Indica a quién quieres conocer', 'profile', 10, null, 9),
  ('profile_looking_for', 'Qué persona deseas conocer', 'Al menos 20 caracteres', 'profile', 10, null, 10),
  ('profile_questions', 'Responder preguntas', 'Responde al menos 3 preguntas de «¿Nos conocemos?»', 'profile', 15, null, 11),
  ('daily_login', 'Entrar hoy', 'Visita diaria', 'daily', 5, 1, 20),
  ('answer_question', 'Responder una pregunta', 'Hasta 5 al día', 'activity', 3, 5, 21),
  ('play_game', 'Terminar una partida', 'Hasta 3 al día', 'activity', 10, 3, 22),
  ('video', 'Ver un vídeo recompensado', 'Solo con reproducción verificada por el proveedor', 'video', 10, 5, 30);

create table public.reward_claims (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  task_key text not null,
  period date,                  -- null en las recompensas de una sola vez
  ref text,
  amount int not null,
  created_at timestamptz not null default now()
);
-- una sola vez en la vida: evita ganar repetidamente borrando y añadiendo el mismo dato
create unique index reward_claims_once on public.reward_claims (user_id, task_key) where period is null;
create unique index reward_claims_ref on public.reward_claims (task_key, ref) where ref is not null;
create index reward_claims_day on public.reward_claims (user_id, task_key, period);

create table public.daily_challenges (
  key text primary key,
  title text not null,
  kind text not null check (kind in ('answer_question', 'send_message', 'play_game', 'react_photo')),
  target int not null check (target > 0),
  reward int not null check (reward >= 0),
  active boolean not null default true
);
insert into public.daily_challenges values
  ('answer3', 'Responde 3 preguntas de «¿Nos conocemos?»', 'answer_question', 3, 15, true),
  ('message1', 'Envía un mensaje a una de tus conexiones', 'send_message', 1, 10, true),
  ('game1', 'Termina una partida en Juguemos juntos', 'play_game', 1, 15, true),
  ('react2', 'Reacciona con un corazón a 2 fotografías', 'react_photo', 2, 10, true);

create or replace function public._wallet(uid uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.rose_wallets (user_id) values (uid) on conflict do nothing;
$$;

-- Abono interno. NO es ejecutable por los usuarios (ver REVOKE al final).
create or replace function public._grant(uid uuid, task text, amount int, daily_limit int, ref text, description text)
returns int language plpgsql security definer set search_path = public as $$
declare used int; cap int; earned int; bal int;
begin
  if amount <= 0 then return 0; end if;
  perform public._wallet(uid);
  if daily_limit is null then
    begin
      insert into public.reward_claims (user_id, task_key, period, ref, amount) values (uid, task, null, ref, amount);
    exception when unique_violation then return 0; end;
  else
    select count(*) into used from public.reward_claims where user_id = uid and task_key = task and period = current_date;
    if used >= daily_limit then return 0; end if;
    -- tope diario global de rositas por actividad (antiabuso)
    cap := public.setting_int('rose_daily_earn_cap', 300);
    select coalesce(sum(c.amount), 0) into earned from public.reward_claims c
      where c.user_id = uid and c.period = current_date;
    if earned >= cap then return 0; end if;
    amount := least(amount, cap - earned);
    begin
      insert into public.reward_claims (user_id, task_key, period, ref, amount) values (uid, task, current_date, ref, amount);
    exception when unique_violation then return 0; end;
  end if;
  update public.rose_wallets set balance = balance + amount, lifetime_earned = lifetime_earned + amount, updated_at = now()
    where user_id = uid returning balance into bal;
  insert into public.rose_transactions (user_id, amount, kind, ref, description, balance_after)
    values (uid, amount, 'reward', task, description, bal);
  return amount;
end $$;

create or replace function public._grant_task(uid uuid, task text, ref text default null)
returns int language plpgsql security definer set search_path = public as $$
declare t public.reward_tasks;
begin
  select * into t from public.reward_tasks where key = task and active;
  if t.key is null then return 0; end if;
  return public._grant(uid, t.key, t.amount, t.daily_limit, ref, t.title);
end $$;

-- Cargo interno con comprobación de saldo (atómico: nunca deja saldo negativo)
create or replace function public._spend(uid uuid, amount int, ref text, description text)
returns int language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  if amount <= 0 then return (select balance from public.rose_wallets where user_id = uid); end if;
  perform public._wallet(uid);
  update public.rose_wallets set balance = balance - amount, updated_at = now()
    where user_id = uid and balance >= amount returning balance into bal;
  if bal is null then raise exception 'No tienes suficientes rositas' using errcode = 'P0001'; end if;
  insert into public.rose_transactions (user_id, amount, kind, ref, description, balance_after)
    values (uid, -amount, 'spend', ref, description, bal);
  return bal;
end $$;

create or replace function public.my_roses()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  perform public._wallet(uid);
  return jsonb_build_object(
    'balance', (select balance from public.rose_wallets where user_id = uid),
    'lifetime', (select lifetime_earned from public.rose_wallets where user_id = uid),
    'earned_today', (select coalesce(sum(amount), 0) from public.reward_claims where user_id = uid and period = current_date),
    'daily_cap', public.setting_int('rose_daily_earn_cap', 300),
    'history', coalesce((select jsonb_agg(t order by t.created_at desc) from (
        select amount, kind, description, balance_after, created_at from public.rose_transactions
        where user_id = uid order by created_at desc limit 50) t), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('key', r.key, 'title', r.title, 'description', r.description,
        'category', r.category, 'amount', r.amount, 'daily_limit', r.daily_limit,
        'done_today', (select count(*) from public.reward_claims c where c.user_id = uid and c.task_key = r.key and c.period = current_date),
        'done_ever', exists (select 1 from public.reward_claims c where c.user_id = uid and c.task_key = r.key)) order by r.sort)
      from public.reward_tasks r where r.active), '[]'::jsonb));
end $$;

-- Entrada diaria (+ regalo de bienvenida la primera vez)
create or replace function public.claim_daily_login()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); w int; d int;
begin
  w := public._grant_task(uid, 'welcome');
  d := public._grant_task(uid, 'daily_login');
  return jsonb_build_object('welcome', w, 'daily', d, 'balance', (select balance from public.rose_wallets where user_id = uid));
end $$;

-- ---------- Progreso del perfil (servidor decide qué está completo) ----------
create table public.questions (
  id int generated always as identity primary key,
  category text not null check (category in ('romanticas', 'divertidas', 'personales', 'aventureras', 'profundas', 'rompehielos')),
  text text not null unique,
  active boolean not null default true
);
create table public.user_answers (
  user_id uuid not null references public.profiles on delete cascade,
  question_id int not null references public.questions on delete cascade,
  answer text not null check (char_length(answer) between 1 and 300),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create table public.question_views (
  user_id uuid not null references public.profiles on delete cascade,
  question_id int not null references public.questions on delete cascade,
  shown_at timestamptz not null default now()
);
create index question_views_idx on public.question_views (user_id, shown_at desc);

create or replace function public.profile_completion(uid uuid default auth.uid())
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.profiles; nphotos int; nans int; items jsonb; done int := 0; total int := 0; r record;
begin
  select * into p from public.profiles where id = uid;
  if p.id is null then return null; end if;
  select count(*) into nphotos from public.profile_photos where user_id = uid and status <> 'rejected';
  select count(*) into nans from public.user_answers where user_id = uid;
  items := '[]'::jsonb;
  for r in
    select t.key, t.title, t.amount, case t.key
      when 'profile_main_photo' then p.main_photo_path is not null
      when 'profile_extra_photos' then nphotos >= 3
      when 'profile_bio' then char_length(btrim(p.bio)) >= 40
      when 'profile_interests' then cardinality(p.interests) >= 3
      when 'profile_hobbies' then cardinality(p.hobbies) >= 2
      when 'profile_music' then cardinality(p.music) >= 1
      when 'profile_plans' then cardinality(p.favorite_plans) >= 2
      when 'profile_goal' then p.relationship_goal <> 'unsure'
      when 'profile_preferences' then cardinality(p.seeking) >= 1
      when 'profile_looking_for' then char_length(btrim(p.looking_for)) >= 20
      when 'profile_questions' then nans >= 3
      else false end as ok,
      exists (select 1 from public.reward_claims c where c.user_id = uid and c.task_key = t.key) as claimed
    from public.reward_tasks t where t.category = 'profile' and t.active order by t.sort
  loop
    total := total + 1; if r.ok then done := done + 1; end if;
    items := items || jsonb_build_object('key', r.key, 'title', r.title, 'amount', r.amount, 'done', r.ok, 'claimed', r.claimed);
  end loop;
  return jsonb_build_object('percent', case when total = 0 then 100 else round(done * 100.0 / total) end, 'items', items);
end $$;

-- Cobra las recompensas de perfil que estén completas y aún no cobradas (una sola vez cada una)
create or replace function public.claim_profile_rewards()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); c jsonb; it jsonb; got int := 0; n int; titles text[] := '{}';
begin
  c := public.profile_completion(uid);
  for it in select * from jsonb_array_elements(c->'items') loop
    if (it->>'done')::boolean and not (it->>'claimed')::boolean then
      n := public._grant_task(uid, it->>'key');
      if n > 0 then got := got + n; titles := titles || (it->>'title'); end if;
    end if;
  end loop;
  return jsonb_build_object('earned', got, 'titles', to_jsonb(titles), 'balance', (select balance from public.rose_wallets where user_id = uid),
                            'completion', public.profile_completion(uid));
end $$;

-- ---------- Retos diarios (progreso calculado con la actividad real de hoy) ----------
create or replace function public._challenge_progress(uid uuid, kind text)
returns int language plpgsql stable security definer set search_path = public as $$
begin
  return case kind
    when 'answer_question' then (select count(*) from public.user_answers where user_id = uid and created_at::date = current_date)
    when 'send_message' then (select count(*) from public.messages where sender_id = uid and created_at::date = current_date)
    when 'play_game' then (select count(*) from public.game_sessions where status = 'finished' and uid in (player_a, player_b) and updated_at::date = current_date)
    when 'react_photo' then (select count(*) from public.likes where liker_id = uid and photo_id is not null and created_at::date = current_date)
    else 0 end::int;
end $$;

create or replace function public.my_challenges()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('key', d.key, 'title', d.title, 'target', d.target, 'reward', d.reward,
      'progress', least(d.target, public._challenge_progress(uid, d.kind)),
      'claimed', exists (select 1 from public.reward_claims c where c.user_id = uid and c.task_key = 'challenge:' || d.key and c.period = current_date)))
    from public.daily_challenges d where d.active), '[]'::jsonb);
end $$;

create or replace function public.claim_challenge(challenge text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); d public.daily_challenges; n int;
begin
  select * into d from public.daily_challenges where key = challenge and active;
  if d.key is null then raise exception 'Reto no disponible'; end if;
  if public._challenge_progress(uid, d.kind) < d.target then raise exception 'Todavía no has completado este reto'; end if;
  n := public._grant(uid, 'challenge:' || d.key, d.reward, 1, null, 'Reto diario: ' || d.title);
  return jsonb_build_object('earned', n, 'balance', (select balance from public.rose_wallets where user_id = uid));
end $$;

-- Vídeos recompensados: SOLO lo llama el servidor tras verificar la firma del proveedor
create or replace function public.grant_video_reward(uid uuid, transaction_id text)
returns int language plpgsql security definer set search_path = public as $$
begin
  if transaction_id is null or char_length(transaction_id) < 6 then raise exception 'Transacción no válida'; end if;
  return public._grant_task(uid, 'video', 'video:' || transaction_id);
end $$;

-- =============================================================================
-- REACCIONES A FOTOS (corazón) — amplía like_profile con la foto
-- =============================================================================
drop function if exists public.like_profile(uuid);
create or replace function public.like_profile(target uuid, photo uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_active_user();
  a uuid; b uuid; m_id uuid; c_id uuid; mutual boolean; lim int; used int; already boolean;
begin
  if target = uid then raise exception 'No puedes darte Me gusta'; end if;
  if not exists (select 1 from public.profiles where id = target and not is_suspended) then raise exception 'Perfil no disponible'; end if;
  if public.is_blocked_between(uid, target) then raise exception 'Perfil no disponible'; end if;
  if photo is not null and not exists (select 1 from public.profile_photos where id = photo and user_id = target and status = 'approved') then
    raise exception 'Foto no disponible';
  end if;
  already := exists (select 1 from public.likes where liker_id = uid and likee_id = target);
  if not already then
    lim := public.daily_like_limit(uid); used := public.likes_today(uid);
    if used >= lim then return jsonb_build_object('ok', false, 'reason', 'limit', 'limit', lim); end if;
    insert into public.likes (liker_id, likee_id, photo_id) values (uid, target, photo);
  elsif photo is not null then
    update public.likes set photo_id = photo where liker_id = uid and likee_id = target and photo_id is null;
  end if;
  delete from public.passes where user_id = uid and target_id = target;
  mutual := exists (select 1 from public.likes where liker_id = target and likee_id = uid);
  if mutual then
    a := least(uid, target); b := greatest(uid, target);
    select id into m_id from public.matches where user_a = a and user_b = b;
    if m_id is null or already is false then
      insert into public.matches (user_a, user_b) values (a, b)
        on conflict (user_a, user_b) do update set unmatched_at = null returning id into m_id;
      insert into public.conversations (match_id) values (m_id) on conflict (match_id) do nothing;
      select id into c_id from public.conversations where match_id = m_id;
      if not already then
        insert into public.notifications (user_id, type, actor_id, data) values
          (uid, 'match', target, jsonb_build_object('match_id', m_id, 'conversation_id', c_id)),
          (target, 'match', uid, jsonb_build_object('match_id', m_id, 'conversation_id', c_id));
      end if;
    end if;
    select id into c_id from public.conversations where match_id = m_id;
  elsif not already then
    -- sin actor_id: la notificación no revela quién fue (se descubre con rositas o Premium)
    insert into public.notifications (user_id, type, data) values (target, 'like', jsonb_build_object(
      'title', '¡Alguien quiere conocerte!', 'text', 'Hay una persona que ha sentido curiosidad por ti. Descubre quién es.', 'photo', photo is not null));
  end if;
  return jsonb_build_object('ok', true, 'matched', mutual, 'match_id', m_id, 'conversation_id', c_id, 'already', already,
                            'remaining', greatest(0, public.daily_like_limit(uid) - public.likes_today(uid)));
end $$;

-- =============================================================================
-- DESBLOQUEOS: perfiles misteriosos y admiradores
-- =============================================================================
create table public.mystery_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  target_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('mystery', 'admirer')),
  day date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, target_id, kind)
);
create table public.profile_unlocks (
  user_id uuid not null references public.profiles on delete cascade,
  target_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('mystery', 'admirer')),
  cost int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id, kind)
);

create or replace function public._discoverable_for(me uuid, p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles x where x.id = p and x.id <> me and not x.is_suspended and not x.hide_from_discovery
                 and x.main_photo_path is not null) and not public.is_blocked_between(me, p);
$$;

-- Perfiles misteriosos del día: el cliente recibe un identificador opaco (slot), nunca el id ni la foto
create or replace function public.mystery_profiles()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); me public.profiles; want int; have int; demo_ok boolean;
begin
  select * into me from public.profiles where id = uid;
  want := public.setting_int('mystery_daily_slots', 6);
  select coalesce((value #>> '{}')::boolean, false) into demo_ok from public.app_settings where key = 'show_demo_profiles';
  select count(*) into have from public.mystery_slots where user_id = uid and kind = 'mystery' and day = current_date;
  if have < want then
    insert into public.mystery_slots (user_id, target_id, kind)
    select uid, p.id, 'mystery' from public.profiles p
    where public._discoverable_for(uid, p.id) and (demo_ok or not p.is_demo)
      and not exists (select 1 from public.mystery_slots s where s.user_id = uid and s.target_id = p.id and s.kind = 'mystery')
      and not exists (select 1 from public.likes l where l.liker_id = uid and l.likee_id = p.id)
      and not exists (select 1 from public.matches m where m.user_a = least(uid, p.id) and m.user_b = greatest(uid, p.id))
    order by random() limit want - have
    on conflict do nothing;
  end if;
  return coalesce((select jsonb_agg(row order by (row->>'unlocked')::boolean, row->>'created_at' desc) from (
    select case when u.user_id is not null then jsonb_build_object('slot', s.id, 'unlocked', true, 'id', p.id, 'display_name', p.display_name,
             'age', public.age_of(p.birthdate), 'city', p.city, 'bio', p.bio, 'interests', p.interests, 'main_photo_path', p.main_photo_path,
             'photo_verified', p.photo_verified, 'is_demo', p.is_demo, 'created_at', s.created_at)
           else jsonb_build_object('slot', s.id, 'unlocked', false, 'initial', left(p.display_name, 1), 'age', public.age_of(p.birthdate),
             'city', p.city, 'distance_km', public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon),
             'bio', left(p.bio, 90), 'interests', p.interests[1:3], 'is_demo', p.is_demo, 'created_at', s.created_at) end as row
    from public.mystery_slots s join public.profiles p on p.id = s.target_id
    left join public.profile_unlocks u on u.user_id = uid and u.target_id = s.target_id and u.kind = 'mystery'
    where s.user_id = uid and s.kind = 'mystery' and (s.day = current_date or u.user_id is not null)
      and public._discoverable_for(uid, p.id)
    order by s.created_at desc limit 30) q), '[]'::jsonb);
end $$;

-- Admiradores: quienes te han dado Me gusta (o corazón a una foto) y aún no tienen conexión contigo
create or replace function public.my_admirers()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); premium boolean := public.current_plan(uid) <> 'free';
begin
  insert into public.mystery_slots (user_id, target_id, kind)
  select uid, l.liker_id, 'admirer' from public.likes l
  where l.likee_id = uid on conflict do nothing;
  return jsonb_build_object('premium', premium, 'cost', public.setting_int('rose_admirer_cost', 20), 'list', coalesce((
    select jsonb_agg(case when premium or u.user_id is not null then jsonb_build_object(
        'slot', s.id, 'unlocked', true, 'id', p.id, 'display_name', p.display_name, 'age', public.age_of(p.birthdate), 'city', p.city,
        'main_photo_path', p.main_photo_path, 'photo_reaction', l.photo_id is not null, 'liked_at', l.created_at, 'is_demo', p.is_demo)
      else jsonb_build_object('slot', s.id, 'unlocked', false, 'initial', left(p.display_name, 1), 'age', public.age_of(p.birthdate),
        'city', p.city, 'photo_reaction', l.photo_id is not null, 'liked_at', l.created_at) end order by l.created_at desc)
    from public.likes l
    join public.mystery_slots s on s.user_id = uid and s.target_id = l.liker_id and s.kind = 'admirer'
    join public.profiles p on p.id = l.liker_id
    left join public.profile_unlocks u on u.user_id = uid and u.target_id = l.liker_id and u.kind = 'admirer'
    where l.likee_id = uid and not p.is_suspended and not public.is_blocked_between(uid, p.id)
      and not exists (select 1 from public.likes r where r.liker_id = uid and r.likee_id = l.liker_id)
      and not exists (select 1 from public.passes x where x.user_id = uid and x.target_id = l.liker_id)), '[]'::jsonb));
end $$;

create or replace function public.unlock_slot(slot uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); s public.mystery_slots; cost int; bal int;
begin
  select * into s from public.mystery_slots where id = slot and user_id = uid;
  if s.id is null then raise exception 'No disponible'; end if;
  if exists (select 1 from public.profile_unlocks where user_id = uid and target_id = s.target_id and kind = s.kind) then
    return jsonb_build_object('ok', true, 'already', true, 'id', s.target_id);
  end if;
  if s.kind = 'admirer' then
    if not exists (select 1 from public.likes where liker_id = s.target_id and likee_id = uid) then raise exception 'No disponible'; end if;
    cost := case when public.current_plan(uid) <> 'free' then 0 else public.setting_int('rose_admirer_cost', 20) end;
  else
    if not public._discoverable_for(uid, s.target_id) then raise exception 'Este perfil ya no está disponible'; end if;
    cost := public.setting_int('rose_mystery_cost', 30);
  end if;
  bal := public._spend(uid, cost, 'unlock:' || s.kind, case s.kind when 'admirer' then 'Descubrir quién quiere conocerte' else 'Desbloquear perfil misterioso' end);
  insert into public.profile_unlocks (user_id, target_id, kind, cost) values (uid, s.target_id, s.kind, cost);
  return jsonb_build_object('ok', true, 'id', s.target_id, 'cost', cost, 'balance', bal);
end $$;

-- =============================================================================
-- CERCA DE TI (solo centros de ciudad y distancia aproximada)
-- =============================================================================
create or replace function public.nearby_profiles(center_lat double precision default null, center_lon double precision default null,
  max_km int default 50, active_hours int default null, min_age int default null, max_age int default null, lim int default 40)
returns table (id uuid, display_name text, age int, city text, distance_km int, bio text, interests text[], main_photo_path text,
               photo_verified boolean, is_demo boolean, recently_active boolean, liked boolean, prefers_voice boolean)
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles; lat double precision; lon double precision; demo_ok boolean;
begin
  perform public.assert_active_user();
  select * into me from public.profiles where profiles.id = auth.uid();
  lat := coalesce(round(center_lat::numeric, 2)::double precision, me.city_lat);
  lon := coalesce(round(center_lon::numeric, 2)::double precision, me.city_lon);
  if lat is null or lat not between -90 and 90 or lon not between -180 and 180 then raise exception 'Ubicación no válida'; end if;
  select coalesce((value #>> '{}')::boolean, false) into demo_ok from public.app_settings where key = 'show_demo_profiles';
  return query
  select p.id, p.display_name, public.age_of(p.birthdate), p.city, public.approx_km(lat, lon, p.city_lat, p.city_lon), left(p.bio, 140),
         p.interests, p.main_photo_path, p.photo_verified, p.is_demo, p.last_active_at > now() - interval '24 hours',
         exists (select 1 from public.likes l where l.liker_id = me.id and l.likee_id = p.id), p.prefers_voice
  from public.profiles p
  where public._discoverable_for(me.id, p.id) and (demo_ok or not p.is_demo)
    and p.city_lat is not null
    and public.approx_km(lat, lon, p.city_lat, p.city_lon) <= greatest(5, least(max_km, 1000))
    and public.age_of(p.birthdate) between coalesce(min_age, me.age_min) and coalesce(max_age, me.age_max)
    and (cardinality(me.seeking) = 0 or p.gender = any (me.seeking))
    and (active_hours is null or p.last_active_at > now() - make_interval(hours => least(active_hours, 720)))
  order by public.approx_km(lat, lon, p.city_lat, p.city_lon), p.last_active_at desc
  limit least(lim, 60);
end $$;

-- =============================================================================
-- PREGUNTAS «¿NOS CONOCEMOS?»
-- =============================================================================
insert into public.questions (category, text) values
  ('rompehielos', '¿Qué es lo primero que te llama la atención de alguien?'),
  ('romanticas', '¿Prefieres una cena romántica o una aventura inesperada?'),
  ('aventureras', '¿Qué lugar del mundo te gustaría conocer?'),
  ('personales', '¿Qué canción nunca te cansas de escuchar?'),
  ('profundas', '¿Qué te hace sonreír incluso en un día difícil?'),
  ('romanticas', '¿Crees en el amor a primera vista?'),
  ('profundas', '¿Qué valoras más en una amistad?'),
  ('romanticas', '¿Cuál sería tu cita perfecta?'),
  ('aventureras', '¿Eres una persona aventurera?'),
  ('profundas', '¿Qué sueño te gustaría cumplir?'),
  ('divertidas', '¿Cuál es tu plato estrella en la cocina?'),
  ('divertidas', 'Si fueras un emoji, ¿cuál serías?'),
  ('divertidas', '¿Qué película podrías ver mil veces?'),
  ('rompehielos', '¿Playa o montaña?'),
  ('rompehielos', '¿Café, té o chocolate caliente?'),
  ('personales', '¿Qué haces un domingo perfecto?'),
  ('personales', '¿Qué te apasiona aunque no te paguen por ello?'),
  ('aventureras', '¿Qué es lo más espontáneo que has hecho?'),
  ('aventureras', '¿Saltarías en paracaídas?'),
  ('profundas', '¿Qué aprendiste de tu última relación importante?'),
  ('romanticas', '¿Cuál es tu lenguaje del amor?'),
  ('divertidas', '¿Tienes alguna manía divertida?'),
  ('personales', '¿Qué libro te cambió la forma de pensar?'),
  ('rompehielos', '¿Perros, gatos o plantas?');

create or replace function public.random_question(cat text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); q public.questions;
begin
  select * into q from public.questions x
  where x.active and (cat is null or x.category = cat)
    and not exists (select 1 from public.user_answers a where a.user_id = uid and a.question_id = x.id)
    and x.id not in (select v.question_id from public.question_views v where v.user_id = uid order by v.shown_at desc limit 12)
  order by random() limit 1;
  if q.id is null then   -- todas respondidas o vistas: evita la última mostrada
    select * into q from public.questions x where x.active and (cat is null or x.category = cat)
      and x.id is distinct from (select v.question_id from public.question_views v where v.user_id = uid order by v.shown_at desc limit 1)
    order by random() limit 1;
  end if;
  if q.id is null then return null; end if;
  insert into public.question_views (user_id, question_id) values (uid, q.id);
  delete from public.question_views where user_id = uid and shown_at < now() - interval '30 days';
  return jsonb_build_object('id', q.id, 'category', q.category, 'text', q.text,
    'my_answer', (select answer from public.user_answers where user_id = uid and question_id = q.id));
end $$;

create or replace function public.answer_question(question int, answer text, public_answer boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); first boolean; earned int := 0;
begin
  if not exists (select 1 from public.questions where id = question and active) then raise exception 'Pregunta no disponible'; end if;
  answer := btrim(answer);
  if char_length(answer) < 1 or char_length(answer) > 300 then raise exception 'La respuesta debe tener entre 1 y 300 caracteres'; end if;
  first := not exists (select 1 from public.user_answers where user_id = uid and question_id = question);
  insert into public.user_answers (user_id, question_id, answer, is_public) values (uid, question, answer, public_answer)
    on conflict (user_id, question_id) do update set answer = excluded.answer, is_public = excluded.is_public, updated_at = now();
  if first then earned := public._grant_task(uid, 'answer_question', 'q:' || uid || ':' || question); end if;
  return jsonb_build_object('earned', earned, 'balance', (select balance from public.rose_wallets where user_id = uid));
end $$;

-- =============================================================================
-- JUEGOS PARA DOS
-- =============================================================================
create table public.games (
  key text primary key,
  name text not null,
  description text not null,
  rounds int not null,
  sort int not null default 0
);
insert into public.games values
  ('conocimiento', 'Preguntas de conocimiento', '¿Cuánto os conocéis? Una persona responde sobre sí misma y la otra intenta acertar.', 6, 1),
  ('verdad_reto', 'Verdad o reto', 'Preguntas y retos divertidos y románticos. Puedes saltar cualquiera.', 6, 2),
  ('adivina', 'Adivina la respuesta', 'Uno responde en secreto, el otro adivina qué ha contestado.', 6, 3),
  ('quiz_amor', 'Quiz del amor', 'Contestad los dos a la vez y descubrid vuestra compatibilidad.', 8, 4),
  ('tres_en_raya', 'Tres en raya', 'El clásico de siempre: consigue tres en línea antes que la otra persona.', 1, 5);

create table public.game_questions (
  id int generated always as identity primary key,
  game_key text not null references public.games on delete cascade,
  text text not null,
  options text[] not null check (cardinality(options) between 2 and 4)
);
insert into public.game_questions (game_key, text, options) values
  ('conocimiento', '¿Cuál es mi estación del año favorita?', '{Primavera,Verano,Otoño,Invierno}'),
  ('conocimiento', '¿Qué prefiero para desayunar?', '{Dulce,Salado,Solo café,No desayuno}'),
  ('conocimiento', '¿Cuál es mi plan ideal de viernes?', '{Cena fuera,Peli en casa,Fiesta,Dormir pronto}'),
  ('conocimiento', '¿Qué tipo de música pongo más?', '{Pop,Rock,Latina,Electrónica}'),
  ('conocimiento', '¿Cómo me relajo mejor?', '{Deporte,Leer,Series,Salir con amigos}'),
  ('conocimiento', '¿Dónde me iría de vacaciones mañana?', '{Playa,Montaña,Ciudad,Aventura exótica}'),
  ('conocimiento', '¿Soy de madrugar o de trasnochar?', '{Madrugar,Trasnochar,Depende del día}'),
  ('conocimiento', '¿Qué valoro más en una cita?', '{Conversación,Risas,Sorpresas,Tranquilidad}'),
  ('adivina', '¿Qué superpoder elegiría?', '{Volar,Teletransporte,Leer mentes,Invisibilidad}'),
  ('adivina', '¿Qué me llevaría a una isla desierta?', '{Un libro,Música,Comida,Un cuchillo}'),
  ('adivina', '¿Qué animal sería?', '{Gato,Perro,Delfín,León}'),
  ('adivina', '¿Qué haría con un día libre inesperado?', '{Dormir,Viajar,Quedar con alguien,Hacer deporte}'),
  ('adivina', '¿Qué postre elegiría?', '{Chocolate,Helado,Tarta de queso,Fruta}'),
  ('adivina', '¿Cuál es mi forma favorita de comunicarme?', '{Mensajes,Audios,Llamadas,En persona}'),
  ('adivina', '¿Qué película elegiría para una noche?', '{Comedia,Romántica,Terror,Acción}'),
  ('adivina', '¿Qué me da más vergüenza?', '{Cantar en público,Bailar,Hablar en público,Nada}'),
  ('quiz_amor', '¿Primera cita ideal?', '{Cena,Paseo,Museo,Actividad aventurera}'),
  ('quiz_amor', '¿Cada cuánto te gusta hablar con tu pareja?', '{Todo el día,Un par de veces,Por la noche,Cuando surja}'),
  ('quiz_amor', '¿Qué es imprescindible en una relación?', '{Confianza,Humor,Pasión,Espacio propio}'),
  ('quiz_amor', '¿Detalles románticos o planes improvisados?', '{Detalles,Improvisación,Ambos,Ninguno}'),
  ('quiz_amor', '¿Vida en ciudad o en el campo?', '{Ciudad,Campo,Costa,Me da igual}'),
  ('quiz_amor', '¿Cómo resuelves un enfado?', '{Hablándolo ya,Dejando pasar tiempo,Con humor,Con un abrazo}'),
  ('quiz_amor', '¿Mascotas en casa?', '{Sí,No,Quizá,Ya tengo}'),
  ('quiz_amor', '¿Viaje soñado en pareja?', '{Japón,Caribe,Ruta por Europa,Safari}'),
  ('quiz_amor', '¿Serie juntos o cada uno la suya?', '{Juntos,Cada uno,Depende}'),
  ('quiz_amor', '¿Qué canción pondrías en una cena romántica?', '{Bolero,Pop actual,Jazz,Clásica}');

create table public.game_prompts (
  id int generated always as identity primary key,
  kind text not null check (kind in ('verdad', 'reto')),
  text text not null
);
insert into public.game_prompts (kind, text) values
  ('verdad', '¿Cuál fue tu primera impresión de mí?'),
  ('verdad', '¿Qué es lo más romántico que has hecho por alguien?'),
  ('verdad', '¿Qué canción te pone de buen humor siempre?'),
  ('verdad', '¿Cuál es tu mayor manía?'),
  ('verdad', '¿Qué te gustaría que hiciéramos en nuestra primera cita?'),
  ('verdad', '¿Qué es lo que más te ha hecho reír esta semana?'),
  ('verdad', '¿Tienes algún talento oculto?'),
  ('verdad', '¿Cuál es tu recuerdo de infancia favorito?'),
  ('reto', 'Escribe un piropo original en el chat.'),
  ('reto', 'Manda una foto de lo que ves ahora mismo por la ventana.'),
  ('reto', 'Describe tu día usando solo tres emojis.'),
  ('reto', 'Recomienda una canción y explica por qué.'),
  ('reto', 'Cuenta un chiste (aunque sea malo).'),
  ('reto', 'Propón un plan para una cita en menos de 20 palabras.'),
  ('reto', 'Escribe un mini poema de dos versos.'),
  ('reto', 'Comparte tu frase motivadora favorita.');

create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  game_key text not null references public.games,
  player_a uuid not null references public.profiles on delete cascade,  -- quien invita
  player_b uuid not null references public.profiles on delete cascade,
  conversation_id uuid references public.conversations on delete set null,
  status text not null default 'invited' check (status in ('invited', 'active', 'finished', 'declined', 'cancelled')),
  turn uuid,
  round int not null default 0,
  phase text,
  state jsonb not null default '{}',
  score_a int not null default 0,
  score_b int not null default 0,
  winner uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (player_a <> player_b)
);
create index game_sessions_players_idx on public.game_sessions (player_a, player_b, updated_at desc);
create index game_sessions_b_idx on public.game_sessions (player_b, status);

-- respuestas secretas de cada ronda: solo las ve su autor (y el servidor)
create table public.game_secrets (
  session_id uuid not null references public.game_sessions on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  round int not null,
  answer int not null,
  primary key (session_id, user_id, round)
);

create table public.game_scores (
  user_id uuid not null references public.profiles on delete cascade,
  game_key text not null references public.games,
  played int not null default 0,
  won int not null default 0,
  points int not null default 0,
  primary key (user_id, game_key)
);

create or replace function public._match_conv(a uuid, b uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select c.id from public.matches m join public.conversations c on c.match_id = m.id
  where m.user_a = least(a, b) and m.user_b = greatest(a, b) and m.unmatched_at is null
    and not public.is_blocked_between(a, b);
$$;

create or replace function public._game_question(g text, s public.game_sessions)
returns jsonb language sql volatile security definer set search_path = public as $$
  select jsonb_build_object('id', q.id, 'text', q.text, 'options', to_jsonb(q.options)) from public.game_questions q
  where q.game_key = g and not (q.id = any (coalesce((select array_agg((h->>'qid')::int) from jsonb_array_elements(s.state->'history') h), '{}')))
  order by random() limit 1;
$$;

create or replace function public.game_invite(game text, other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); conv uuid; sid uuid;
begin
  if not exists (select 1 from public.games where key = game) then raise exception 'Juego no disponible'; end if;
  conv := public._match_conv(uid, other);
  if conv is null then raise exception 'Solo puedes jugar con tus conexiones'; end if;
  perform public.check_rate('game_invite', 10, 600);
  if exists (select 1 from public.game_sessions where status in ('invited', 'active') and game_key = game
             and ((player_a = uid and player_b = other) or (player_a = other and player_b = uid))) then
    raise exception 'Ya tenéis una partida de este juego en marcha';
  end if;
  insert into public.game_sessions (game_key, player_a, player_b, conversation_id) values (game, uid, other, conv) returning id into sid;
  insert into public.notifications (user_id, type, actor_id, data) values (other, 'game', uid,
    jsonb_build_object('session_id', sid, 'game', (select name from public.games where key = game)));
  return sid;
end $$;

create or replace function public._game_start_round(sid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.game_sessions; q jsonb; subject uuid;
begin
  select * into s from public.game_sessions where id = sid for update;
  s.round := s.round + 1;
  if s.game_key in ('conocimiento', 'adivina') then
    subject := case when s.round % 2 = 1 then s.player_a else s.player_b end;
    q := public._game_question(s.game_key, s);
    update public.game_sessions set round = s.round, phase = 'answer', turn = subject,
      state = jsonb_set(s.state, '{current}', q || jsonb_build_object('subject', subject)), updated_at = now() where id = sid;
  elsif s.game_key = 'quiz_amor' then
    q := public._game_question(s.game_key, s);
    update public.game_sessions set round = s.round, phase = 'both', turn = null,
      state = jsonb_set(s.state, '{current}', q || jsonb_build_object('answered', '[]'::jsonb)), updated_at = now() where id = sid;
  elsif s.game_key = 'verdad_reto' then
    update public.game_sessions set round = s.round, phase = 'choose',
      turn = case when s.round % 2 = 1 then s.player_a else s.player_b end,
      state = s.state - 'current', updated_at = now() where id = sid;
  end if;
end $$;

create or replace function public._game_finish(sid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.game_sessions; w uuid;
begin
  select * into s from public.game_sessions where id = sid for update;
  w := case when s.game_key = 'quiz_amor' then null when s.score_a > s.score_b then s.player_a when s.score_b > s.score_a then s.player_b else null end;
  update public.game_sessions set status = 'finished', phase = 'done', turn = null, winner = coalesce(winner, w), updated_at = now() where id = sid;
  select * into s from public.game_sessions where id = sid;
  insert into public.game_scores (user_id, game_key, played, won, points) values
    (s.player_a, s.game_key, 1, coalesce(s.winner = s.player_a, false)::int, s.score_a),
    (s.player_b, s.game_key, 1, coalesce(s.winner = s.player_b, false)::int, s.score_b)
  on conflict (user_id, game_key) do update set played = game_scores.played + 1, won = game_scores.won + excluded.won, points = game_scores.points + excluded.points;
  perform public._grant_task(s.player_a, 'play_game', 'game:' || sid || ':' || s.player_a);
  perform public._grant_task(s.player_b, 'play_game', 'game:' || sid || ':' || s.player_b);
end $$;

create or replace function public.game_respond(sid uuid, accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); s public.game_sessions;
begin
  select * into s from public.game_sessions where id = sid for update;
  if s.id is null or s.status <> 'invited' then raise exception 'Invitación no disponible'; end if;
  if uid = s.player_a and not accept then
    update public.game_sessions set status = 'cancelled', updated_at = now() where id = sid; return;
  end if;
  if uid <> s.player_b then raise exception 'No autorizado'; end if;
  if not accept then update public.game_sessions set status = 'declined', updated_at = now() where id = sid; return; end if;
  if public._match_conv(s.player_a, s.player_b) is null then raise exception 'Ya no tenéis una conexión activa'; end if;
  if s.game_key = 'tres_en_raya' then
    update public.game_sessions set status = 'active', phase = 'play', turn = s.player_b, round = 1,
      state = jsonb_build_object('board', to_jsonb(array_fill(''::text, array[9])), 'x', s.player_b, 'o', s.player_a), updated_at = now() where id = sid;
  else
    update public.game_sessions set status = 'active', state = jsonb_build_object('history', '[]'::jsonb, 'used_prompts', '[]'::jsonb), updated_at = now() where id = sid;
    perform public._game_start_round(sid);
  end if;
end $$;

create or replace function public.game_move(sid uuid, move jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.assert_active_user(); s public.game_sessions; g public.games;
  board text[]; idx int; mark text; lines int[][] := array[[1,2,3],[4,5,6],[7,8,9],[1,4,7],[2,5,8],[3,6,9],[1,5,9],[3,5,7]]; l int[];
  other uuid; opt int; secret int; nopts int; hist jsonb; prompt record; choice text; is_a boolean; win uuid;
begin
  select * into s from public.game_sessions where id = sid for update;
  if s.id is null or uid not in (s.player_a, s.player_b) then raise exception 'No autorizado'; end if;
  if s.status <> 'active' then raise exception 'La partida no está activa'; end if;
  select * into g from public.games where key = s.game_key;
  is_a := uid = s.player_a; other := case when is_a then s.player_b else s.player_a end;

  if s.game_key = 'tres_en_raya' then
    if s.turn <> uid then raise exception 'No es tu turno'; end if;
    idx := (move->>'cell')::int;
    board := array(select jsonb_array_elements_text(s.state->'board'));
    if idx is null or idx not between 0 and 8 or board[idx + 1] <> '' then raise exception 'Casilla no válida'; end if;
    mark := case when uid = (s.state->>'x')::uuid then 'X' else 'O' end;
    board[idx + 1] := mark;
    win := null;
    foreach l slice 1 in array lines loop
      if board[l[1]] = mark and board[l[2]] = mark and board[l[3]] = mark then win := uid; end if;
    end loop;
    update public.game_sessions set state = jsonb_set(s.state, '{board}', to_jsonb(board)), turn = other, updated_at = now(),
      winner = win, score_a = s.score_a + coalesce(win = s.player_a, false)::int, score_b = s.score_b + coalesce(win = s.player_b, false)::int where id = sid;
    if win is not null or not ('' = any (board)) then perform public._game_finish(sid); end if;
    return;
  end if;

  if s.game_key = 'verdad_reto' then
    if s.turn <> uid then raise exception 'No es tu turno'; end if;
    if s.phase = 'choose' then
      choice := move->>'choice';
      if choice not in ('verdad', 'reto') then raise exception 'Elige verdad o reto'; end if;
      select * into prompt from public.game_prompts p where p.kind = choice
        and not (p.id = any (coalesce((select array_agg(x::int) from jsonb_array_elements_text(s.state->'used_prompts') x), '{}')))
        order by random() limit 1;
      if prompt.id is null then select * into prompt from public.game_prompts p where p.kind = choice order by random() limit 1; end if;
      update public.game_sessions set phase = 'do', updated_at = now(),
        state = jsonb_set(jsonb_set(s.state, '{current}', jsonb_build_object('kind', choice, 'text', prompt.text, 'player', uid)),
                          '{used_prompts}', (s.state->'used_prompts') || to_jsonb(prompt.id)) where id = sid;
    elsif s.phase = 'do' then
      choice := move->>'action';
      if choice not in ('done', 'skip') then raise exception 'Acción no válida'; end if;
      update public.game_sessions set
        score_a = s.score_a + (is_a and choice = 'done')::int, score_b = s.score_b + (not is_a and choice = 'done')::int,
        state = jsonb_set(s.state, '{history}', (s.state->'history') || ((s.state->'current') || jsonb_build_object('result', choice))),
        updated_at = now() where id = sid;
      if s.round >= g.rounds then perform public._game_finish(sid); else perform public._game_start_round(sid); end if;
    end if;
    return;
  end if;

  opt := (move->>'option')::int;
  nopts := jsonb_array_length(s.state->'current'->'options');
  if opt is null or opt < 0 or opt >= nopts then raise exception 'Opción no válida'; end if;

  if s.game_key in ('conocimiento', 'adivina') then
    if s.turn <> uid then raise exception 'No es tu turno'; end if;
    if s.phase = 'answer' then
      insert into public.game_secrets (session_id, user_id, round, answer) values (sid, uid, s.round, opt)
        on conflict (session_id, user_id, round) do update set answer = excluded.answer;
      update public.game_sessions set phase = 'guess', turn = other, updated_at = now() where id = sid;
    elsif s.phase = 'guess' then
      select answer into secret from public.game_secrets where session_id = sid and round = s.round and user_id = (s.state->'current'->>'subject')::uuid;
      hist := (s.state->'current') || jsonb_build_object('answer', secret, 'guess', opt, 'hit', secret = opt, 'qid', s.state->'current'->'id');
      update public.game_sessions set
        score_a = s.score_a + (is_a and secret = opt)::int, score_b = s.score_b + (not is_a and secret = opt)::int,
        state = jsonb_set(s.state, '{history}', (s.state->'history') || hist), updated_at = now() where id = sid;
      if s.round >= g.rounds then perform public._game_finish(sid); else perform public._game_start_round(sid); end if;
    end if;
    return;
  end if;

  if s.game_key = 'quiz_amor' then
    if exists (select 1 from public.game_secrets where session_id = sid and user_id = uid and round = s.round) then raise exception 'Ya has respondido'; end if;
    insert into public.game_secrets (session_id, user_id, round, answer) values (sid, uid, s.round, opt);
    if (select count(*) from public.game_secrets where session_id = sid and round = s.round) = 2 then
      select answer into secret from public.game_secrets where session_id = sid and round = s.round and user_id = other;
      hist := (s.state->'current') || jsonb_build_object('qid', s.state->'current'->'id', 'hit', secret = opt,
        'a', case when is_a then opt else secret end, 'b', case when is_a then secret else opt end);
      update public.game_sessions set score_a = s.score_a + (secret = opt)::int, score_b = s.score_b + (secret = opt)::int,
        state = jsonb_set(s.state, '{history}', (s.state->'history') || hist), updated_at = now() where id = sid;
      if s.round >= g.rounds then perform public._game_finish(sid); else perform public._game_start_round(sid); end if;
    else
      update public.game_sessions set state = jsonb_set(s.state, '{current,answered}', (s.state->'current'->'answered') || to_jsonb(uid)), updated_at = now() where id = sid;
    end if;
  end if;
end $$;

create or replace function public.game_forfeit(sid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); s public.game_sessions;
begin
  select * into s from public.game_sessions where id = sid for update;
  if s.id is null or uid not in (s.player_a, s.player_b) or s.status <> 'active' then raise exception 'No disponible'; end if;
  update public.game_sessions set status = 'finished', phase = 'done', turn = null, updated_at = now(),
    winner = case when s.game_key = 'quiz_amor' then null when uid = s.player_a then s.player_b else s.player_a end,
    state = s.state || jsonb_build_object('forfeit', uid) where id = sid;
end $$;

-- mi respuesta secreta de la ronda actual (solo la mía)
create policy secrets_own on public.game_secrets for select using (user_id = auth.uid());

-- =============================================================================
-- LLAMADAS DE VOZ (WebRTC solo audio; la señalización pasa por la base de datos)
-- =============================================================================
create table public.voice_sessions (
  id uuid primary key default gen_random_uuid(),
  caller uuid not null references public.profiles on delete cascade,
  callee uuid not null references public.profiles on delete cascade,
  blind boolean not null default false,       -- llamada entre personas sin conexión: sin fotos
  status text not null default 'ringing' check (status in ('ringing', 'active', 'ended', 'declined', 'missed')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  ended_by uuid,
  check (caller <> callee)
);
create index voice_sessions_idx on public.voice_sessions (callee, status);
create table public.voice_signals (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.voice_sessions on delete cascade,
  sender uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('offer', 'answer', 'ice')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create index voice_signals_idx on public.voice_signals (session_id, id);

create or replace function public.voice_call(other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); matched boolean; sid uuid;
begin
  if other = uid or public.is_blocked_between(uid, other) or not public.profile_is_active(other) then raise exception 'No disponible'; end if;
  matched := public._match_conv(uid, other) is not null;
  if not matched and not (exists (select 1 from public.profiles where id = other and prefers_voice)
                          and exists (select 1 from public.profiles where id = uid and prefers_voice)) then
    raise exception 'Solo puedes llamar a tus conexiones o a personas que prefieren conocer gente por voz (actívalo en tus ajustes)';
  end if;
  perform public.check_rate('voice_call', 6, 600);
  -- caducan los timbres antiguos
  update public.voice_sessions set status = 'missed', ended_at = now() where status = 'ringing' and created_at < now() - interval '45 seconds';
  if exists (select 1 from public.voice_sessions where status in ('ringing', 'active') and (uid in (caller, callee) or other in (caller, callee))) then
    raise exception 'Una de las dos personas ya está en una llamada';
  end if;
  insert into public.voice_sessions (caller, callee, blind) values (uid, other, not matched) returning id into sid;
  insert into public.notifications (user_id, type, actor_id, data) values (other, 'voice', uid, jsonb_build_object('session_id', sid, 'blind', not matched));
  return sid;
end $$;

create or replace function public.voice_respond(sid uuid, accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  update public.voice_sessions set status = case when accept then 'active' else 'declined' end,
    answered_at = case when accept then now() end, ended_at = case when accept then null else now() end
  where id = sid and callee = uid and status = 'ringing' and created_at > now() - interval '45 seconds';
  if not found then raise exception 'La llamada ya no está disponible'; end if;
end $$;

create or replace function public.voice_end(sid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  update public.voice_sessions set status = case when status = 'ringing' then 'missed' else 'ended' end, ended_at = now(), ended_by = uid
  where id = sid and uid in (caller, callee) and status in ('ringing', 'active');
end $$;

create or replace function public.voice_signal(sid uuid, kind text, payload jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user();
begin
  if not exists (select 1 from public.voice_sessions where id = sid and uid in (caller, callee) and status in ('ringing', 'active')) then
    raise exception 'Llamada no activa';
  end if;
  if octet_length(payload::text) > 20000 then raise exception 'Señal demasiado grande'; end if;
  insert into public.voice_signals (session_id, sender, kind, payload) values (sid, uid, kind, payload);
end $$;

-- personas abiertas a conocerse por voz (sin fotos)
create or replace function public.voice_people()
returns table (id uuid, display_name text, age int, city text, distance_km int, interests text[], recently_active boolean)
language plpgsql stable security definer set search_path = public as $$
declare me public.profiles;
begin
  perform public.assert_active_user();
  select * into me from public.profiles where profiles.id = auth.uid();
  return query select p.id, p.display_name, public.age_of(p.birthdate), p.city, public.approx_km(me.city_lat, me.city_lon, p.city_lat, p.city_lon),
    p.interests, p.last_active_at > now() - interval '15 minutes'
  from public.profiles p where p.prefers_voice and p.id <> me.id and not p.is_suspended and not p.is_demo
    and not public.is_blocked_between(me.id, p.id)
  order by p.last_active_at desc limit 30;
end $$;

-- =============================================================================
-- COMUNIDAD: comentarios y reacciones
-- =============================================================================
create table public.user_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  parent_id uuid references public.user_comments on delete cascade,
  body text not null check (char_length(body) between 2 and 1000),
  rating int check (rating between 1 and 5),
  is_demo boolean not null default false,
  is_hidden boolean not null default false,
  hidden_reason text,
  report_count int not null default 0,
  created_at timestamptz not null default now()
);
create index user_comments_idx on public.user_comments (parent_id, created_at desc);
create table public.comment_reactions (
  comment_id uuid not null references public.user_comments on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create or replace function public.post_comment(body text, parent uuid default null, rating int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); cid uuid; owner uuid;
begin
  body := btrim(body);
  if char_length(body) < 2 or char_length(body) > 1000 then raise exception 'El comentario debe tener entre 2 y 1000 caracteres'; end if;
  if body ~* '(https?://|www\.)' then raise exception 'Por seguridad no se permiten enlaces en los comentarios'; end if;
  perform public.check_rate('comment', 5, 600);
  if parent is not null then
    select user_id into owner from public.user_comments where id = parent and parent_id is null and not is_hidden;
    if owner is null then raise exception 'Comentario no disponible'; end if;
    rating := null;
  end if;
  insert into public.user_comments (user_id, parent_id, body, rating) values (uid, parent, body, rating) returning id into cid;
  if owner is not null and owner <> uid and not public.is_blocked_between(uid, owner) then
    insert into public.notifications (user_id, type, actor_id, data) values (owner, 'comment', uid, jsonb_build_object('comment_id', parent, 'text', 'Han respondido a tu comentario'));
  end if;
  return cid;
end $$;

create or replace function public.react_comment(comment uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); on_ boolean;
begin
  if not exists (select 1 from public.user_comments where id = comment and not is_hidden) then raise exception 'Comentario no disponible'; end if;
  if exists (select 1 from public.comment_reactions where comment_id = comment and user_id = uid) then
    delete from public.comment_reactions where comment_id = comment and user_id = uid; on_ := false;
  else
    insert into public.comment_reactions (comment_id, user_id) values (comment, uid); on_ := true;
  end if;
  return jsonb_build_object('reacted', on_, 'count', (select count(*) from public.comment_reactions where comment_id = comment));
end $$;

create or replace function public.report_comment(comment uuid, reason text, details text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); owner uuid;
begin
  select user_id into owner from public.user_comments where id = comment;
  if owner is null then raise exception 'Comentario no disponible'; end if;
  if owner = uid then raise exception 'No puedes denunciar tu propio comentario'; end if;
  if exists (select 1 from public.reports where reporter_id = uid and comment_id = comment) then return; end if;
  perform public.check_rate('report', 10, 3600);
  insert into public.reports (reporter_id, target_user_id, reason, details, comment_id) values (uid, owner, reason, details, comment);
  -- se oculta automáticamente con 3 denuncias distintas, a la espera de revisión
  update public.user_comments set report_count = report_count + 1,
    is_hidden = (report_count + 1) >= 3 or is_hidden, hidden_reason = case when (report_count + 1) >= 3 then 'Oculto por denuncias, pendiente de revisión' else hidden_reason end
  where id = comment;
end $$;

create or replace function public.delete_my_comment(comment uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.user_comments where id = comment and user_id = auth.uid();
  if not found then raise exception 'No autorizado'; end if;
end $$;

create or replace function public.community_feed(lim int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  return coalesce((select jsonb_agg(c order by c->>'created_at' desc) from (
    select jsonb_build_object('id', x.id, 'user_id', x.user_id, 'name', p.display_name, 'photo', p.main_photo_path, 'is_demo', x.is_demo,
      'body', x.body, 'rating', x.rating, 'created_at', x.created_at, 'mine', x.user_id = uid,
      'hearts', (select count(*) from public.comment_reactions r where r.comment_id = x.id),
      'reacted', exists (select 1 from public.comment_reactions r where r.comment_id = x.id and r.user_id = uid),
      'replies', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'user_id', y.user_id, 'name', q.display_name, 'photo', q.main_photo_path,
          'body', y.body, 'created_at', y.created_at, 'mine', y.user_id = uid, 'is_demo', y.is_demo,
          'hearts', (select count(*) from public.comment_reactions r where r.comment_id = y.id),
          'reacted', exists (select 1 from public.comment_reactions r where r.comment_id = y.id and r.user_id = uid))
          order by y.created_at)
        from public.user_comments y join public.profiles q on q.id = y.user_id
        where y.parent_id = x.id and not y.is_hidden and not q.is_suspended and (uid is null or not public.is_blocked_between(uid, y.user_id))), '[]'::jsonb)) as c
    from public.user_comments x join public.profiles p on p.id = x.user_id
    where x.parent_id is null and not x.is_hidden and not p.is_suspended and (uid is null or not public.is_blocked_between(uid, x.user_id))
    order by x.created_at desc limit least(lim, 100)) t), '[]'::jsonb);
end $$;

-- para la portada pública: solo nombre, texto, valoración y corazones (sin fotos ni ids)
create or replace function public.public_comments(lim int default 3)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(c), '[]'::jsonb) from (
    select jsonb_build_object('name', p.display_name, 'body', x.body, 'rating', x.rating, 'is_demo', x.is_demo, 'created_at', x.created_at,
      'hearts', (select count(*) from public.comment_reactions r where r.comment_id = x.id)) c
    from public.user_comments x join public.profiles p on p.id = x.user_id
    where x.parent_id is null and not x.is_hidden and not p.is_suspended and x.rating is not null
    order by x.is_demo, (select count(*) from public.comment_reactions r where r.comment_id = x.id) desc, x.created_at desc limit least(lim, 6)) t;
$$;
grant execute on function public.public_comments(int) to anon;

-- actividad agregada para la portada pública (solo números, nunca datos personales)
create or replace function public.public_activity()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'members', (select count(*) from public.profiles where not is_demo and not is_suspended),
    'joined_week', (select count(*) from public.profiles where not is_demo and created_at > now() - interval '7 days'),
    'matches_week', (select count(*) from public.matches where created_at > now() - interval '7 days'),
    'active_today', (select count(*) from public.profiles where not is_demo and last_active_at > now() - interval '24 hours'));
$$;
grant execute on function public.public_activity() to anon;

-- actividad para usuarios con sesión (página de inicio de la app)
create or replace function public.home_activity()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); demo_ok boolean;
begin
  select coalesce((value #>> '{}')::boolean, false) into demo_ok from public.app_settings where key = 'show_demo_profiles';
  return jsonb_build_object(
    'new_people', coalesce((select jsonb_agg(row_to_json(t)) from (
      select p.id, p.display_name, public.age_of(p.birthdate) age, p.city, p.main_photo_path, p.is_demo from public.profiles p
      where public._discoverable_for(uid, p.id) and (demo_ok or not p.is_demo) order by p.created_at desc limit 8) t), '[]'::jsonb),
    'active_people', coalesce((select jsonb_agg(row_to_json(t)) from (
      select p.id, p.display_name, public.age_of(p.birthdate) age, p.city, p.main_photo_path, p.is_demo from public.profiles p
      where public._discoverable_for(uid, p.id) and (demo_ok or not p.is_demo) and p.last_active_at > now() - interval '1 hour'
      order by p.last_active_at desc limit 8) t), '[]'::jsonb),
    'featured', coalesce((select jsonb_agg(row_to_json(t)) from (
      select p.id, p.display_name, public.age_of(p.birthdate) age, p.city, p.main_photo_path, p.is_demo from public.profiles p
      join public.profile_boosts b on b.user_id = p.id and now() between b.starts_at and b.ends_at
      where public._discoverable_for(uid, p.id) limit 8) t), '[]'::jsonb),
    'my_new_matches', (select count(*) from public.matches m where uid in (m.user_a, m.user_b) and m.created_at > now() - interval '7 days' and m.unmatched_at is null),
    'admirers', (select count(*) from public.likes l where l.likee_id = uid
                 and not exists (select 1 from public.likes r where r.liker_id = uid and r.likee_id = l.liker_id)),
    'pending_games', (select count(*) from public.game_sessions where player_b = uid and status = 'invited'),
    'my_turn_games', (select count(*) from public.game_sessions where turn = uid and status = 'active'));
end $$;

-- =============================================================================
-- SOPORTE
-- =============================================================================
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  category text not null check (category in ('cuenta', 'pagos', 'reportar', 'seguridad', 'tecnico', 'privacidad', 'otro')),
  subject text not null check (char_length(subject) between 3 and 120),
  description text not null check (char_length(description) between 10 and 4000),
  attachment_path text,
  status text not null default 'received' check (status in ('received', 'reviewing', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (attachment_path is null or attachment_path like user_id::text || '/%')
);
create index support_tickets_idx on public.support_tickets (status, updated_at desc);
create table public.support_replies (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.support_tickets on delete cascade,
  author_id uuid references auth.users on delete set null,
  is_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create or replace function public.open_ticket(category text, subject text, description text, attachment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); tid uuid;
begin
  if uid is null then raise exception 'No autenticado'; end if;   -- las cuentas suspendidas también pueden pedir ayuda
  perform public.check_rate('ticket', 5, 3600);
  if attachment is not null and attachment not like uid::text || '/%' then raise exception 'Adjunto no válido'; end if;
  insert into public.support_tickets (user_id, category, subject, description, attachment_path)
    values (uid, category, btrim(subject), btrim(description), attachment) returning id into tid;
  return tid;
end $$;

create or replace function public.reply_ticket(ticket uuid, body text, close boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if not exists (select 1 from public.support_tickets where id = ticket and user_id = uid) then raise exception 'No autorizado'; end if;
  if btrim(coalesce(body, '')) <> '' then
    insert into public.support_replies (ticket_id, author_id, is_staff, body) values (ticket, uid, false, btrim(body));
  end if;
  update public.support_tickets set status = case when close then 'closed' when status = 'closed' then 'closed' else 'reviewing' end, updated_at = now() where id = ticket;
end $$;

-- =============================================================================
-- RLS de las tablas nuevas
-- =============================================================================
alter table public.rose_wallets enable row level security;
alter table public.rose_transactions enable row level security;
alter table public.reward_tasks enable row level security;
alter table public.reward_claims enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.questions enable row level security;
alter table public.user_answers enable row level security;
alter table public.question_views enable row level security;
alter table public.mystery_slots enable row level security;
alter table public.profile_unlocks enable row level security;
alter table public.games enable row level security;
alter table public.game_questions enable row level security;
alter table public.game_prompts enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_secrets enable row level security;
alter table public.game_scores enable row level security;
alter table public.voice_sessions enable row level security;
alter table public.voice_signals enable row level security;
alter table public.user_comments enable row level security;
alter table public.comment_reactions enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_replies enable row level security;

create policy wallet_own on public.rose_wallets for select using (user_id = auth.uid());
create policy rosetx_own on public.rose_transactions for select using (user_id = auth.uid());
create policy tasks_read on public.reward_tasks for select using (true);
create policy claims_own on public.reward_claims for select using (user_id = auth.uid());
create policy challenges_read on public.daily_challenges for select using (true);
create policy questions_read on public.questions for select using (auth.uid() is not null);
create policy answers_own on public.user_answers for select using (user_id = auth.uid());
create policy answers_delete on public.user_answers for delete using (user_id = auth.uid());
create policy unlocks_own on public.profile_unlocks for select using (user_id = auth.uid());
create policy games_read on public.games for select using (true);
create policy gsess_players on public.game_sessions for select using (auth.uid() in (player_a, player_b));
create policy gscores_own on public.game_scores for select using (user_id = auth.uid());
create policy voice_party on public.voice_sessions for select using (auth.uid() in (caller, callee));
create policy vsig_party on public.voice_signals for select using (
  exists (select 1 from public.voice_sessions v where v.id = session_id and auth.uid() in (v.caller, v.callee)));
create policy tickets_own on public.support_tickets for select using (user_id = auth.uid());
create policy replies_own on public.support_replies for select using (
  exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid()));
-- game_questions/prompts, mystery_slots, question_views, user_comments, comment_reactions: solo vía funciones

-- respuestas públicas visibles en el perfil (vía view_profile ampliado)
create or replace function public.public_answers(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('question', q.text, 'answer', a.answer) order by a.updated_at desc), '[]'::jsonb)
  from public.user_answers a join public.questions q on q.id = a.question_id
  where a.user_id = target and a.is_public and auth.uid() is not null and not public.is_blocked_between(auth.uid(), target);
$$;

-- ids de fotos para reaccionar a una foto concreta
create or replace function public.profile_photo_items(target uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', ph.id, 'path', ph.path) order by ph.is_main desc, ph.position), '[]'::jsonb)
  from public.profile_photos ph
  where ph.user_id = target and auth.uid() is not null and (ph.status = 'approved' or target = auth.uid())
    and public.profile_is_active(target) and not public.is_blocked_between(auth.uid(), target);
$$;

-- bucket privado para capturas adjuntas al soporte
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support', 'support', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']) on conflict (id) do nothing;
create policy "support upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'support' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "support read own" on storage.objects for select to authenticated
  using (bucket_id = 'support' and (storage.foldername(name))[1] = auth.uid()::text);

-- bienvenida automática al crear el perfil
create or replace function public.welcome_roses() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public._grant_task(new.id, 'welcome');
  return null;
end $$;
create trigger profiles_welcome after insert on public.profiles for each row execute function public.welcome_roses();

-- estadísticas de administración ampliadas
create or replace function public.admin_stats_social()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'roses_in_circulation', (select coalesce(sum(balance), 0) from public.rose_wallets),
    'roses_earned_today', (select coalesce(sum(amount), 0) from public.rose_transactions where amount > 0 and created_at::date = current_date),
    'roses_spent_total', (select coalesce(-sum(amount), 0) from public.rose_transactions where amount < 0),
    'unlocks', (select count(*) from public.profile_unlocks),
    'games_finished', (select count(*) from public.game_sessions where status = 'finished'),
    'games_active', (select count(*) from public.game_sessions where status = 'active'),
    'voice_calls', (select count(*) from public.voice_sessions where answered_at is not null),
    'voice_minutes', (select coalesce(round(sum(extract(epoch from (ended_at - answered_at))) / 60), 0) from public.voice_sessions where answered_at is not null and ended_at is not null),
    'answers', (select count(*) from public.user_answers),
    'comments', (select count(*) from public.user_comments),
    'hidden_comments', (select count(*) from public.user_comments where is_hidden),
    'open_tickets', (select count(*) from public.support_tickets where status in ('received', 'reviewing')));
$$;

-- =============================================================================
-- Permisos de ejecución: las funciones internas (_*) y de servidor NO las puede llamar el cliente
-- =============================================================================
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.public_comments(int) to anon;
grant execute on function public.public_activity() to anon;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like '\_%' or p.proname in ('grant_video_reward', 'admin_stats', 'admin_stats_social', 'admin_search_users'))
  loop
    execute format('revoke execute on function %s from authenticated', f.sig);
  end loop;
end $$;

-- tiempo real para juegos, llamadas y señalización
alter publication supabase_realtime add table public.game_sessions, public.voice_sessions, public.voice_signals;

-- saldo ligero para la barra superior
create or replace function public.rose_balance()
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select balance from public.rose_wallets where user_id = auth.uid()), 0);
$$;
grant execute on function public.rose_balance() to authenticated;
