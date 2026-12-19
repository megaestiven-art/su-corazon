-- =====================================================================
-- Galería ampliada (hasta 30 fotos) y campos nuevos del perfil
--   · profile_photos: «Foto sin filtro», «Mi foto favorita» (una), portada (una)
--   · profiles: signo zodiacal, ¿tienes hijos?, ¿quieres hijos?
--   · Recompensas de rositas por fotos, calculadas SIEMPRE en el servidor
-- Migración aditiva: no borra datos existentes.
-- =====================================================================

-- ---------- Fotos ----------
alter table public.profile_photos
  add column if not exists no_filter boolean not null default false,
  add column if not exists is_favorite boolean not null default false,
  add column if not exists is_cover boolean not null default false;

create unique index if not exists profile_photos_one_favorite on public.profile_photos (user_id) where is_favorite;
create unique index if not exists profile_photos_one_cover on public.profile_photos (user_id) where is_cover;

-- El usuario solo puede cambiar la etiqueta «sin filtro» directamente; favorita y portada van por RPC
grant update (no_filter) on public.profile_photos to authenticated;
drop policy if exists photos_update_own on public.profile_photos;
create policy photos_update_own on public.profile_photos for update using (user_id = auth.uid()) with check (user_id = auth.uid());

insert into public.app_settings (key, value) values ('max_photos', '30'::jsonb)
  on conflict (key) do update set value = '30'::jsonb;

-- Marca o desmarca una foto como favorita / portada (como máximo una de cada por persona)
create or replace function public.set_photo_flag(photo uuid, flag text, on_off boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); owner uuid;
begin
  select user_id into owner from public.profile_photos where id = photo;
  if owner is null or owner <> uid then raise exception 'Foto no encontrada'; end if;
  if flag = 'favorite' then
    update public.profile_photos set is_favorite = false where user_id = uid and is_favorite and id <> photo;
    update public.profile_photos set is_favorite = on_off where id = photo;
  elsif flag = 'cover' then
    update public.profile_photos set is_cover = false where user_id = uid and is_cover and id <> photo;
    update public.profile_photos set is_cover = on_off where id = photo;
  else
    raise exception 'Etiqueta no válida';
  end if;
end $$;
grant execute on function public.set_photo_flag(uuid, text, boolean) to authenticated;

-- ---------- Recompensas por fotos ----------
-- +5 rositas por cada foto nueva por encima del máximo ya premiado (borrar y volver a subir no da más)
-- +20 extra al llegar a 10 fotos y otros +20 al llegar a 20.
create table if not exists public.photo_reward_state (
  user_id uuid primary key references auth.users on delete cascade,
  max_rewarded int not null default 0
);
alter table public.photo_reward_state enable row level security;
drop policy if exists photo_reward_own on public.photo_reward_state;
create policy photo_reward_own on public.photo_reward_state for select using (user_id = auth.uid());

insert into public.reward_tasks (key, title, description, category, amount, daily_limit, sort) values
  ('gallery_photo', 'Foto nueva en la galería', '+5 por cada foto nueva (hasta 30)', 'activity', 5, null, 40),
  ('gallery_10', 'Galería de 10 fotos', 'Bonus al llegar a 10 fotos', 'activity', 20, null, 41),
  ('gallery_20', 'Galería de 20 fotos', 'Bonus al llegar a 20 fotos', 'activity', 20, null, 42)
on conflict (key) do nothing;

