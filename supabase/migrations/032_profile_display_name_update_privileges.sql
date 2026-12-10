-- Allow signed-in users to edit only their own display name.
-- RLS continues to restrict rows to the authenticated user's own profile.
-- Deliberately do not grant UPDATE on is_admin or other authorization columns.
grant update (display_name, updated_at)
on table public.profiles
to authenticated;
