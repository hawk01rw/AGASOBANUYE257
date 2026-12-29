-- Subtitles and member support requests. Adds new objects only; safe to run more than once.
-- Run after 034.

create table if not exists public.content_subtitles (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.movies(id) on delete cascade,
  part integer not null default 1 check (part between 1 and 12),
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  label text not null check (char_length(btrim(label)) between 1 and 40),
  vtt text not null check (vtt like 'WEBVTT%' and octet_length(vtt) <= 500000),
  created_at timestamptz not null default now(),
  unique (content_id, part, lang)
);

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email text,
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  reply text check (reply is null or char_length(reply) <= 2000),
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_requests_user_idx on public.support_requests (user_id, created_at desc);
create index if not exists support_requests_status_idx on public.support_requests (status, created_at desc);

alter table public.content_subtitles enable row level security;
alter table public.support_requests enable row level security;

revoke all on public.content_subtitles, public.support_requests from anon, authenticated;
grant select on public.content_subtitles to anon, authenticated;
grant insert, update, delete on public.content_subtitles to authenticated;
grant select on public.support_requests to authenticated;
grant insert (subject, message) on public.support_requests to authenticated;
grant update (reply, status, updated_at) on public.support_requests to authenticated;

-- Subtitles of a locked title are readable only by someone who may watch it.
drop policy if exists "Read subtitles of watchable titles" on public.content_subtitles;
create policy "Read subtitles of watchable titles" on public.content_subtitles for select to anon, authenticated
  using (exists (select 1 from public.movies m where m.id = content_id and m.published
                 and private.can_access_movie(m.id, m.series_id, m.is_locked)));
drop policy if exists "Admins manage subtitles" on public.content_subtitles;
create policy "Admins manage subtitles" on public.content_subtitles for all to authenticated
  using ((select private.is_site_admin())) with check ((select private.is_site_admin()));

drop policy if exists "Members read own requests" on public.support_requests;
create policy "Members read own requests" on public.support_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_site_admin()));
drop policy if exists "Members send requests" on public.support_requests;
create policy "Members send requests" on public.support_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open' and reply is null);
drop policy if exists "Admins answer requests" on public.support_requests;
create policy "Admins answer requests" on public.support_requests for update to authenticated
  using ((select private.is_site_admin())) with check ((select private.is_site_admin()));

create or replace function private.prepare_support_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.email := auth.jwt() ->> 'email';
  if (select count(*) from public.support_requests r where r.user_id = new.user_id and r.status = 'open') >= 5 then
    raise exception 'You already have 5 open requests. Please wait for a reply.';
  end if;
  return new;
end $$;
revoke all on function private.prepare_support_request() from public, anon, authenticated;
drop trigger if exists prepare_support_request on public.support_requests;
create trigger prepare_support_request before insert on public.support_requests
  for each row execute function private.prepare_support_request();

-- include both tables in the administrator activity log
do $$
declare t text;
begin
  if to_regprocedure('private.log_admin_activity()') is null then return; end if;
  foreach t in array array['content_subtitles','support_requests'] loop
    execute format('drop trigger if exists log_admin_activity on public.%I', t);
    execute format('create trigger log_admin_activity after insert or update or delete on public.%I for each row execute function private.log_admin_activity()', t);
  end loop;
end $$;
