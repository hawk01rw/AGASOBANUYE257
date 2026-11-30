-- VIP membership management: manual payment verification, expiry and renewals.
create extension if not exists pg_cron;
create schema if not exists private;
grant usage on schema private to authenticated;

create table if not exists public.vip_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade unique,
  plan text not null default 'custom' check (plan in ('weekly','monthly','custom')),
  days_granted integer not null check (days_granted > 0 and days_granted <= 3650),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active','expired','revoked')),
  payment_method text not null default 'whatsapp_manual' check (payment_method in ('whatsapp_manual','mobile_money','cash','comp')),
  payment_reference text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists vip_memberships_expiry_idx on public.vip_memberships(status,expires_at);
create index if not exists vip_memberships_created_by_idx on public.vip_memberships(created_by);
alter table public.vip_memberships enable row level security;
drop policy if exists "VIP members read own membership" on public.vip_memberships;
drop policy if exists "Admins manage VIP memberships" on public.vip_memberships;
create policy "VIP members read own membership" on public.vip_memberships
  for select to authenticated using (user_id=(select auth.uid()));

create or replace function private._admin_studio_list_vip_members()
returns table (
  membership_id uuid,user_id uuid,email text,display_name text,plan text,
  days_granted integer,starts_at timestamptz,expires_at timestamptz,status text,
  payment_method text,payment_reference text,notes text
)
language plpgsql security definer set search_path=''
as $$
begin
  if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true) then raise exception 'Administrator access required'; end if;
  update public.vip_memberships v set status='expired',updated_at=now()
    where v.status='active' and v.expires_at<=now();
  return query
    select v.id,v.user_id,u.email::text,p.display_name,v.plan,v.days_granted,
      v.starts_at,v.expires_at,v.status,v.payment_method,v.payment_reference,v.notes
    from public.vip_memberships v join auth.users u on u.id=v.user_id
    left join public.profiles p on p.id=v.user_id order by v.expires_at desc;
end;
$$;
revoke all on function private._admin_studio_list_vip_members() from public,anon;
grant execute on function private._admin_studio_list_vip_members() to authenticated;

create function public.admin_studio_list_vip_members()
returns table (
  membership_id uuid,user_id uuid,email text,display_name text,plan text,
  days_granted integer,starts_at timestamptz,expires_at timestamptz,status text,
  payment_method text,payment_reference text,notes text
)
language sql security invoker set search_path=''
as $$ select * from private._admin_studio_list_vip_members(); $$;
revoke all on function public.admin_studio_list_vip_members() from public,anon;
grant execute on function public.admin_studio_list_vip_members() to authenticated;

create or replace function private._admin_studio_grant_vip(
  target_email text,plan_name text,days_to_add integer,
  payment_method_name text default 'whatsapp_manual',
  payment_ref text default null,admin_notes text default null
)
returns timestamptz
language plpgsql security definer set search_path=''
as $$
declare target_user_id uuid;next_expiry timestamptz;
begin
  if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true) then raise exception 'Administrator access required'; end if;
  if days_to_add is null or days_to_add<1 or days_to_add>3650 then raise exception 'Choose a membership duration between 1 and 3650 days'; end if;
  if plan_name not in ('weekly','monthly','custom') then raise exception 'Invalid VIP plan'; end if;
  if payment_method_name not in ('whatsapp_manual','mobile_money','cash','comp') then raise exception 'Invalid payment method'; end if;
  select u.id into target_user_id from auth.users u where lower(u.email)=lower(trim(target_email)) limit 1;
  if target_user_id is null then raise exception 'No registered account found for this email. Ask the customer to create an account first.'; end if;
  insert into public.vip_memberships as current_membership(
    user_id,plan,days_granted,starts_at,expires_at,status,payment_method,
    payment_reference,notes,created_by,updated_at
  ) values(
    target_user_id,plan_name,days_to_add,now(),now()+make_interval(days=>days_to_add),
    'active',payment_method_name,nullif(trim(payment_ref),''),nullif(trim(admin_notes),''),auth.uid(),now()
  )
  on conflict(user_id) do update set
    plan=excluded.plan,
    days_granted=current_membership.days_granted+excluded.days_granted,
    starts_at=greatest(current_membership.expires_at,now()),
    expires_at=greatest(current_membership.expires_at,now())+make_interval(days=>excluded.days_granted),
    status='active',payment_method=excluded.payment_method,
    payment_reference=excluded.payment_reference,notes=excluded.notes,
    created_by=auth.uid(),updated_at=now()
  returning expires_at into next_expiry;
  return next_expiry;
end;
$$;
revoke all on function private._admin_studio_grant_vip(text,text,integer,text,text,text) from public,anon;
grant execute on function private._admin_studio_grant_vip(text,text,integer,text,text,text) to authenticated;

create function public.admin_studio_grant_vip(
  target_email text,plan_name text,days_to_add integer,
  payment_method_name text default 'whatsapp_manual',payment_ref text default null,admin_notes text default null
)
returns timestamptz language sql security invoker set search_path=''
as $$ select private._admin_studio_grant_vip(target_email,plan_name,days_to_add,payment_method_name,payment_ref,admin_notes); $$;
revoke all on function public.admin_studio_grant_vip(text,text,integer,text,text,text) from public,anon;
grant execute on function public.admin_studio_grant_vip(text,text,integer,text,text,text) to authenticated;

create or replace function private._admin_studio_revoke_vip(target_email text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare target_user_id uuid;
begin
  if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true) then raise exception 'Administrator access required'; end if;
  select u.id into target_user_id from auth.users u where lower(u.email)=lower(trim(target_email)) limit 1;
  if target_user_id is null then raise exception 'User account not found'; end if;
  update public.vip_memberships set status='revoked',updated_at=now() where user_id=target_user_id;
  return found;
end;
$$;
revoke all on function private._admin_studio_revoke_vip(text) from public,anon;
grant execute on function private._admin_studio_revoke_vip(text) to authenticated;

create function public.admin_studio_revoke_vip(target_email text)
returns boolean language sql security invoker set search_path=''
as $$ select private._admin_studio_revoke_vip(target_email); $$;
revoke all on function public.admin_studio_revoke_vip(text) from public,anon;
grant execute on function public.admin_studio_revoke_vip(text) to authenticated;

create or replace function public.is_current_vip_member()
returns boolean language sql stable security invoker set search_path=''
as $$
  select exists(select 1 from public.vip_memberships v
    where v.user_id=auth.uid() and v.status='active' and v.expires_at>now());
$$;
revoke all on function public.is_current_vip_member() from public,anon;
grant execute on function public.is_current_vip_member() to authenticated;

create or replace function public.expire_vip_memberships()
returns integer language plpgsql security definer set search_path=''
as $$
declare affected integer;
begin
  update public.vip_memberships set status='expired',updated_at=now()
    where status='active' and expires_at<=now();
  get diagnostics affected=row_count;
  return affected;
end;
$$;
revoke all on function public.expire_vip_memberships() from public,anon,authenticated;

do $$
begin
  if exists(select 1 from cron.job where jobname='agasobanuye257-vip-expiry-hourly') then
    perform cron.unschedule('agasobanuye257-vip-expiry-hourly');
  end if;
  if exists(select 1 from cron.job where jobname='agasobanuye257-vip-expiry-every-5-minutes') then
    perform cron.unschedule('agasobanuye257-vip-expiry-every-5-minutes');
  end if;
  perform cron.schedule('agasobanuye257-vip-expiry-every-5-minutes','*/5 * * * *',
    'select public.expire_vip_memberships();');
end
$$;
