-- Server-side snapshot prevents customers from changing a locked title's price in the browser.
create or replace function private.prepare_content_purchase_request()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text; v_price numeric(12,2); v_currency text; v_locked boolean; v_published boolean; v_email text;
begin
 if auth.uid() is null or new.user_id<>auth.uid() then raise exception 'Sign in to request content access.'; end if;
 select m.title,m.price_amount,m.price_currency,m.is_locked,m.published into v_title,v_price,v_currency,v_locked,v_published
 from public.movies m where m.id=new.content_id;
 if not found or not v_published then raise exception 'This content is not available.'; end if;
 if not v_locked then raise exception 'This title is not locked.'; end if;
 select u.email into v_email from auth.users u where u.id=auth.uid();
 new.content_title:=v_title; new.customer_email:=v_email; new.price_amount:=coalesce(v_price,0);
 new.price_currency:=coalesce(v_currency,'BIF'); new.payment_method:='whatsapp_manual'; new.status:='pending';
 new.reviewed_by:=null; new.reviewed_at:=null; new.admin_note:=null;
 return new;
end;
$$;
revoke all on function private.prepare_content_purchase_request() from public;
drop trigger if exists prepare_content_purchase_request on public.content_purchase_requests;
create trigger prepare_content_purchase_request before insert on public.content_purchase_requests
for each row execute function private.prepare_content_purchase_request();
