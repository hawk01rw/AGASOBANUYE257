-- INDUNDIFILMS database baseline, generated from the live project's structure (no customer data).
-- For a NEW, EMPTY Supabase project only: run this file once, then every migration numbered 034 and up.
-- Never run it against the live project.
set check_function_bodies = off;
create schema if not exists private;

-- Extensions
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- Tables
create table if not exists public.comments (
  id uuid default gen_random_uuid() not null,
  movie_id uuid,
  episode_id uuid,
  user_id uuid,
  author_name text default 'Member'::text not null,
  body text not null,
  is_hidden boolean default false not null,
  created_at timestamp with time zone default now() not null
);
create table if not exists public.content_purchase_requests (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  content_id uuid not null,
  content_title text not null,
  price_amount numeric(12,2) not null,
  price_currency text default 'BIF'::text not null,
  payment_method text default 'whatsapp_manual'::text not null,
  payment_reference text,
  proof_url text,
  status text default 'pending'::text not null,
  admin_note text,
  reviewed_by uuid,
  reviewed_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  customer_email text
);
create table if not exists public.episodes (
  id uuid default gen_random_uuid() not null,
  series_id uuid not null,
  season_id uuid not null,
  episode_number integer not null,
  title text not null,
  synopsis text default ''::text,
  thumbnail_url text,
  video_path text,
  duration_minutes integer,
  release_date date,
  published boolean default false not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table if not exists public.movie_download_links (
  id uuid default gen_random_uuid() not null,
  movie_id uuid not null,
  label text not null,
  url text not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null
);
create table if not exists public.movie_parts (
  id uuid default gen_random_uuid() not null,
  movie_id uuid not null,
  part_label text not null,
  video_path text,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null,
  watch_url text,
  download_url text
);
create table if not exists public.movies (
  id uuid default gen_random_uuid() not null,
  title text not null,
  slug text not null,
  synopsis text default ''::text,
  genre text default 'Drama'::text,
  release_year integer,
  poster_url text,
  backdrop_url text,
  tmdb_id bigint,
  tmdb_vote_average numeric(3,1),
  tmdb_vote_count integer,
  video_path text,
  trailer_url text,
  duration_minutes integer,
  language text default 'Kinyarwanda'::text,
  featured boolean default false,
  published boolean default false,
  content_type text default 'movie'::text not null,
  series_id uuid,
  season_number integer,
  episode_number integer,
  episode_title text,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  download_url text,
  imagekit_file_id text,
  backdrop_imagekit_file_id text,
  tmdb_metadata jsonb default '{}'::jsonb not null,
  watch_url text,
  production_country text,
  translator text,
  quality text,
  release_date date,
  thumbnail_url text,
  is_locked boolean default false not null,
  price_amount numeric(12,2) default 0 not null,
  price_currency text default 'BIF'::text not null
);
create table if not exists public.newsletter_subscribers (
  id uuid default gen_random_uuid() not null,
  email text not null,
  is_active boolean default true not null,
  subscribed_at timestamp with time zone default now() not null
);
create table if not exists public.profiles (
  id uuid not null,
  display_name text,
  is_admin boolean default false not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table if not exists public.seasons (
  id uuid default gen_random_uuid() not null,
  series_id uuid not null,
  season_number integer not null,
  season_title text,
  synopsis text default ''::text,
  poster_url text,
  release_year integer,
  created_at timestamp with time zone default now() not null
);
create table if not exists public.site_announcements (
  id uuid default gen_random_uuid() not null,
  title text not null,
  message text not null,
  tone text default 'info'::text not null,
  is_active boolean default true not null,
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table if not exists public.site_categories (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  description text default ''::text not null,
  sort_order integer default 0 not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null
);
create table if not exists public.site_translators (
  id uuid default gen_random_uuid() not null,
  name text not null,
  languages text default ''::text not null,
  bio text default ''::text not null,
  contact_url text,
  sort_order integer default 0 not null,
  is_active boolean default true not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
create table if not exists public.vip_memberships (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  plan text default 'custom'::text not null,
  days_granted integer not null,
  starts_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone not null,
  status text default 'active'::text not null,
  payment_method text default 'whatsapp_manual'::text not null,
  payment_reference text,
  notes text,
  created_by uuid,
  updated_at timestamp with time zone default now() not null,
  created_at timestamp with time zone default now() not null
);
create table if not exists public.watch_history (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  movie_id uuid,
  episode_id uuid,
  progress_seconds integer default 0 not null,
  completed boolean default false not null,
  last_watched_at timestamp with time zone default now() not null
);
create table if not exists public.watchlist (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  movie_id uuid not null,
  created_at timestamp with time zone default now() not null
);

-- Keys and checks
alter table public.comments add constraint comments_body_check CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 2000)));
alter table public.comments add constraint comments_exactly_one_target CHECK (((
CASE
    WHEN (movie_id IS NULL) THEN 0
    ELSE 1
END +
CASE
    WHEN (episode_id IS NULL) THEN 0
    ELSE 1
END) = 1));
alter table public.comments add constraint comments_pkey PRIMARY KEY (id);
alter table public.content_purchase_requests add constraint content_purchase_requests_pkey PRIMARY KEY (id);
alter table public.content_purchase_requests add constraint content_purchase_requests_price_amount_check CHECK ((price_amount >= (0)::numeric));
alter table public.content_purchase_requests add constraint content_purchase_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])));
alter table public.episodes add constraint episodes_episode_number_check CHECK ((episode_number > 0));
alter table public.episodes add constraint episodes_pkey PRIMARY KEY (id);
alter table public.episodes add constraint episodes_season_id_episode_number_key UNIQUE (season_id, episode_number);
alter table public.movie_download_links add constraint movie_download_links_pkey PRIMARY KEY (id);
alter table public.movie_parts add constraint movie_parts_label_not_blank CHECK (((length(btrim(part_label)) >= 1) AND (length(btrim(part_label)) <= 40)));
alter table public.movie_parts add constraint movie_parts_movie_label_unique UNIQUE (movie_id, part_label);
alter table public.movie_parts add constraint movie_parts_movie_order_unique UNIQUE (movie_id, sort_order);
alter table public.movie_parts add constraint movie_parts_pkey PRIMARY KEY (id);
alter table public.movie_parts add constraint movie_parts_video_path_not_blank CHECK ((length(btrim(video_path)) > 0));
alter table public.movies add constraint movies_content_type_check CHECK ((content_type = ANY (ARRAY['movie'::text, 'series'::text, 'episode'::text])));
alter table public.movies add constraint movies_episode_number_check CHECK ((((season_number IS NULL) OR (season_number > 0)) AND ((episode_number IS NULL) OR (episode_number > 0))));
alter table public.movies add constraint movies_pkey PRIMARY KEY (id);
alter table public.movies add constraint movies_price_nonnegative CHECK ((price_amount >= (0)::numeric));
alter table public.movies add constraint movies_slug_key UNIQUE (slug);
alter table public.movies add constraint movies_tmdb_id_key UNIQUE (tmdb_id);
alter table public.newsletter_subscribers add constraint newsletter_subscribers_email_format_check CHECK (((email = lower(btrim(email))) AND (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'::text)));
alter table public.newsletter_subscribers add constraint newsletter_subscribers_email_key UNIQUE (email);
alter table public.newsletter_subscribers add constraint newsletter_subscribers_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.seasons add constraint seasons_pkey PRIMARY KEY (id);
alter table public.seasons add constraint seasons_season_number_check CHECK ((season_number > 0));
alter table public.seasons add constraint seasons_series_id_season_number_key UNIQUE (series_id, season_number);
alter table public.site_announcements add constraint site_announcements_check CHECK (((ends_at IS NULL) OR (starts_at IS NULL) OR (ends_at > starts_at)));
alter table public.site_announcements add constraint site_announcements_message_check CHECK (((char_length(btrim(message)) >= 1) AND (char_length(btrim(message)) <= 1000)));
alter table public.site_announcements add constraint site_announcements_pkey PRIMARY KEY (id);
alter table public.site_announcements add constraint site_announcements_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 120)));
alter table public.site_announcements add constraint site_announcements_tone_check CHECK ((tone = ANY (ARRAY['info'::text, 'success'::text, 'warning'::text])));
alter table public.site_categories add constraint site_categories_name_key UNIQUE (name);
alter table public.site_categories add constraint site_categories_pkey PRIMARY KEY (id);
alter table public.site_categories add constraint site_categories_slug_key UNIQUE (slug);
alter table public.site_translators add constraint site_translators_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 100)));
alter table public.site_translators add constraint site_translators_pkey PRIMARY KEY (id);
alter table public.vip_memberships add constraint vip_memberships_days_granted_check CHECK (((days_granted > 0) AND (days_granted <= 3650)));
alter table public.vip_memberships add constraint vip_memberships_payment_method_check CHECK ((payment_method = ANY (ARRAY['whatsapp_manual'::text, 'mobile_money'::text, 'cash'::text, 'comp'::text])));
alter table public.vip_memberships add constraint vip_memberships_pkey PRIMARY KEY (id);
alter table public.vip_memberships add constraint vip_memberships_plan_check CHECK ((plan = ANY (ARRAY['weekly'::text, 'monthly'::text, 'custom'::text])));
alter table public.vip_memberships add constraint vip_memberships_status_check CHECK ((status = ANY (ARRAY['active'::text, 'expired'::text, 'revoked'::text])));
alter table public.vip_memberships add constraint vip_memberships_user_id_key UNIQUE (user_id);
alter table public.watch_history add constraint watch_history_content_check CHECK ((((movie_id IS NOT NULL) AND (episode_id IS NULL)) OR ((movie_id IS NULL) AND (episode_id IS NOT NULL))));
alter table public.watch_history add constraint watch_history_pkey PRIMARY KEY (id);
alter table public.watchlist add constraint watchlist_pkey PRIMARY KEY (id);
alter table public.watchlist add constraint watchlist_user_id_movie_id_key UNIQUE (user_id, movie_id);

