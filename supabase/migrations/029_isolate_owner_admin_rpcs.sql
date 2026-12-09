-- Keep the owner-only administrator operations behind private, guarded functions.
-- Public RPCs remain SECURITY INVOKER wrappers for compatibility with the admin UI.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private._admin_studio_list_admins()
returns table(email text,is_admin boolean)
language plpgsql
security definer
set search_path=''
as $$
begin
  if lower(coalesce(auth.jwt()->>'email','')) <> 'mrhawk2007@gmail.com' then
    raise exception 'Only the project owner can manage administrators';
  end if;
  return query
    select u.email::text,p.is_admin
    from auth.users u
    join public.profiles p on p.id=u.id
    where p.is_admin=true
    order by u.email;
end;
$$;
revoke all on function private._admin_studio_list_admins() from public,anon;
grant execute on function private._admin_studio_list_admins() to authenticated;

create or replace function public.admin_studio_list_admins()
returns table(email text,is_admin boolean)
language sql
security invoker
set search_path=''
as $$ select * from private._admin_studio_list_admins(); $$;
revoke all on function public.admin_studio_list_admins() from public,anon;
grant execute on function public.admin_studio_list_admins() to authenticated;

create or replace function private._admin_studio_manage_admin(target_email text,make_admin boolean)
returns boolean
language plpgsql
security definer
set search_path=''
as $$
declare target_user_id uuid;
begin
  if lower(coalesce(auth.jwt()->>'email','')) <> 'mrhawk2007@gmail.com' then
    raise exception 'Only the project owner can manage administrators';
  end if;
  if lower(trim(target_email))='mrhawk2007@gmail.com' and make_admin=false then
    raise exception 'The project owner cannot be removed';
  end if;
  select u.id into target_user_id
  from auth.users u
  where lower(u.email)=lower(trim(target_email))
  limit 1;
  if target_user_id is null then
    raise exception 'User account not found. Register this user first.';
  end if;
  insert into public.profiles(id,is_admin)
  values(target_user_id,make_admin)
  on conflict(id) do update set is_admin=excluded.is_admin;
  return true;
end;
$$;
revoke all on function private._admin_studio_manage_admin(text,boolean) from public,anon;
grant execute on function private._admin_studio_manage_admin(text,boolean) to authenticated;

create or replace function public.admin_studio_manage_admin(target_email text,make_admin boolean)
returns boolean
language sql
security invoker
set search_path=''
as $$ select private._admin_studio_manage_admin(target_email,make_admin); $$;
revoke all on function public.admin_studio_manage_admin(text,boolean) from public,anon;
grant execute on function public.admin_studio_manage_admin(text,boolean) to authenticated;
