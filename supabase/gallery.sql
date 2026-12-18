-- Milestone: Dynamic Gallery & Portfolio Categories + Photos
-- Run this migration in the Supabase SQL Editor.

create table if not exists public.gallery_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  headline text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.gallery_categories (name, slug, headline, description, sort_order, is_active)
values
  (
    'Graduation',
    'graduation',
    'Convocation Portraits',
    'Golden-hour campus sessions and family keepsakes.',
    1,
    true
  ),
  (
    'Birthdays',
    'birthdays',
    'Milestone Celebrations',
    'Candid coverage capturing every laugh and toast.',
    2,
    true
  ),
  (
    'Events & Functions',
    'events-functions',
    'Corporate & Cultural',
    'Multi-hour event storytelling with crisp lighting.',
    3,
    true
  ),
  (
    'Portraits',
    'portraits',
    'Editorial & Studio',
    'Refined lighting for individual and couple shoots.',
    4,
    true
  )
on conflict (slug) do nothing;

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.gallery_categories(id) on delete cascade,
  title text,
  caption text,
  image_url text not null,
  storage_path text,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_photos_category_id
  on public.gallery_photos (category_id);

alter table public.gallery_categories enable row level security;
alter table public.gallery_photos enable row level security;

drop policy if exists "Public read gallery categories" on public.gallery_categories;
create policy "Public read gallery categories"
  on public.gallery_categories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read gallery photos" on public.gallery_photos;
create policy "Public read gallery photos"
  on public.gallery_photos
  for select
  to anon, authenticated
  using (true);

-- Public Storage bucket for gallery photos
insert into storage.buckets (id, name, public)
values ('gallery', 'gallery', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read gallery bucket objects" on storage.objects;
create policy "Public read gallery bucket objects"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'gallery');