-- Foreign keys
alter table public.comments add constraint comments_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE;
alter table public.comments add constraint comments_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.comments add constraint comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.content_purchase_requests add constraint content_purchase_requests_content_id_fkey FOREIGN KEY (content_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.content_purchase_requests add constraint content_purchase_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.content_purchase_requests add constraint content_purchase_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.episodes add constraint episodes_season_id_fkey FOREIGN KEY (season_id) REFERENCES seasons(id) ON DELETE CASCADE;
alter table public.episodes add constraint episodes_series_id_fkey FOREIGN KEY (series_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.movie_download_links add constraint movie_download_links_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.movie_parts add constraint movie_parts_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.movies add constraint movies_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.movies add constraint movies_series_id_fkey FOREIGN KEY (series_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.seasons add constraint seasons_series_id_fkey FOREIGN KEY (series_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.site_announcements add constraint site_announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.site_translators add constraint site_translators_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.vip_memberships add constraint vip_memberships_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.vip_memberships add constraint vip_memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.watch_history add constraint watch_history_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE;
alter table public.watch_history add constraint watch_history_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.watch_history add constraint watch_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.watchlist add constraint watchlist_movie_id_fkey FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE;
alter table public.watchlist add constraint watchlist_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

-- Indexes
CREATE INDEX comments_episode_created_idx ON public.comments USING btree (episode_id, created_at DESC) WHERE (episode_id IS NOT NULL);
CREATE INDEX comments_movie_created_idx ON public.comments USING btree (movie_id, created_at DESC) WHERE (movie_id IS NOT NULL);
CREATE INDEX comments_user_idx ON public.comments USING btree (user_id);
CREATE UNIQUE INDEX content_purchase_one_pending_per_user ON public.content_purchase_requests USING btree (user_id, content_id) WHERE (status = 'pending'::text);
CREATE INDEX content_purchase_requests_content_idx ON public.content_purchase_requests USING btree (content_id, status);
CREATE INDEX content_purchase_requests_reviewed_by_idx ON public.content_purchase_requests USING btree (reviewed_by);
CREATE INDEX content_purchase_requests_user_idx ON public.content_purchase_requests USING btree (user_id, created_at DESC);
CREATE INDEX episodes_series_idx ON public.episodes USING btree (series_id);
CREATE INDEX movie_download_links_movie_id_sort_order_idx ON public.movie_download_links USING btree (movie_id, sort_order);
CREATE INDEX movie_parts_movie_order_idx ON public.movie_parts USING btree (movie_id, sort_order);
CREATE INDEX movies_content_type_idx ON public.movies USING btree (content_type);
CREATE INDEX movies_created_by_idx ON public.movies USING btree (created_by);
CREATE INDEX movies_published_catalog_idx ON public.movies USING btree (featured DESC, created_at DESC) WHERE ((published = true) AND (content_type <> 'episode'::text));
CREATE INDEX movies_season_episode_idx ON public.movies USING btree (series_id, season_number, episode_number);
CREATE INDEX movies_series_id_idx ON public.movies USING btree (series_id);
CREATE UNIQUE INDEX movies_title_normalized_unique_idx ON public.movies USING btree (lower(regexp_replace(btrim(title), '\s+'::text, ' '::text, 'g'::text))) WHERE ((title IS NOT NULL) AND (btrim(title) <> ''::text));
CREATE UNIQUE INDEX movies_unique_episode_idx ON public.movies USING btree (series_id, season_number, episode_number) WHERE (content_type = 'episode'::text);
CREATE INDEX movies_video_path_published_idx ON public.movies USING btree (video_path) WHERE ((published = true) AND (video_path IS NOT NULL));
CREATE INDEX site_announcements_active_window_idx ON public.site_announcements USING btree (is_active, starts_at, ends_at);
CREATE INDEX site_announcements_created_by_idx ON public.site_announcements USING btree (created_by);
CREATE INDEX site_translators_active_sort_idx ON public.site_translators USING btree (is_active, sort_order, name);
CREATE INDEX site_translators_created_by_idx ON public.site_translators USING btree (created_by);
CREATE INDEX vip_memberships_created_by_idx ON public.vip_memberships USING btree (created_by);
CREATE INDEX vip_memberships_expiry_idx ON public.vip_memberships USING btree (status, expires_at);
CREATE INDEX watch_history_episode_id_idx ON public.watch_history USING btree (episode_id);
CREATE INDEX watch_history_movie_id_idx ON public.watch_history USING btree (movie_id);
CREATE INDEX watch_history_user_idx ON public.watch_history USING btree (user_id, last_watched_at DESC);
CREATE INDEX watchlist_movie_id_idx ON public.watchlist USING btree (movie_id);

-- Functions
CREATE OR REPLACE FUNCTION private._admin_studio_grant_content_access(target_email text, target_content_id uuid, payment_ref text DEFAULT NULL::text, admin_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION private._admin_studio_grant_vip(target_email text, plan_name text, days_to_add integer, payment_method_name text DEFAULT 'whatsapp_manual'::text, payment_ref text DEFAULT NULL::text, admin_notes text DEFAULT NULL::text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION private._admin_studio_list_admins()
 RETURNS TABLE(email text, is_admin boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if lower(coalesce(auth.jwt()->>'email','')) <> 'mrhawk2007@gmail.com' then
    raise exception 'Only the project owner can manage administrators';
  end if;
  return query
    select u.email::text,p.is_admin
    from auth.users u
    join public.profiles p on p.id=u.id
    where p.is_admin=true
    order by u.email;
end;
$function$
;
CREATE OR REPLACE FUNCTION private._admin_studio_list_vip_members()
 RETURNS TABLE(membership_id uuid, user_id uuid, email text, display_name text, plan text, days_granted integer, starts_at timestamp with time zone, expires_at timestamp with time zone, status text, payment_method text, payment_reference text, notes text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true) then
    raise exception 'Administrator access required';
  end if;
  update public.vip_memberships v set status='expired',updated_at=now()
    where v.status='active' and v.expires_at<=now();
  return query
    select v.id,v.user_id,u.email::text,p.display_name,v.plan,v.days_granted,
      v.starts_at,v.expires_at,v.status,v.payment_method,v.payment_reference,v.notes
    from public.vip_memberships v join auth.users u on u.id=v.user_id
    left join public.profiles p on p.id=v.user_id order by v.expires_at desc;
end;
$function$
;
CREATE OR REPLACE FUNCTION private._admin_studio_manage_admin(target_email text, make_admin boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target_user_id uuid;
begin
  if lower(coalesce(auth.jwt()->>'email','')) <> 'mrhawk2007@gmail.com' then
    raise exception 'Only the project owner can manage administrators';
  end if;
  if lower(trim(target_email))='mrhawk2007@gmail.com' and make_admin=false then
    raise exception 'The project owner cannot be removed';
  end if;
  select u.id into target_user_id
  from auth.users u
  where lower(u.email)=lower(trim(target_email))
  limit 1;
  if target_user_id is null then
    raise exception 'User account not found. Register this user first.';
  end if;
  insert into public.profiles(id,is_admin)
  values(target_user_id,make_admin)
  on conflict(id) do update set is_admin=excluded.is_admin;
  return true;
end;
$function$
;
CREATE OR REPLACE FUNCTION private._admin_studio_revoke_vip(target_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target_user_id uuid;
begin
  if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin=true) then raise exception 'Administrator access required'; end if;
  select u.id into target_user_id from auth.users u where lower(u.email)=lower(trim(target_email)) limit 1;
  if target_user_id is null then raise exception 'User account not found'; end if;
  update public.vip_memberships set status='revoked',updated_at=now() where user_id=target_user_id;
  return found;
end;
$function$
;
CREATE OR REPLACE FUNCTION private.can_access_movie(p_movie_id uuid, p_series_id uuid, p_is_locked boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select private.is_site_admin()
   or (
     not coalesce(p_is_locked,false)
     and (
       p_series_id is null
       or not exists(
         select 1 from public.movies parent
         where parent.id=p_series_id and parent.is_locked=true
       )
     )
   )
   or exists(
     select 1
     from public.vip_memberships vip
     where vip.user_id=(select auth.uid())
       and vip.status='active'
       and vip.starts_at<=now()
       and vip.expires_at>now()
   )
   or exists(
     select 1 from public.content_purchase_requests req
     where req.user_id=(select auth.uid())
       and req.status='approved'
       and req.content_id in (p_movie_id,p_series_id)
   );
$function$
;
CREATE OR REPLACE FUNCTION private.get_public_catalogue()
 RETURNS TABLE(id uuid, title text, slug text, synopsis text, genre text, release_year integer, release_date date, production_country text, translator text, quality text, poster_url text, backdrop_url text, thumbnail_url text, tmdb_id bigint, tmdb_vote_average numeric, tmdb_vote_count integer, tmdb_metadata jsonb, duration_minutes integer, language text, featured boolean, content_type text, series_id uuid, season_number integer, episode_number integer, episode_title text, is_locked boolean, price_amount numeric, price_currency text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select m.id,m.title,m.slug,m.synopsis,m.genre,m.release_year,m.release_date,m.production_country,m.translator,m.quality,
        m.poster_url,m.backdrop_url,m.thumbnail_url,m.tmdb_id,m.tmdb_vote_average,m.tmdb_vote_count,m.tmdb_metadata,
        m.duration_minutes,m.language,m.featured,m.content_type,m.series_id,m.season_number,m.episode_number,
        m.episode_title,m.is_locked,m.price_amount,m.price_currency,m.created_at
 from public.movies m where m.published=true order by m.created_at desc;
$function$
;
CREATE OR REPLACE FUNCTION private.is_site_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND is_admin = true
  );
$function$
;
CREATE OR REPLACE FUNCTION private.prepare_content_purchase_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.admin_studio_grant_content_access(target_email text, target_content_id uuid, payment_ref text DEFAULT NULL::text, admin_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private._admin_studio_grant_content_access(target_email,target_content_id,payment_ref,admin_notes);
$function$
;
CREATE OR REPLACE FUNCTION public.admin_studio_grant_vip(target_email text, plan_name text, days_to_add integer, payment_method_name text DEFAULT 'whatsapp_manual'::text, payment_ref text DEFAULT NULL::text, admin_notes text DEFAULT NULL::text)
 RETURNS timestamp with time zone
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private._admin_studio_grant_vip(target_email,plan_name,days_to_add,payment_method_name,payment_ref,admin_notes); $function$
;
CREATE OR REPLACE FUNCTION public.admin_studio_list_admins()
 RETURNS TABLE(email text, is_admin boolean)
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select * from private._admin_studio_list_admins(); $function$
;
CREATE OR REPLACE FUNCTION public.admin_studio_list_vip_members()
 RETURNS TABLE(membership_id uuid, user_id uuid, email text, display_name text, plan text, days_granted integer, starts_at timestamp with time zone, expires_at timestamp with time zone, status text, payment_method text, payment_reference text, notes text)
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select * from private._admin_studio_list_vip_members(); $function$
;
CREATE OR REPLACE FUNCTION public.admin_studio_manage_admin(target_email text, make_admin boolean)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private._admin_studio_manage_admin(target_email,make_admin); $function$
;
CREATE OR REPLACE FUNCTION public.admin_studio_revoke_vip(target_email text)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private._admin_studio_revoke_vip(target_email); $function$
;
CREATE OR REPLACE FUNCTION public.content_purchase_is_approved(target_content_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.content_purchase_requests r
    where r.content_id = target_content_id
      and r.user_id = (select auth.uid())
      and r.status = 'approved'
  );
$function$
;
CREATE OR REPLACE FUNCTION public.expire_vip_memberships()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare affected integer;
begin
  update public.vip_memberships set status='expired',updated_at=now()
  where status='active' and expires_at<=now();
  get diagnostics affected = row_count;
  return affected;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.get_content_playback(target_content_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
 select jsonb_build_object(
   'watch_url',m.watch_url,'download_url',m.download_url,'video_path',m.video_path,
   'movie_parts',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'movie_id',p.movie_id,'part_label',p.part_label,'video_path',p.video_path,'watch_url',p.watch_url,'download_url',p.download_url,'sort_order',p.sort_order) order by p.sort_order) from public.movie_parts p where p.movie_id=m.id),'[]'::jsonb),
   'download_links',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'movie_id',d.movie_id,'label',d.label,'url',d.url,'sort_order',d.sort_order) order by d.sort_order) from public.movie_download_links d where d.movie_id=m.id),'[]'::jsonb)
 )
 from public.movies m
 where m.id=target_content_id and m.published=true
   and private.can_access_movie(m.id,m.series_id,m.is_locked);
$function$
;
CREATE OR REPLACE FUNCTION public.get_public_catalogue()
 RETURNS TABLE(id uuid, title text, slug text, synopsis text, genre text, release_year integer, release_date date, production_country text, translator text, quality text, poster_url text, backdrop_url text, thumbnail_url text, tmdb_id bigint, tmdb_vote_average numeric, tmdb_vote_count integer, tmdb_metadata jsonb, duration_minutes integer, language text, featured boolean, content_type text, series_id uuid, season_number integer, episode_number integer, episode_title text, is_locked boolean, price_amount numeric, price_currency text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select * from private.get_public_catalogue(); $function$
;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
    insert into public.profiles (id, display_name)
    values (
        new.id,
        coalesce(
            new.raw_user_meta_data ->> 'display_name',
            split_part(new.email, '@', 1)
        )
    );

    return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.is_current_vip_member()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.vip_memberships v where v.user_id=auth.uid() and v.status='active' and v.expires_at>now());
$function$
;
CREATE OR REPLACE FUNCTION public.protect_profile_admin_flag()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND lower(COALESCE(auth.jwt() ->> 'email', '')) <> 'mrhawk2007@gmail.com'
  THEN
    RAISE EXCEPTION 'Only the project owner can change the admin flag';
  END IF;
  RETURN NEW;
END;
$function$
;

-- Triggers
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER prepare_content_purchase_request BEFORE INSERT ON public.content_purchase_requests FOR EACH ROW EXECUTE FUNCTION private.prepare_content_purchase_request();
CREATE TRIGGER protect_profile_admin_flag BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION protect_profile_admin_flag();

-- Row level security
alter table public.comments enable row level security;
alter table public.content_purchase_requests enable row level security;
alter table public.episodes enable row level security;
alter table public.movie_download_links enable row level security;
alter table public.movie_parts enable row level security;
alter table public.movies enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.profiles enable row level security;
alter table public.seasons enable row level security;
alter table public.site_announcements enable row level security;
alter table public.site_categories enable row level security;
alter table public.site_translators enable row level security;
alter table public.vip_memberships enable row level security;
alter table public.watch_history enable row level security;
alter table public.watchlist enable row level security;

-- Policies
create policy "Authors or admins can delete comments" on public.comments as permissive for delete to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Only admins can moderate comments" on public.comments as permissive for update to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)) with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Public can read visible comments" on public.comments as permissive for select to anon, authenticated using (((is_hidden = false) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Signed-in users can post comments as themselves" on public.comments as permissive for insert to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND ((length(btrim(author_name)) >= 1) AND (length(btrim(author_name)) <= 80)) AND ((length(btrim(body)) >= 1) AND (length(btrim(body)) <= 2000)) AND (((movie_id IS NOT NULL) AND (episode_id IS NULL)) OR ((movie_id IS NULL) AND (episode_id IS NOT NULL)))));
create policy "Visitors can post named comments" on public.comments as permissive for insert to anon with check (((user_id IS NULL) AND ((length(btrim(author_name)) >= 1) AND (length(btrim(author_name)) <= 80)) AND ((length(btrim(body)) >= 1) AND (length(btrim(body)) <= 2000)) AND (((movie_id IS NOT NULL) AND (episode_id IS NULL)) OR ((movie_id IS NULL) AND (episode_id IS NOT NULL)))));
create policy "Admins review content purchase requests" on public.content_purchase_requests as permissive for update to authenticated using (( SELECT private.is_site_admin() AS is_site_admin)) with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Users read own content purchase requests" on public.content_purchase_requests as permissive for select to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_site_admin() AS is_site_admin)));
create policy "Users request own content purchases" on public.content_purchase_requests as permissive for insert to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text) AND (reviewed_by IS NULL) AND (reviewed_at IS NULL)));
create policy "Admins delete episodes" on public.episodes as permissive for delete to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins insert episodes" on public.episodes as permissive for insert to authenticated with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins update episodes" on public.episodes as permissive for update to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)) with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Public can view published episodes" on public.episodes as permissive for select to anon, authenticated using ((((published = true) AND (EXISTS ( SELECT 1
   FROM movies m
  WHERE ((m.id = episodes.series_id) AND (m.published = true))))) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Admins delete movie download links" on public.movie_download_links as permissive for delete to authenticated using (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Admins insert movie download links" on public.movie_download_links as permissive for insert to authenticated with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Admins update movie download links" on public.movie_download_links as permissive for update to authenticated using (( SELECT private.is_site_admin() AS is_site_admin)) with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Free or purchased movie download links" on public.movie_download_links as permissive for select to anon, authenticated using ((EXISTS ( SELECT 1
   FROM movies m
  WHERE ((m.id = movie_download_links.movie_id) AND (m.published = true) AND private.can_access_movie(m.id, m.series_id, m.is_locked)))));
