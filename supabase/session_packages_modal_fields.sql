-- Add editable card & pop-up modal fields to public.session_packages
alter table public.session_packages
  add column if not exists subtitle text,
  add column if not exists description text,
  add column if not exists index_badge text,
  add column if not exists corner_badge text,
  add column if not exists modal_section_label text default '01. PACKAGE FORMAT',
  add column if not exists modal_delivery_tag text default 'Full Coverage • Digital Delivery',
  add column if not exists modal_helper_text text default 'Dial in your format & location right here—we''ll tailor the quote to match.',
  add column if not exists scope_options jsonb default '[]'::jsonb,
  add column if not exists location_label text default '02. SHOOT LOCATION',
  add column if not exists location_region_tag text default 'Anywhere in Sri Lanka • +05:30',
  add column if not exists location_placeholder text default 'Type any venue, campus, or city in Sri Lanka...',
  add column if not exists quick_pick_locations jsonb default '["BMICH","NSBM","Galle Face","Kandy","Ella"]'::jsonb,
  add column if not exists quotation_label text default 'Custom Quote',
  add column if not exists quotation_subtext text default 'Continue to pre-fill your booking request',
  add column if not exists cta_label text default 'Request a Shoot';

grant select, insert, update, delete on table public.session_packages to service_role;
grant select on table public.session_packages to anon, authenticated;