create or replace function public.claim_photo_rewards()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := public.assert_active_user(); n int; prev int; got int := 0; i int; per int;
begin
  select count(*) into n from public.profile_photos where user_id = uid and status <> 'rejected';
  n := least(n, 30);
  insert into public.photo_reward_state (user_id) values (uid) on conflict do nothing;
  select max_rewarded into prev from public.photo_reward_state where user_id = uid for update;
  if n > prev then
    select amount into per from public.reward_tasks where key = 'gallery_photo' and active;
    for i in prev + 1 .. n loop
      -- cada número de foto se premia una sola vez en la vida de la cuenta (ref = número)
      got := got + public._grant(uid, 'gallery_photo:' || i, coalesce(per, 5), null, i::text, 'Foto nueva en la galería');
    end loop;
    if n >= 10 then got := got + public._grant_task(uid, 'gallery_10'); end if;
    if n >= 20 then got := got + public._grant_task(uid, 'gallery_20'); end if;
    update public.photo_reward_state set max_rewarded = n where user_id = uid;
  end if;
  return jsonb_build_object('earned', got, 'photos', n, 'max_rewarded', greatest(n, prev),
    'balance', (select balance from public.rose_wallets where user_id = uid));
end $$;
grant execute on function public.claim_photo_rewards() to authenticated;

-- ---------- Perfil ----------
alter table public.profiles
  add column if not exists zodiac_sign text check (zodiac_sign in
    ('aries','tauro','geminis','cancer','leo','virgo','libra','escorpio','sagitario','capricornio','acuario','piscis')),
  add column if not exists has_kids text check (has_kids in ('no','si','prefiero_no_decir')),
  add column if not exists wants_kids text check (wants_kids in ('si','no','quizas','prefiero_no_decir'));

-- Biografía: 500 caracteres como máximo en las ediciones nuevas (las antiguas más largas se respetan)
create or replace function public.enforce_bio_500()
returns trigger language plpgsql set search_path = public as $$
begin
  if char_length(new.bio) > 500 and (tg_op = 'INSERT' or new.bio is distinct from old.bio) then
    raise exception 'La biografía admite como máximo 500 caracteres';
  end if;
  return new;
end $$;
drop trigger if exists profiles_bio_500 on public.profiles;
create trigger profiles_bio_500 before insert or update of bio on public.profiles
  for each row execute function public.enforce_bio_500();

grant update (zodiac_sign, has_kids, wants_kids) on public.profiles to authenticated;

-- ---------- Perfil visto por otras personas: añade los campos nuevos ----------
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
    'zodiac_sign', p.zodiac_sign,
    'has_kids', case when p.has_kids = 'prefiero_no_decir' then null else p.has_kids end,
    'wants_kids', case when p.wants_kids = 'prefiero_no_decir' then null else p.wants_kids end,
    'liked', exists (select 1 from public.likes where liker_id = uid and likee_id = target),
    'favorite', exists (select 1 from public.favorites where user_id = uid and target_id = target),
    'match', (select jsonb_build_object('match_id', m.id, 'conversation_id', c.id) from public.matches m
              left join public.conversations c on c.match_id = m.id
              where m.user_a = least(uid, target) and m.user_b = greatest(uid, target) and m.unmatched_at is null),
    'photos', coalesce((select jsonb_agg(ph.path order by ph.is_main desc, ph.position)
               from public.profile_photos ph where ph.user_id = target and (ph.status = 'approved' or target = uid)), '[]'::jsonb),
    'photo_tags', coalesce((select jsonb_agg(jsonb_build_object('path', ph.path, 'no_filter', ph.no_filter, 'favorite', ph.is_favorite)
               order by ph.is_main desc, ph.position)
               from public.profile_photos ph where ph.user_id = target and (ph.status = 'approved' or target = uid)), '[]'::jsonb),
    'cover', (select ph.path from public.profile_photos ph
              where ph.user_id = target and ph.is_cover and (ph.status = 'approved' or target = uid) limit 1));
  if target <> uid then
    insert into public.profile_visits (visitor_id, visited_id) values (uid, target) on conflict do nothing;
    if found and p.show_profile_visits then
      insert into public.notifications (user_id, type, actor_id) values (target, 'visit', uid);
    end if;
  end if;
  return res;
end $$;

revoke execute on function public.set_photo_flag(uuid, text, boolean) from public, anon;
revoke execute on function public.claim_photo_rewards() from public, anon;
revoke execute on function public.view_profile(uuid) from public, anon;