create policy "Admins delete movie parts" on public.movie_parts as permissive for delete to authenticated using (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Admins insert movie parts" on public.movie_parts as permissive for insert to authenticated with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Admins update movie parts" on public.movie_parts as permissive for update to authenticated using (( SELECT private.is_site_admin() AS is_site_admin)) with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Free or purchased movie parts" on public.movie_parts as permissive for select to anon, authenticated using ((EXISTS ( SELECT 1
   FROM movies m
  WHERE ((m.id = movie_parts.movie_id) AND (m.published = true) AND private.can_access_movie(m.id, m.series_id, m.is_locked)))));
create policy "Admins read all catalogue rows" on public.movies as permissive for select to authenticated using (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Public can read free or purchased content" on public.movies as permissive for select to anon, authenticated using (((published = true) AND private.can_access_movie(id, series_id, is_locked)));
create policy movies_admin_delete on public.movies as permissive for delete to authenticated using (( SELECT private.is_site_admin() AS is_site_admin));
create policy movies_admin_insert on public.movies as permissive for insert to authenticated with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy movies_admin_update on public.movies as permissive for update to authenticated using (( SELECT private.is_site_admin() AS is_site_admin)) with check (( SELECT private.is_site_admin() AS is_site_admin));
create policy "Admins delete subscribers" on public.newsletter_subscribers as permissive for delete to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins view subscribers" on public.newsletter_subscribers as permissive for select to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Visitors can subscribe" on public.newsletter_subscribers as permissive for insert to anon, authenticated with check (((email = lower(btrim(email))) AND (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'::text)));
create policy "Users can update their own profile" on public.profiles as permissive for update to authenticated using (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin))) with check (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy profiles_select_self_or_admin on public.profiles as permissive for select to authenticated using (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Admins delete seasons" on public.seasons as permissive for delete to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins insert seasons" on public.seasons as permissive for insert to authenticated with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins update seasons" on public.seasons as permissive for update to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)) with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Public can view published seasons" on public.seasons as permissive for select to anon, authenticated using (((EXISTS ( SELECT 1
   FROM movies m
  WHERE ((m.id = seasons.series_id) AND (m.published = true) AND (m.content_type = 'series'::text)))) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Admins delete announcements" on public.site_announcements as permissive for delete to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins insert announcements" on public.site_announcements as permissive for insert to authenticated with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admins update announcements" on public.site_announcements as permissive for update to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)) with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Public active announcements" on public.site_announcements as permissive for select to anon, authenticated using ((((is_active = true) AND ((starts_at IS NULL) OR (starts_at <= now())) AND ((ends_at IS NULL) OR (ends_at > now()))) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Admin delete categories" on public.site_categories as permissive for delete to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admin insert categories" on public.site_categories as permissive for insert to authenticated with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Admin update categories" on public.site_categories as permissive for update to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)) with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "Public active categories" on public.site_categories as permissive for select to anon, authenticated using ((is_active OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Admins manage translators" on public.site_translators as permissive for all to authenticated using (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)) with check (( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin));
create policy "VIP members read own membership" on public.vip_memberships as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Users add own watch history" on public.watch_history as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Users delete own watch history" on public.watch_history as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Users update own watch history" on public.watch_history as permissive for update to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Users view own watch history" on public.watch_history as permissive for select to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT ( SELECT private.is_site_admin() AS is_site_admin) AS is_site_admin)));
create policy "Users add to own watchlist" on public.watchlist as permissive for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Users remove from own watchlist" on public.watchlist as permissive for delete to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Users view own watchlist" on public.watchlist as permissive for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Accessible movie part videos are playable" on storage.objects as permissive for select to anon, authenticated using (((bucket_id = 'movie-videos'::text) AND (EXISTS ( SELECT 1
   FROM movie_parts p
  WHERE (p.video_path = objects.name)))));
