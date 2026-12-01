-- Prevent duplicate content titles even when letter case or spacing differs.
-- The admin form also performs an early duplicate check for a friendlier message.
create unique index if not exists movies_title_normalized_unique_idx
on public.movies (
  lower(regexp_replace(btrim(title), '\\s+', ' ', 'g'))
)
where title is not null and btrim(title) <> '';
