-- AGASOBANUYE257 compatibility and production indexes
-- Additive/idempotent migration. Apply after the existing site database migrations.
-- Aligns the schema with fields already read/written by the current website.

alter table public.movies
  add column if not exists release_date date,
  add column if not exists production_country text,
  add column if not exists translator text,
  add column if not exists quality text,
  add column if not exists thumbnail_url text,
  add column if not exists tmdb_metadata jsonb not null default '{}'::jsonb,
  add column if not exists watch_url text,
  add column if not exists download_url text;

create index if not exists movies_public_catalogue_idx
  on public.movies (published, content_type, created_at desc, id);
create index if not exists movies_public_featured_idx
  on public.movies (featured desc, created_at desc)
  where published = true;
create index if not exists movies_series_recent_episode_idx
  on public.movies (series_id, created_at desc)
  where published = true and content_type = 'episode';

-- Additional movie parts used by the watch page.
create table if not exists public.movie_parts (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  part_label text not null,
  video_path text,
  watch_url text,
  download_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint movie_parts_source_check check (
    nullif(trim(coalesce(video_path,'')), '') is not null
    or nullif(trim(coalesce(watch_url,'')), '') is not null
    or nullif(trim(coalesce(download_url,'')), '') is not null
  )
);
create index if not exists movie_parts_movie_order_idx
  on public.movie_parts (movie_id, sort_order, created_at);

alter table public.movie_parts enable row level security;
drop policy if exists "Published movie parts are public" on public.movie_parts;
create policy "Published movie parts are public"
  on public.movie_parts for select to anon, authenticated
  using (exists (
    select 1 from public.movies m
    where m.id = movie_id and (m.published = true or public.is_site_admin())
  ));
drop policy if exists "Admins manage movie parts" on public.movie_parts;
create policy "Admins manage movie parts"
  on public.movie_parts for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- Multiple download mirrors per movie.
create table if not exists public.movie_download_links (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  label text not null default 'Download',
  url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint movie_download_links_url_check check (url ~* '^https?://')
);
create index if not exists movie_download_links_movie_order_idx
  on public.movie_download_links (movie_id, sort_order, created_at);

alter table public.movie_download_links enable row level security;
drop policy if exists "Published movie downloads are public" on public.movie_download_links;
create policy "Published movie downloads are public"
  on public.movie_download_links for select to anon, authenticated
  using (exists (
    select 1 from public.movies m
    where m.id = movie_id and (m.published = true or public.is_site_admin())
  ));
drop policy if exists "Admins manage movie downloads" on public.movie_download_links;
create policy "Admins manage movie downloads"
  on public.movie_download_links for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- Newsletter signups: public insert only, admin-only read.
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now(),
  constraint newsletter_email_normalized check (email = lower(trim(email))),
  constraint newsletter_email_valid check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}$')
);
create unique index if not exists newsletter_subscribers_email_idx
  on public.newsletter_subscribers (email);
alter table public.newsletter_subscribers enable row level security;
drop policy if exists "Anyone can subscribe to newsletter" on public.newsletter_subscribers;
create policy "Anyone can subscribe to newsletter"
  on public.newsletter_subscribers for insert to anon, authenticated
  with check (true);
drop policy if exists "Admins view newsletter subscribers" on public.newsletter_subscribers;
create policy "Admins view newsletter subscribers"
  on public.newsletter_subscribers for select to authenticated
  using (public.is_site_admin());

-- Explicit API privileges; row-level security remains the access-control boundary.
grant select on public.movie_parts to anon, authenticated;
grant insert, update, delete on public.movie_parts to authenticated;
grant select on public.movie_download_links to anon, authenticated;
grant insert, update, delete on public.movie_download_links to authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
grant select on public.newsletter_subscribers to authenticated;
