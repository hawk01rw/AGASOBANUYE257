-- Enable public catalogue live updates for guests.
-- Row visibility remains controlled by the existing movies table grants and RLS policies.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'movies'
  ) then
    alter publication supabase_realtime add table public.movies;
  end if;
end
$$;
