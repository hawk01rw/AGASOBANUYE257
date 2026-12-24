-- Fixes: paywall bypass, VIP lock-out after early renewal, movie-part playback.
begin;

-- 1. Migration 005 lets any signed-in user read every published row, locked ones too.
--    Permissive policies are OR'ed, so it overrides the paywall from 026.
drop policy if exists "Admin Studio can read all catalogue rows" on public.movies;
drop policy if exists "Admins read all catalogue rows" on public.movies;
create policy "Admins read all catalogue rows" on public.movies
  for select to authenticated using ((select private.is_site_admin()));

-- 2. Renewing early moved starts_at into the future, which blocked the member.
create or replace function private._admin_studio_grant_vip(
  target_email text,plan_name text,days_to_add integer,
  payment_method_name text default 'whatsapp_manual',
  payment_ref text default null,admin_notes text default null
)
returns timestamptz
language plpgsql security definer set search_path=''
as $$
declare target_user_id uuid; next_expiry timestamptz;
begin
  if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true) then raise exception 'Administrator access required'; end if;
  if days_to_add is null or days_to_add<1 or days_to_add>3650 then raise exception 'Choose a membership duration between 1 and 3650 days'; end if;
  if plan_name not in ('weekly','monthly','custom') then raise exception 'Invalid VIP plan'; end if;
  if payment_method_name not in ('whatsapp_manual','mobile_money','cash','comp') then raise exception 'Invalid payment method'; end if;
  select u.id into target_user_id from auth.users u where lower(u.email)=lower(trim(target_email)) limit 1;
  if target_user_id is null then raise exception 'No registered account found for this email. Ask the customer to create an account first.'; end if;
  insert into public.vip_memberships as cur(
    user_id,plan,days_granted,starts_at,expires_at,status,payment_method,
    payment_reference,notes,created_by,updated_at
  ) values(
    target_user_id,plan_name,days_to_add,now(),now()+make_interval(days=>days_to_add),
    'active',payment_method_name,nullif(trim(payment_ref),''),nullif(trim(admin_notes),''),auth.uid(),now()
  )
  on conflict(user_id) do update set
    plan=excluded.plan,
    days_granted=least(cur.days_granted+excluded.days_granted,3650),
    starts_at=case when cur.status='active' and cur.expires_at>now() then least(cur.starts_at,now()) else now() end,
    expires_at=case when cur.status='active' and cur.expires_at>now() then cur.expires_at else now() end
      + make_interval(days=>excluded.days_granted),
    status='active',payment_method=excluded.payment_method,
    payment_reference=excluded.payment_reference,notes=excluded.notes,
    created_by=auth.uid(),updated_at=now()
  returning expires_at into next_expiry;
  return next_expiry;
end;
$$;

-- Unblock members already affected.
update public.vip_memberships set starts_at=now(), updated_at=now()
  where status='active' and starts_at>now();

-- 3. Let viewers play uploaded part videos they are allowed to see.
--    movie_parts row security still applies inside this check.
drop policy if exists "Accessible movie part videos are playable" on storage.objects;
create policy "Accessible movie part videos are playable" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id='movie-videos'
    and exists(select 1 from public.movie_parts p where p.video_path=storage.objects.name)
  );

commit;