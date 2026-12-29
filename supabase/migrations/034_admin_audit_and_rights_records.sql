-- Admin audit trail and content-rights records. Adds new objects only; existing data is not touched.
-- Apply in the Supabase SQL editor. Safe to run more than once.

create table if not exists public.admin_activity (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_name text,
  action text not null,
  entity text not null,
  label text,
  created_at timestamptz not null default now()
);
create index if not exists admin_activity_created_idx on public.admin_activity (created_at desc);

create table if not exists public.content_rights (
  id uuid primary key default gen_random_uuid(),
  content_id uuid references public.movies(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  rights_holder text not null check (char_length(btrim(rights_holder)) between 1 and 180),
  basis text not null default 'unverified' check (basis in ('licence','permission','own_work','public_domain','unverified')),
  territory text,
  expires_on date,
  translator_name text,
  translator_agreement boolean not null default false,
  evidence_url text check (evidence_url is null or evidence_url ~* '^https://'),
  notes text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists content_rights_content_idx on public.content_rights (content_id);
create index if not exists content_rights_created_by_idx on public.content_rights (created_by);

create table if not exists public.rights_reports (
  id uuid primary key default gen_random_uuid(),
  content_id uuid references public.movies(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  claimant text not null check (char_length(btrim(claimant)) between 1 and 180),
  contact text,
  reason text not null check (char_length(btrim(reason)) between 1 and 2000),
  status text not null default 'open' check (status in ('open','reviewing','removed','rejected')),
  resolved_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists rights_reports_content_idx on public.rights_reports (content_id);
create index if not exists rights_reports_created_by_idx on public.rights_reports (created_by);

alter table public.admin_activity enable row level security;
alter table public.content_rights enable row level security;
alter table public.rights_reports enable row level security;

revoke all on public.admin_activity, public.content_rights, public.rights_reports from anon, authenticated;
grant select on public.admin_activity to authenticated;
grant select, insert, update, delete on public.content_rights, public.rights_reports to authenticated;

drop policy if exists "Admins read activity" on public.admin_activity;
create policy "Admins read activity" on public.admin_activity for select to authenticated using ((select private.is_site_admin()));
drop policy if exists "Admins manage rights records" on public.content_rights;
create policy "Admins manage rights records" on public.content_rights for all to authenticated
  using ((select private.is_site_admin())) with check ((select private.is_site_admin()));
drop policy if exists "Admins manage rights reports" on public.rights_reports;
create policy "Admins manage rights reports" on public.rights_reports for all to authenticated
  using ((select private.is_site_admin())) with check ((select private.is_site_admin()));

-- Writes one line per change made by a signed-in administrator. Rows cannot be added or edited from the site.
create or replace function private.log_admin_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  new_row jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  old_row jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  cur jsonb := case when tg_op = 'DELETE' then old_row else new_row end;
  verb text;
  kind text;
  what text;
begin
  if auth.uid() is null or not coalesce(private.is_site_admin(), false) then return null; end if;
  if tg_op = 'UPDATE' and (new_row - 'updated_at') = (old_row - 'updated_at') then return null; end if;

  -- deleting a title only unlinks its rights records; the deletion itself is already logged
  if tg_op = 'UPDATE' and tg_table_name in ('content_rights','rights_reports')
     and new_row->>'content_id' is null and (new_row - 'content_id') = (old_row - 'content_id') then return null; end if;

  verb := case tg_op when 'INSERT' then 'Added' when 'DELETE' then 'Deleted' else 'Edited' end;
  if tg_op = 'UPDATE' then
    if new_row ? 'published' and new_row->>'published' is distinct from old_row->>'published' then
      verb := case when new_row->>'published' = 'true' then 'Published' else 'Unpublished' end;
    elsif new_row ? 'status' and new_row->>'status' is distinct from old_row->>'status' then
      verb := initcap(new_row->>'status');
    end if;
  end if;
  -- the VIP list marks old memberships expired by itself; that is not an administrator action
  if tg_table_name = 'vip_memberships' and new_row->>'status' = 'expired' then return null; end if;

  kind := case tg_table_name
    when 'movies' then coalesce(cur->>'content_type', 'title')
    when 'site_categories' then 'category'
    when 'site_translators' then 'translator'
    when 'site_announcements' then 'announcement'
    when 'content_purchase_requests' then 'purchase'
    when 'vip_memberships' then 'VIP membership'
    when 'content_rights' then 'rights record'
    when 'rights_reports' then 'rights report'
    when 'content_subtitles' then 'subtitle'
    when 'support_requests' then 'support request'
    else tg_table_name end;
  what := coalesce(cur->>'content_title', cur->>'title', cur->>'name', cur->>'subject', cur->>'label');
  if tg_table_name = 'vip_memberships' then
    select p.display_name into what from public.profiles p where p.id = (cur->>'user_id')::uuid;
  end if;

  insert into public.admin_activity (actor_id, actor_name, action, entity, label)
  values (auth.uid(), (select p.display_name from public.profiles p where p.id = auth.uid()), verb, kind, left(what, 200));
  return null;
end $$;
revoke all on function private.log_admin_activity() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['movies','site_categories','site_translators','site_announcements',
    'content_purchase_requests','vip_memberships','content_rights','rights_reports'] loop
    execute format('drop trigger if exists log_admin_activity on public.%I', t);
    execute format('create trigger log_admin_activity after insert or update or delete on public.%I for each row execute function private.log_admin_activity()', t);
  end loop;
end $$;
