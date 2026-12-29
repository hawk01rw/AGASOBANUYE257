-- Issue a unique, content-specific unlock code only after manual payment approval.
-- Existing approved purchases remain accessible so current customers are not locked out.
alter table public.content_purchase_requests
  add column if not exists unlock_code text,
  add column if not exists code_redeemed_at timestamptz,
  add column if not exists unlock_code_attempts integer not null default 0,
  add column if not exists unlock_code_locked_until timestamptz;

create unique index if not exists content_purchase_requests_unlock_code_uidx
  on public.content_purchase_requests (upper(unlock_code))
  where unlock_code is not null;

update public.content_purchase_requests
set code_redeemed_at = coalesce(code_redeemed_at, reviewed_at, now())
where status = 'approved' and code_redeemed_at is null;

create or replace function private.issue_content_unlock_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  candidate text;
begin
  if new.status <> 'approved' then
    new.unlock_code := null;
    new.code_redeemed_at := null;
    return new;
  end if;

  if new.unlock_code is null then
    loop
      candidate := 'IND-' || substr(replace(upper(gen_random_uuid()::text), '-', ''), 1, 20);
      exit when not exists (
        select 1 from public.content_purchase_requests r
        where upper(r.unlock_code) = candidate
      );
    end loop;
    new.unlock_code := candidate;
    new.unlock_code_attempts := 0;
    new.unlock_code_locked_until := null;
  end if;
  return new;
end;
$function$;

revoke all on function private.issue_content_unlock_code() from public;

drop trigger if exists issue_content_unlock_code on public.content_purchase_requests;
create trigger issue_content_unlock_code
before insert or update of status, unlock_code
on public.content_purchase_requests
for each row execute function private.issue_content_unlock_code();

-- Only a signed-in owner can redeem their own approved code. The code is bound
-- to both the account and the specific content, and cannot unlock another title.
create or replace function public.redeem_content_unlock_code(
  target_content_id uuid,
  submitted_code text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  purchase_id uuid;
  stored_code text;
  attempts integer;
  locked_until timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in before entering your unlock code.';
  end if;
  if nullif(trim(submitted_code), '') is null then
    raise exception 'Enter the unlock code sent by INDUNDIFILMS.';
  end if;

  select r.id, r.unlock_code, r.unlock_code_attempts, r.unlock_code_locked_until
    into purchase_id, stored_code, attempts, locked_until
  from public.content_purchase_requests r
  where r.user_id = auth.uid()
    and r.content_id = target_content_id
    and r.status = 'approved'
    and r.unlock_code is not null
  order by r.reviewed_at desc nulls last, r.created_at desc
  limit 1
  for update;

  if purchase_id is null then
    raise exception 'No approved purchase with an unlock code was found for this title.';
  end if;
  if locked_until is not null and locked_until > now() then
    raise exception 'Too many incorrect codes. Please wait 15 minutes before trying again.';
  end if;

  if upper(stored_code) <> upper(trim(submitted_code)) then
    update public.content_purchase_requests
    set unlock_code_attempts = coalesce(attempts, 0) + 1,
        unlock_code_locked_until = case when coalesce(attempts, 0) + 1 >= 8 then now() + interval '15 minutes' else null end,
        updated_at = now()
    where id = purchase_id;
    raise exception 'That code is incorrect for this title. Check the code and try again.';
  end if;

  update public.content_purchase_requests
  set code_redeemed_at = coalesce(code_redeemed_at, now()),
      unlock_code_attempts = 0,
      unlock_code_locked_until = null,
      updated_at = now()
  where id = purchase_id;
  return true;
end;
$function$;

revoke all on function public.redeem_content_unlock_code(uuid, text) from public, anon;
grant execute on function public.redeem_content_unlock_code(uuid, text) to authenticated;

-- Enforce code redemption at the database playback boundary. VIP and admins
-- keep their existing access, and free content remains unaffected.
create or replace function private.can_access_movie(
  p_movie_id uuid,
  p_series_id uuid,
  p_is_locked boolean
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_site_admin()
    or (
      not coalesce(p_is_locked, false)
      and (
        p_series_id is null
        or not exists (
          select 1 from public.movies parent
          where parent.id = p_series_id and parent.is_locked = true
        )
      )
    )
    or exists (
      select 1 from public.vip_memberships vip
      where vip.user_id = (select auth.uid())
        and vip.status = 'active'
        and vip.starts_at <= now()
        and vip.expires_at > now()
    )
    or exists (
      select 1 from public.content_purchase_requests req
      where req.user_id = (select auth.uid())
        and req.status = 'approved'
        and req.code_redeemed_at is not null
        and req.content_id in (p_movie_id, p_series_id)
    );
$function$;

revoke all on function private.can_access_movie(uuid, uuid, boolean) from public;
grant execute on function private.can_access_movie(uuid, uuid, boolean) to anon, authenticated;
