-- Per-title paywall metadata and manual payment approval requests.
alter table public.movies add column if not exists is_locked boolean not null default false;
alter table public.movies add column if not exists price_amount numeric(12,2) not null default 0;
alter table public.movies add column if not exists price_currency text not null default 'BIF';
do $$ begin
 if not exists(select 1 from pg_constraint where conname='movies_price_nonnegative') then
  alter table public.movies add constraint movies_price_nonnegative check(price_amount>=0);
 end if;
end $$;
create table if not exists public.content_purchase_requests(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 content_id uuid not null references public.movies(id) on delete cascade,
 content_title text not null,
 customer_email text,
 price_amount numeric(12,2) not null check(price_amount>=0),
 price_currency text not null default 'BIF',
 payment_method text not null default 'whatsapp_manual',
 payment_reference text,
 proof_url text,
 status text not null default 'pending' check(status in('pending','approved','rejected','cancelled')),
 admin_note text,
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists content_purchase_requests_user_idx on public.content_purchase_requests(user_id,created_at desc);
create index if not exists content_purchase_requests_content_idx on public.content_purchase_requests(content_id,status);
alter table public.content_purchase_requests enable row level security;
grant select,insert,update on public.content_purchase_requests to authenticated;
drop policy if exists "Users read own content purchase requests" on public.content_purchase_requests;
create policy "Users read own content purchase requests" on public.content_purchase_requests for select to authenticated using(user_id=(select auth.uid()) or (select private.is_site_admin()));
drop policy if exists "Users request own content purchases" on public.content_purchase_requests;
create policy "Users request own content purchases" on public.content_purchase_requests for insert to authenticated with check(user_id=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null);
drop policy if exists "Admins review content purchase requests" on public.content_purchase_requests;
create policy "Admins review content purchase requests" on public.content_purchase_requests for update to authenticated using((select private.is_site_admin())) with check((select private.is_site_admin()));
