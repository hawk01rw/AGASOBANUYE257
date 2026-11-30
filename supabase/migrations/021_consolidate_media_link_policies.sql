-- Keep public reads for published titles while avoiding overlapping permissive SELECT policies.
-- Administrator write access remains restricted to the private site-admin helper.
drop policy if exists "Admins manage movie download links" on public.movie_download_links;
drop policy if exists "Public can read download links for published movies" on public.movie_download_links;
create policy "Published movies and admins read download links"
on public.movie_download_links for select to anon, authenticated
using (
  exists (
    select 1 from public.movies m
    where m.id = movie_download_links.movie_id and m.published = true
  )
  or (select private.is_site_admin())
);
create policy "Admins insert movie download links"
on public.movie_download_links for insert to authenticated
with check ((select private.is_site_admin()));
create policy "Admins update movie download links"
on public.movie_download_links for update to authenticated
using ((select private.is_site_admin()))
with check ((select private.is_site_admin()));
create policy "Admins delete movie download links"
on public.movie_download_links for delete to authenticated
using ((select private.is_site_admin()));

drop policy if exists "Admins manage movie parts" on public.movie_parts;
drop policy if exists "Published movie parts are public" on public.movie_parts;
create policy "Published movies and admins read movie parts"
on public.movie_parts for select to anon, authenticated
using (
  exists (
    select 1 from public.movies m
    where m.id = movie_parts.movie_id and m.published = true
  )
  or (select private.is_site_admin())
);
create policy "Admins insert movie parts"
on public.movie_parts for insert to authenticated
with check ((select private.is_site_admin()));
create policy "Admins update movie parts"
on public.movie_parts for update to authenticated
using ((select private.is_site_admin()))
with check ((select private.is_site_admin()));
create policy "Admins delete movie parts"
on public.movie_parts for delete to authenticated
using ((select private.is_site_admin()));
