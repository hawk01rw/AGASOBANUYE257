-- Speed up movie download-link lookup and ordered rendering.
create index if not exists movie_download_links_movie_id_sort_order_idx
  on public.movie_download_links (movie_id, sort_order);