create policy "Published videos require content access" on storage.objects as permissive for select to anon, authenticated using (((bucket_id = 'movie-videos'::text) AND (( SELECT private.is_site_admin() AS is_site_admin) OR (EXISTS ( SELECT 1
   FROM movies m
  WHERE ((m.video_path = objects.name) AND (m.published = true) AND private.can_access_movie(m.id, m.series_id, m.is_locked)))) OR (EXISTS ( SELECT 1
   FROM (movie_parts p
     JOIN movies m ON ((m.id = p.movie_id)))
  WHERE ((p.video_path = objects.name) AND (m.published = true) AND private.can_access_movie(m.id, m.series_id, m.is_locked)))) OR (EXISTS ( SELECT 1
   FROM (episodes e
     JOIN movies s ON ((s.id = e.series_id)))
  WHERE ((e.video_path = objects.name) AND (e.published = true) AND (s.published = true) AND private.can_access_movie(e.id, e.series_id, false)))))));
create policy "Site admins delete movie videos" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'movie-videos'::text) AND ( SELECT private.is_site_admin() AS is_site_admin)));
create policy "Site admins update movie videos" on storage.objects as permissive for update to authenticated using (((bucket_id = 'movie-videos'::text) AND ( SELECT private.is_site_admin() AS is_site_admin))) with check (((bucket_id = 'movie-videos'::text) AND ( SELECT private.is_site_admin() AS is_site_admin)));
create policy "Site admins upload movie videos" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'movie-videos'::text) AND ( SELECT private.is_site_admin() AS is_site_admin)));

