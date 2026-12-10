-- Grant active VIP members access to locked catalogue titles.
-- Applied to the live project before this migration was committed.
create or replace function private.can_access_movie(p_movie_id uuid, p_series_id uuid, p_is_locked boolean)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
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
$function$;
