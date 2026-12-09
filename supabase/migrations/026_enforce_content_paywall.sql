-- Enforce paid-content visibility and playback access at the database layer.
create or replace view public.public_catalogue
with (security_barrier = true)
as
select id,title,slug,synopsis,genre,release_year,release_date,production_country,translator,quality,
       poster_url,backdrop_url,thumbnail_url,tmdb_id,tmdb_vote_average,tmdb_vote_count,tmdb_metadata,
       duration_minutes,language,featured,content_type,series_id,season_number,episode_number,episode_title,
       is_locked,price_amount,price_currency,created_at
from public.movies where published=true;
grant select on public.public_catalogue to anon,authenticated;

create or replace function private.can_access_movie(p_movie_id uuid,p_series_id uuid,p_is_locked boolean)
returns boolean language sql stable security definer set search_path=''
as $$
 select private.is_site_admin()
   or (not coalesce(p_is_locked,false) and (p_series_id is null or not exists(select 1 from public.movies parent where parent.id=p_series_id and parent.is_locked=true)))
   or exists(select 1 from public.content_purchase_requests req where req.user_id=(select auth.uid()) and req.status='approved' and req.content_id in(p_movie_id,p_series_id));
$$;
revoke all on function private.can_access_movie(uuid,uuid,boolean) from public;
grant execute on function private.can_access_movie(uuid,uuid,boolean) to anon,authenticated;

drop policy if exists "Published movies are public" on public.movies;
drop policy if exists "Public can read free or purchased content" on public.movies;
create policy "Public can read free or purchased content" on public.movies for select to anon,authenticated
using(published=true and private.can_access_movie(id,series_id,is_locked));

drop policy if exists "Published movies and admins read movie parts" on public.movie_parts;
drop policy if exists "Free or purchased movie parts" on public.movie_parts;
create policy "Free or purchased movie parts" on public.movie_parts for select to anon,authenticated
using(exists(select 1 from public.movies m where m.id=movie_parts.movie_id and m.published=true and private.can_access_movie(m.id,m.series_id,m.is_locked)));

drop policy if exists "Published movies and admins read download links" on public.movie_download_links;
drop policy if exists "Free or purchased movie download links" on public.movie_download_links;
create policy "Free or purchased movie download links" on public.movie_download_links for select to anon,authenticated
using(exists(select 1 from public.movies m where m.id=movie_download_links.movie_id and m.published=true and private.can_access_movie(m.id,m.series_id,m.is_locked)));

create or replace function public.get_content_playback(target_content_id uuid)
returns jsonb language sql stable security invoker set search_path=public
as $$
 select jsonb_build_object(
   'watch_url',m.watch_url,'download_url',m.download_url,'video_path',m.video_path,
   'movie_parts',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'movie_id',p.movie_id,'part_label',p.part_label,'video_path',p.video_path,'watch_url',p.watch_url,'download_url',p.download_url,'sort_order',p.sort_order) order by p.sort_order) from public.movie_parts p where p.movie_id=m.id),'[]'::jsonb),
   'download_links',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'movie_id',d.movie_id,'label',d.label,'url',d.url,'sort_order',d.sort_order) order by d.sort_order) from public.movie_download_links d where d.movie_id=m.id),'[]'::jsonb)
 )
 from public.movies m where m.id=target_content_id and m.published=true and private.can_access_movie(m.id,m.series_id,m.is_locked);
$$;
revoke all on function public.get_content_playback(uuid) from public;
grant execute on function public.get_content_playback(uuid) to anon,authenticated;
