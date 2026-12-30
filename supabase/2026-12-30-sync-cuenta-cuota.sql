-- Margen: conflictos de sync en el servidor, eliminación de cuenta y cuota de IA
-- Correr en el SQL Editor de Supabase ANTES de redesplegar la función `recommend`.
-- Se puede correr más de una vez.

-- ========== Una versión vieja nunca pisa una más nueva ==========
-- Devolver null en un BEFORE UPDATE descarta esa fila sin fallar el lote.
-- Los triggers corren en orden alfabético: *_lww va antes que *_touch.

create or replace function public.keep_newest()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.updated_at <= old.updated_at then
    return null;
  end if;
  return new;
end $$;

drop trigger if exists books_lww on public.books;
create trigger books_lww before update on public.books
  for each row execute function public.keep_newest();
drop trigger if exists notes_lww on public.notes;
create trigger notes_lww before update on public.notes
  for each row execute function public.keep_newest();
drop trigger if exists pendings_lww on public.pendings;
create trigger pendings_lww before update on public.pendings
  for each row execute function public.keep_newest();

-- ========== Eliminar la propia cuenta desde la app ==========
-- El resto de tablas se vacía por `on delete cascade`.

create or replace function public.delete_own_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para eliminar tu cuenta.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- ========== Cuota diaria de recomendaciones ==========
-- Sin políticas RLS a propósito: solo la toca la Edge Function con service_role.

create table if not exists public.recommend_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  used integer not null default 0,
  primary key (user_id, day)
);
alter table public.recommend_usage enable row level security;

/* Suma un uso y dice si todavía estaba dentro del límite. */
create or replace function public.consume_recommendation(p_user uuid, p_limit integer)
returns boolean language sql security definer set search_path = '' as $$
  insert into public.recommend_usage as u (user_id, used) values (p_user, 1)
  on conflict (user_id, day) do update set used = u.used + 1
  returning used <= p_limit;
$$;

revoke execute on function public.consume_recommendation(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_recommendation(uuid, integer) to service_role;