-- Schema access
grant usage on schema private to authenticated, anon;

-- Table privileges
revoke all on public.comments from anon, authenticated;
revoke all on public.content_purchase_requests from anon, authenticated;
revoke all on public.episodes from anon, authenticated;
revoke all on public.movie_download_links from anon, authenticated;
revoke all on public.movie_parts from anon, authenticated;
revoke all on public.movies from anon, authenticated;
revoke all on public.newsletter_subscribers from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
revoke all on public.seasons from anon, authenticated;
revoke all on public.site_announcements from anon, authenticated;
revoke all on public.site_categories from anon, authenticated;
revoke all on public.site_translators from anon, authenticated;
revoke all on public.vip_memberships from anon, authenticated;
revoke all on public.watch_history from anon, authenticated;
revoke all on public.watchlist from anon, authenticated;
grant insert, maintain, references, select, trigger, truncate on public.comments to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.comments to authenticated;
grant maintain, references, trigger, truncate on public.comments to service_role;
grant maintain, references, trigger, truncate on public.content_purchase_requests to anon;
grant insert, maintain, references, select, trigger, truncate, update on public.content_purchase_requests to authenticated;
grant maintain, references, trigger, truncate on public.content_purchase_requests to service_role;
grant maintain, references, trigger, truncate on public.episodes to anon;
grant maintain, references, trigger, truncate on public.episodes to authenticated;
grant maintain, references, trigger, truncate on public.episodes to service_role;
grant maintain, references, select, trigger, truncate on public.movie_download_links to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.movie_download_links to authenticated;
grant maintain, references, trigger, truncate on public.movie_download_links to service_role;
grant maintain, references, select, trigger, truncate on public.movie_parts to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.movie_parts to authenticated;
grant maintain, references, trigger, truncate on public.movie_parts to service_role;
grant maintain, references, select, trigger, truncate on public.movies to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.movies to authenticated;
grant maintain, references, trigger, truncate on public.movies to service_role;
grant insert, maintain, references, trigger, truncate on public.newsletter_subscribers to anon;
grant delete, insert, maintain, references, select, trigger, truncate on public.newsletter_subscribers to authenticated;
grant maintain, references, trigger, truncate on public.newsletter_subscribers to service_role;
grant maintain, references, trigger, truncate on public.profiles to anon;
grant maintain, references, select, trigger, truncate on public.profiles to authenticated;
grant maintain, references, trigger, truncate on public.profiles to service_role;
grant maintain, references, trigger, truncate on public.seasons to anon;
grant maintain, references, trigger, truncate on public.seasons to authenticated;
grant maintain, references, trigger, truncate on public.seasons to service_role;
grant maintain, references, select, trigger, truncate on public.site_announcements to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.site_announcements to authenticated;
grant maintain, references, trigger, truncate on public.site_announcements to service_role;
grant maintain, references, select, trigger, truncate on public.site_categories to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.site_categories to authenticated;
grant maintain, references, trigger, truncate on public.site_categories to service_role;
grant maintain, references, trigger, truncate on public.site_translators to anon;
grant delete, insert, maintain, references, select, trigger, truncate, update on public.site_translators to authenticated;
grant maintain, references, trigger, truncate on public.site_translators to service_role;
grant maintain, references, trigger, truncate on public.vip_memberships to anon;
grant maintain, references, trigger, truncate on public.vip_memberships to authenticated;
grant maintain, references, trigger, truncate on public.vip_memberships to service_role;
grant maintain, references, trigger, truncate on public.watch_history to anon;
grant maintain, references, trigger, truncate on public.watch_history to authenticated;
grant maintain, references, trigger, truncate on public.watch_history to service_role;
grant maintain, references, trigger, truncate on public.watchlist to anon;
grant delete, insert, maintain, references, select, trigger, truncate on public.watchlist to authenticated;
grant maintain, references, trigger, truncate on public.watchlist to service_role;

