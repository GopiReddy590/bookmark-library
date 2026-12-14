-- Run after schema.sql. Admin membership is maintained ONLY in the SQL Editor.
begin;
alter table public.admin_users enable row level security;
alter table public.categories enable row level security;
alter table public.folders enable row level security;
alter table public.bookmarks enable row level security;
revoke all on public.admin_users from anon, authenticated;
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.admin_users where user_id=(select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon,authenticated;

-- This helper bypasses RLS solely to inspect ancestor publication, avoiding
-- recursive folder policies. It returns a boolean, never any hidden content.
create function public.folder_is_public(folder uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 with recursive ancestors as (
   select id,parent_id,published,category_id from public.folders where id=folder
   union
   select f.id,f.parent_id,f.published,f.category_id from public.folders f join ancestors a on f.id=a.parent_id
 )
 select exists(select 1 from ancestors) and not exists(
   select 1 from ancestors a join public.categories c on c.id=a.category_id where not a.published or not c.published
 );
$$;
revoke all on function public.folder_is_public(uuid) from public;
grant execute on function public.folder_is_public(uuid) to anon,authenticated;

revoke all on public.categories,public.folders,public.bookmarks from anon,authenticated;
grant select on public.categories,public.folders,public.bookmarks to anon,authenticated;
grant insert,update,delete on public.categories,public.folders,public.bookmarks to authenticated;
create policy categories_read on public.categories for select to anon,authenticated using (published or (select public.is_admin()));
create policy folders_read on public.folders for select to anon,authenticated using (public.folder_is_public(id) or (select public.is_admin()));
create policy bookmarks_read on public.bookmarks for select to anon,authenticated using (
 (select public.is_admin()) or (
  published and exists(select 1 from public.categories where id=category_id and published)
  and (folder_id is null or public.folder_is_public(folder_id))
 )
);
create policy categories_admin on public.categories for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy folders_admin on public.folders for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy bookmarks_admin on public.bookmarks for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Atomic reordering, with an explicit admin check. Invoker rights preserve RLS.
create function public.swap_positions(target_table text,first_id uuid,second_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare first_pos integer; second_pos integer; first_cat uuid; second_cat uuid; first_parent uuid; second_parent uuid;
begin
 if not public.is_admin() then raise exception 'Admin access required'; end if;
 perform pg_advisory_xact_lock(701843291);
 if target_table='categories' then
  select position into strict first_pos from public.categories where id=first_id for update;
  select position into strict second_pos from public.categories where id=second_id for update;
  update public.categories set position=case when id=first_id then second_pos else first_pos end where id in(first_id,second_id);
 elsif target_table='folders' then
  select position,category_id,parent_id into strict first_pos,first_cat,first_parent from public.folders where id=first_id for update;
  select position,category_id,parent_id into strict second_pos,second_cat,second_parent from public.folders where id=second_id for update;
  if first_cat<>second_cat or first_parent is distinct from second_parent then raise exception 'Only sibling folders can be reordered'; end if;
  update public.folders set position=case when id=first_id then second_pos else first_pos end where id in(first_id,second_id);
 else raise exception 'Invalid reorder target';
 end if;
end $$;
revoke all on function public.swap_positions(text,uuid,uuid) from public;
grant execute on function public.swap_positions(text,uuid,uuid) to authenticated;
commit;
