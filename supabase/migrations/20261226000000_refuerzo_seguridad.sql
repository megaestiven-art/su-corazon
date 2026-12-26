-- Refuerzo de seguridad. No borra ni modifica datos, usuarios ni fotos.
begin;

-- 1. Nadie puede listar de golpe las fotos de todos los usuarios.
--    La app sigue mostrándolas con view_profile / profile_photo_items y can_view_photo.
drop policy if exists photos_visible on public.profile_photos;

-- 2. Tras deshacer una conexión o bloquear, tampoco se pueden subir imágenes a ese chat.
create or replace function public.can_send_to_conversation(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversations c join public.matches m on m.id = c.match_id
    where c.id = conv and auth.uid() in (m.user_a, m.user_b) and m.unmatched_at is null
      and not public.is_blocked_between(m.user_a, m.user_b));
$$;
revoke execute on function public.can_send_to_conversation(uuid) from public, anon;
grant execute on function public.can_send_to_conversation(uuid) to authenticated, service_role;
drop policy if exists "chat upload member" on storage.objects;
create policy "chat upload member" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images' and public.can_send_to_conversation(((storage.foldername(name))[1])::uuid));

-- 3. Funciones internas: un usuario ya no puede consultar el plan o la actividad de otro.
revoke execute on function public.current_plan(uuid) from public, anon, authenticated;
revoke execute on function public.likes_today(uuid) from public, anon, authenticated;
revoke execute on function public.daily_like_limit(uuid) from public, anon, authenticated;
revoke execute on function public.check_rate(text, int, int) from public, anon, authenticated;
revoke execute on function public.rose_balance() from public, anon;

commit;
