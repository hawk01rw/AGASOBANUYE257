-- One-time unlock codes. The administrator creates one after confirming a payment;
-- the signed-in customer redeems it and the title is added to their account.
begin;

create table if not exists public.content_unlock_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  content_id uuid not null references public.movies(id) on delete cascade,
  content_title text not null,
  request_id uuid references public.content_purchase_requests(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz
);
create index if not exists content_unlock_codes_content_idx on public.content_unlock_codes (content_id);
create index if not exists content_unlock_codes_request_idx on public.content_unlock_codes (request_id);
create index if not exists content_unlock_codes_user_idx on public.content_unlock_codes (user_id);
create index if not exists content_unlock_codes_created_by_idx on public.content_unlock_codes (created_by);
create index if not exists content_unlock_codes_redeemed_by_idx on public.content_unlock_codes (redeemed_by);

alter table public.content_unlock_codes enable row level security;
revoke all on public.content_unlock_codes from anon, authenticated;
grant select, delete on public.content_unlock_codes to authenticated;
drop policy if exists "Admins read unlock codes" on public.content_unlock_codes;
create policy "Admins read unlock codes" on public.content_unlock_codes for select to authenticated using ((select private.is_site_admin()));
drop policy if exists "Admins cancel unused unlock codes" on public.content_unlock_codes;
create policy "Admins cancel unused unlock codes" on public.content_unlock_codes for delete to authenticated using ((select private.is_site_admin()) and redeemed_at is null);

create or replace function private.create_unlock_code(p_request_id uuid, p_content_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_req public.content_purchase_requests%rowtype; v_content uuid := p_content_id; v_title text; v_code text;
begin
  if not coalesce(private.is_site_admin(), false) then raise exception 'Administrator access required'; end if;
  if p_request_id is not null then
    select * into v_req from public.content_purchase_requests where id = p_request_id for update;
    if not found or v_req.status <> 'pending' then raise exception 'This request is no longer waiting for confirmation.'; end if;
    select code into v_code from public.content_unlock_codes where request_id = p_request_id and redeemed_at is null limit 1;
    if v_code is not null then return v_code; end if;
    v_content := v_req.content_id;
  end if;
  select title into v_title from public.movies where id = v_content and is_locked;
  if v_title is null then raise exception 'Choose a locked title.'; end if;
  loop
    v_code := upper(substr(md5(gen_random_uuid()::text), 1, 12));
    exit when not exists (select 1 from public.content_unlock_codes where code = v_code);
  end loop;
  insert into public.content_unlock_codes (code, content_id, content_title, request_id, user_id, created_by)
  values (v_code, v_content, v_title, p_request_id, v_req.user_id, auth.uid());
  insert into public.admin_activity (actor_id, actor_name, action, entity, label)
  values (auth.uid(), coalesce((select display_name from public.profiles where id = auth.uid()), 'Administrator'), 'Added', 'unlock code', v_title);
  return v_code;
end;
$$;

create or replace function private.redeem_unlock_code(p_code text, p_content_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v public.content_unlock_codes%rowtype; v_uid uuid := auth.uid(); v_request uuid;
begin
  if v_uid is null then raise exception 'Sign in to use your code.'; end if;
  select * into v from public.content_unlock_codes
    where code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) for update;
  if not found or v.content_id <> p_content_id then raise exception 'That code is not valid for this title.'; end if;
  if v.user_id is not null and v.user_id <> v_uid then raise exception 'That code belongs to another account.'; end if;
  if v.redeemed_at is not null then
    if v.redeemed_by = v_uid then return true; end if;
    raise exception 'That code has already been used.';
  end if;

  v_request := v.request_id;
  if v_request is null then
    select id into v_request from public.content_purchase_requests
      where user_id = v_uid and content_id = v.content_id and status = 'pending' order by created_at desc limit 1;
    if v_request is null then
      -- the existing trigger fills in the title, price and email
      insert into public.content_purchase_requests (user_id, content_id, content_title, price_amount)
      values (v_uid, v.content_id, v.content_title, 0) returning id into v_request;
    end if;
  end if;
  update public.content_purchase_requests
    set status = 'approved', reviewed_by = v.created_by, reviewed_at = now(), updated_at = now()
    where id = v_request and user_id = v_uid and status in ('pending', 'approved');
  if not found then raise exception 'This payment request was rejected or cancelled. Contact support.'; end if;
  update public.content_unlock_codes set redeemed_by = v_uid, redeemed_at = now(), request_id = v_request where id = v.id;
  return true;
end;
$$;

revoke all on function private.create_unlock_code(uuid, uuid) from public, anon;
revoke all on function private.redeem_unlock_code(text, uuid) from public, anon;
grant execute on function private.create_unlock_code(uuid, uuid) to authenticated;
grant execute on function private.redeem_unlock_code(text, uuid) to authenticated;

create or replace function public.admin_create_unlock_code(p_request_id uuid default null, p_content_id uuid default null)
returns text language sql security invoker set search_path = '' as $$ select private.create_unlock_code(p_request_id, p_content_id); $$;
create or replace function public.redeem_unlock_code(p_code text, p_content_id uuid)
returns boolean language sql security invoker set search_path = '' as $$ select private.redeem_unlock_code(p_code, p_content_id); $$;
revoke all on function public.admin_create_unlock_code(uuid, uuid) from public, anon;
revoke all on function public.redeem_unlock_code(text, uuid) from public, anon;
grant execute on function public.admin_create_unlock_code(uuid, uuid) to authenticated;
grant execute on function public.redeem_unlock_code(text, uuid) to authenticated;

commit;