-- Column privileges
grant update (display_name, updated_at) on public.profiles to authenticated;

-- Function privileges
revoke all on function private._admin_studio_grant_content_access(target_email text, target_content_id uuid, payment_ref text, admin_notes text) from public, anon, authenticated;
grant execute on function private._admin_studio_grant_content_access(target_email text, target_content_id uuid, payment_ref text, admin_notes text) to authenticated;
revoke all on function private._admin_studio_grant_vip(target_email text, plan_name text, days_to_add integer, payment_method_name text, payment_ref text, admin_notes text) from public, anon, authenticated;
grant execute on function private._admin_studio_grant_vip(target_email text, plan_name text, days_to_add integer, payment_method_name text, payment_ref text, admin_notes text) to authenticated;
revoke all on function private._admin_studio_list_admins() from public, anon, authenticated;
grant execute on function private._admin_studio_list_admins() to authenticated;
revoke all on function private._admin_studio_list_vip_members() from public, anon, authenticated;
grant execute on function private._admin_studio_list_vip_members() to authenticated;
revoke all on function private._admin_studio_manage_admin(target_email text, make_admin boolean) from public, anon, authenticated;
grant execute on function private._admin_studio_manage_admin(target_email text, make_admin boolean) to authenticated;
revoke all on function private._admin_studio_revoke_vip(target_email text) from public, anon, authenticated;
grant execute on function private._admin_studio_revoke_vip(target_email text) to authenticated;
revoke all on function private.can_access_movie(p_movie_id uuid, p_series_id uuid, p_is_locked boolean) from public, anon, authenticated;
grant execute on function private.can_access_movie(p_movie_id uuid, p_series_id uuid, p_is_locked boolean) to anon, authenticated;
revoke all on function private.get_public_catalogue() from public, anon, authenticated;
grant execute on function private.get_public_catalogue() to anon, authenticated;
revoke all on function private.is_site_admin() from public, anon, authenticated;
grant execute on function private.is_site_admin() to anon, authenticated;
revoke all on function private.prepare_content_purchase_request() from public, anon, authenticated;
revoke all on function public.admin_studio_grant_content_access(target_email text, target_content_id uuid, payment_ref text, admin_notes text) from public, anon, authenticated;
grant execute on function public.admin_studio_grant_content_access(target_email text, target_content_id uuid, payment_ref text, admin_notes text) to authenticated;
revoke all on function public.admin_studio_grant_vip(target_email text, plan_name text, days_to_add integer, payment_method_name text, payment_ref text, admin_notes text) from public, anon, authenticated;
grant execute on function public.admin_studio_grant_vip(target_email text, plan_name text, days_to_add integer, payment_method_name text, payment_ref text, admin_notes text) to authenticated;
revoke all on function public.admin_studio_list_admins() from public, anon, authenticated;
grant execute on function public.admin_studio_list_admins() to authenticated;
revoke all on function public.admin_studio_list_vip_members() from public, anon, authenticated;
grant execute on function public.admin_studio_list_vip_members() to authenticated;
revoke all on function public.admin_studio_manage_admin(target_email text, make_admin boolean) from public, anon, authenticated;
grant execute on function public.admin_studio_manage_admin(target_email text, make_admin boolean) to authenticated;
revoke all on function public.admin_studio_revoke_vip(target_email text) from public, anon, authenticated;
grant execute on function public.admin_studio_revoke_vip(target_email text) to authenticated;
revoke all on function public.content_purchase_is_approved(target_content_id uuid) from public, anon, authenticated;
grant execute on function public.content_purchase_is_approved(target_content_id uuid) to authenticated;
revoke all on function public.expire_vip_memberships() from public, anon, authenticated;
revoke all on function public.get_content_playback(target_content_id uuid) from public, anon, authenticated;
grant execute on function public.get_content_playback(target_content_id uuid) to anon, authenticated;
revoke all on function public.get_public_catalogue() from public, anon, authenticated;
grant execute on function public.get_public_catalogue() to anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_current_vip_member() from public, anon, authenticated;
grant execute on function public.is_current_vip_member() to authenticated;
revoke all on function public.protect_profile_admin_flag() from public, anon, authenticated;

-- Storage buckets
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('movie-videos','movie-videos','f',NULL,NULL) on conflict (id) do nothing;

-- Realtime
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.movies;

-- Scheduled job: expire VIP memberships every five minutes
select cron.schedule('agasobanuye257-vip-expiry-every-5-minutes', '*/5 * * * *', 'select public.expire_vip_memberships();');
