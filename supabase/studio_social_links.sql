-- Add dynamic social_links JSONB array to public.studio_settings
-- Run this in the Supabase SQL Editor.

alter table public.studio_settings
  add column if not exists social_links jsonb default '[]'::jsonb;
