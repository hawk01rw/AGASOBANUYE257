-- Admin-approved one-time purchases grant permanent access to a locked title.
-- Customers still create a registered account and submit a WhatsApp payment request.
-- Admins can also grant access directly after independently confirming payment.

create or replace function private.prepare_content_purchase_request()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_title text;
  v_price numeric(12,2);
  v_currency text;
  v_locked boolean;
  v_published boolean;
  v_email text;
  v_admin boolean;
begin
  if auth.uid() is null then
    raise exception 'Sign in to request content access.';
  end if;

  v_admin := private.is_site_admin();
  if new.user_id <> auth.uid() and not v_admin then
    raise exception 'You can only request access for your own account.';
  end if;

  select m.title,m.price_amount,m.price_currency,m.is_locked,m.published
    into v_title,v_price,v_currency,v_locked,v_published
  from public.movies m
  where m.id=new.content_id;

  if not found or not v_published then
    raise exception 'This content is not available.';
  end if;
  if not v_locked then
    raise exception 'This title is not locked.';
  end if;

  select u.email into v_email from auth.users u where u.id=new.user_id;
  if v_email is null then
    raise exception 'The customer account could not be found.';
  end if;

  new.content_title := v_title;
  new.customer_email := v_email;
  new.price_amount := coalesce(v_price,0);
  new.price_currency := coalesce(v_currency,'BIF');

  if v_admin and new.reviewed_by = auth.uid() then
    new.payment_method := 'admin_manual';
    new.status := 'approved';
    new.reviewed_by := auth.uid();
    new.reviewed_at := coalesce(new.reviewed_at,now());
  else
    new.payment_method := 'whatsapp_manual';
    new.status := 'pending';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.admin_note := null;
  end if;
  return new;
end;
$function$;

revoke all on function private.prepare_content_purchase_request() from public;

create or replace function private._admin_studio_grant_content_access(
  target_email text,
  target_content_id uuid,
  payment_ref text default null,
  admin_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  target_user_id uuid;
  target_title text;
  existing_id uuid;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.is_admin=true
  ) then
    raise exception 'Administrator access required.';
  end if;

  if nullif(trim(target_email),'') is null then
    raise exception 'Enter the customer account email.';
  end if;

  select u.id into target_user_id
  from auth.users u
  where lower(u.email)=lower(trim(target_email))
  limit 1;

  if target_user_id is null then
    raise exception 'No registered account found. Ask the customer to create an account first.';
  end if;

  select m.title into target_title
  from public.movies m
  where m.id=target_content_id and m.published=true and m.is_locked=true;

  if target_title is null then
    raise exception 'Choose a published title that has paid access enabled.';
  end if;

  select r.id into existing_id
  from public.content_purchase_requests r
  where r.user_id=target_user_id and r.content_id=target_content_id and r.status='approved'
  order by r.reviewed_at desc nulls last
  limit 1;

  if existing_id is not null then
    return existing_id;
  end if;

  select r.id into existing_id
  from public.content_purchase_requests r
  where r.user_id=target_user_id and r.content_id=target_content_id and r.status='pending'
  order by r.created_at desc
  limit 1;

  if existing_id is not null then
    update public.content_purchase_requests
    set status='approved',
        payment_method='admin_manual',
        payment_reference=nullif(trim(payment_ref),''),
        admin_note=nullif(trim(admin_notes),''),
        reviewed_by=auth.uid(),
        reviewed_at=now(),
        updated_at=now()
    where id=existing_id;
    return existing_id;
  end if;

  insert into public.content_purchase_requests(
    user_id,content_id,content_title,customer_email,price_amount,price_currency,
    payment_method,payment_reference,status,admin_note,reviewed_by,reviewed_at
  )
  select target_user_id,m.id,m.title,
    (select u.email from auth.users u where u.id=target_user_id),
    m.price_amount,m.price_currency,'admin_manual',nullif(trim(payment_ref),''),
    'approved',nullif(trim(admin_notes),''),auth.uid(),now()
  from public.movies m
  where m.id=target_content_id
  returning id into existing_id;

  return existing_id;
end;
$function$;

revoke all on function private._admin_studio_grant_content_access(text,uuid,text,text) from public;
grant execute on function private._admin_studio_grant_content_access(text,uuid,text,text) to authenticated;

create or replace function public.admin_studio_grant_content_access(
  target_email text,
  target_content_id uuid,
  payment_ref text default null,
  admin_notes text default null
)
returns uuid
language sql
set search_path to ''
as $function$
  select private._admin_studio_grant_content_access(target_email,target_content_id,payment_ref,admin_notes);
$function$;

revoke all on function public.admin_studio_grant_content_access(text,uuid,text,text) from public;
grant execute on function public.admin_studio_grant_content_access(text,uuid,text,text) to authenticated;
