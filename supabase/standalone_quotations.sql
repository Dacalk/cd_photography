-- Standalone Quotations table (separate from booking-linked quotations)
-- Run this in the Supabase SQL Editor.

create table if not exists public.standalone_quotations (
  id uuid primary key default gen_random_uuid(),
  quotation_number text not null,
  quote_date text not null,
  session_date text,
  valid_until text,
  client_name text not null,
  client_location text,
  client_phone text,
  client_email text,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  advance_amount numeric not null default 0,
  balance_due numeric not null default 0,
  total_package integer not null default 1,
  notes text,
  status text not null default 'Draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
