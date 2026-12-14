-- Run once in a fresh Supabase project's SQL Editor, then run policies.sql.
begin;
create table public.admin_users (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.categories (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(trim(name)) between 1 and 150),
 icon text not null default 'folder' check (icon in ('code','sparkles','palette','book','coffee','folder','globe','heart')),
 color text not null default 'purple' check (color in ('purple','peach','pink','green','blue')),
 position integer not null default 0,
 published boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.folders (
 id uuid primary key default gen_random_uuid(),
 category_id uuid not null references public.categories(id) on delete cascade,
 parent_id uuid references public.folders(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 150),
 position integer not null default 0,
 published boolean not null default true,
 created_at timestamptz not null default now(),
 unique(id, category_id),
 check (parent_id is distinct from id)
);
create table public.bookmarks (
 id uuid primary key default gen_random_uuid(),
 category_id uuid not null references public.categories(id) on delete cascade,
 folder_id uuid references public.folders(id) on delete set null,
 title text not null check (length(trim(title)) between 1 and 150),
 description text not null default '' check (length(description)<=500),
 url text not null check (url ~* '^https?://[^\s/]+'),
 favorite boolean not null default false,
 published boolean not null default true,
 created_at timestamptz not null default now()
);
create index folders_category_parent_position on public.folders(category_id,parent_id,position);
create index bookmarks_category on public.bookmarks(category_id);
create index bookmarks_folder on public.bookmarks(folder_id);
create index bookmarks_recent on public.bookmarks(created_at desc);
create index bookmarks_favorites on public.bookmarks(created_at desc) where favorite and published;
create index categories_position on public.categories(position);

-- Fail closed even before the policies script has been applied.
alter table public.admin_users enable row level security;
alter table public.categories enable row level security;
alter table public.folders enable row level security;
alter table public.bookmarks enable row level security;
revoke all on public.admin_users from anon,authenticated;

-- A transaction-scoped lock serializes concurrent tree edits, preventing cycles
-- formed by two updates racing each other. Folder categories remain immutable;
-- bookmarks can move freely and folders can move within their category.
create function public.validate_folder_tree() returns trigger
language plpgsql set search_path = '' as $$
declare parent_category uuid;
begin
 perform pg_advisory_xact_lock(701843291);
 if TG_OP = 'UPDATE' and new.category_id <> old.category_id then
   raise exception 'Folders cannot change category. Create a folder in the destination and move bookmarks instead.';
 end if;
 if new.parent_id is not null then
   select category_id into parent_category from public.folders where id=new.parent_id;
   if parent_category is distinct from new.category_id then raise exception 'Parent folder must belong to the same category'; end if;
   if exists (
     with recursive ancestors as (
       select id,parent_id from public.folders where id=new.parent_id
       union
       select f.id,f.parent_id from public.folders f join ancestors a on f.id=a.parent_id
     ) select 1 from ancestors where id=new.id
   ) then raise exception 'Folders cannot contain themselves or their ancestors'; end if;
 end if;
 return new;
end $$;
create trigger validate_folder before insert or update on public.folders for each row execute function public.validate_folder_tree();

create function public.validate_bookmark_folder() returns trigger
language plpgsql set search_path = '' as $$
begin
 if new.folder_id is not null and not exists(select 1 from public.folders where id=new.folder_id and category_id=new.category_id) then
   raise exception 'Bookmark folder must belong to its category';
 end if;
 return new;
end $$;
create trigger validate_bookmark before insert or update on public.bookmarks for each row execute function public.validate_bookmark_folder();
revoke all on function public.validate_folder_tree() from public,anon,authenticated;
revoke all on function public.validate_bookmark_folder() from public,anon,authenticated;
commit;
