-- Add studio contact & social fields to public.studio_settings
-- Run this in the Supabase SQL Editor.

alter table public.studio_settings
  add column if not exists studio_phone text,
  add column if not exists studio_email text,
  add column if not exists instagram_url text,
  add column if not exists facebook_url text;
