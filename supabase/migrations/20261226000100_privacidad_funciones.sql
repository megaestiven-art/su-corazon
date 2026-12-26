-- Completa el refuerzo de seguridad. No borra ni modifica datos.
begin;

-- 1. La última actividad solo la escribe el servidor (touch_activity), no el usuario a mano.
revoke update (last_active_at) on public.profiles from authenticated, anon;

-- 2. Favoritos: misma regla de bloqueos, sin exponer una función que consulta los de otras personas.
create or replace function public.blocked_with_me(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_blocked_between(auth.uid(), other);
$$;
revoke execute on function public.blocked_with_me(uuid) from public, anon;
grant execute on function public.blocked_with_me(uuid) to authenticated, service_role;
drop policy if exists favorites_insert on public.favorites;
create policy favorites_insert on public.favorites for insert
  with check (user_id = auth.uid() and not public.blocked_with_me(target_id));
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

-- 3. El progreso del perfil solo se puede consultar para uno mismo.
alter function public.profile_completion(uuid) rename to _profile_completion;
revoke execute on function public._profile_completion(uuid) from public, anon, authenticated;
create function public.profile_completion(uid uuid default auth.uid())
returns jsonb language sql stable security definer set search_path = public as $$
  select case when uid = auth.uid() then public._profile_completion(uid) end;
$$;
revoke execute on function public.profile_completion(uuid) from public, anon;
grant execute on function public.profile_completion(uuid) to authenticated, service_role;

commit;
