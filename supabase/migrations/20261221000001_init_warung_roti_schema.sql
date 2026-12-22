-- Private schema for internal security helpers (not exposed via Data API)
create schema if not exists private;

-- Reusable updated_at trigger function with immutable search_path
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Categories
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_not_empty check (char_length(trim(name)) > 0),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

-- 2. Products
create table if not exists public.products (
  id bigint generated always as identity primary key,
  category_id bigint references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price integer not null default 0,
  image_url text not null default '',
  image_path text,
  badge text,
  is_available boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_name_not_empty check (char_length(trim(name)) > 0),
  constraint products_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint products_price_non_negative check (price >= 0)
);

-- 3. Store settings (singleton row id = 1)
create table if not exists public.store_settings (
  id integer primary key default 1,
  store_name text not null default 'Warung Roti',
  tagline text not null default 'Roti rumahan hangat, lembut, dan baru dipanggang setiap hari.',
  whatsapp_number text not null default '6281234567890',
  whatsapp_greeting text not null default 'Halo Warung Roti, saya mau pesan:',
  address text not null default 'Jl. Contoh Bakery No. 12 (Edit di Panel Admin)',
  opening_hours text not null default 'Setiap hari, 07.00 - 20.00 WIB',
  announcement text not null default '',
  logo_url text not null default '/images/logo-warung-roti.jpg',
  logo_path text,
  is_store_open boolean not null default true,
  show_prices boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint store_settings_singleton check (id = 1),
  constraint store_settings_name_not_empty check (char_length(trim(store_name)) > 0),
  constraint store_settings_whatsapp_digits check (whatsapp_number ~ '^[0-9]{8,16}$')
);

-- 4. Admin allowlist (managed via SQL Editor / Supabase Dashboard)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- Indexes for foreign keys and public catalog sorting
create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_public_catalog_idx on public.products (sort_order, id) where is_active = true;
create index if not exists categories_sort_order_idx on public.categories (sort_order, id);

-- Updated_at triggers
drop trigger if exists set_categories_updated_at on public.categories;
create trigger set_categories_updated_at
  before update on public.categories
  for each row execute function private.set_updated_at();

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at
  before update on public.products
  for each row execute function private.set_updated_at();

drop trigger if exists set_store_settings_updated_at on public.store_settings;
create trigger set_store_settings_updated_at
  before update on public.store_settings
  for each row execute function private.set_updated_at();

-- Admin membership helper in private (non-exposed) schema
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

-- Least-privilege schema, function, table, and sequence grants
revoke all on schema private from public, anon;
revoke all on function private.is_admin() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

revoke all on public.categories, public.products, public.store_settings, public.admin_users from public, anon, authenticated;

grant select on public.categories, public.products, public.store_settings to anon;
grant select, insert, update, delete on public.categories, public.products to authenticated;
grant select, update on public.store_settings to authenticated;
grant select on public.admin_users to authenticated;
grant usage, select on sequence public.categories_id_seq, public.products_id_seq to authenticated;

-- Enable Row Level Security on all public tables
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.store_settings enable row level security;
alter table public.admin_users enable row level security;

-- RLS policies: categories
create policy "categories_select_public"
  on public.categories for select
  to anon, authenticated
  using (true);

create policy "categories_insert_admin"
  on public.categories for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "categories_update_admin"
  on public.categories for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "categories_delete_admin"
  on public.categories for delete
  to authenticated
  using ((select private.is_admin()));

-- RLS policies: products
create policy "products_select_anon"
  on public.products for select
  to anon
  using (is_active = true);

create policy "products_select_authenticated"
  on public.products for select
  to authenticated
  using (is_active = true or (select private.is_admin()));

create policy "products_insert_admin"
  on public.products for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "products_update_admin"
  on public.products for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "products_delete_admin"
  on public.products for delete
  to authenticated
  using ((select private.is_admin()));

-- RLS policies: store_settings
create policy "store_settings_select_public"
  on public.store_settings for select
  to anon, authenticated
  using (true);

create policy "store_settings_update_admin"
  on public.store_settings for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- RLS policies: admin_users
create policy "admin_users_select_self"
  on public.admin_users for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Storage bucket for admin-uploaded product & brand images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS policies
create policy "product_images_admin_select"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()));

create policy "product_images_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-images' and (select private.is_admin()));

create policy "product_images_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()))
  with check (bucket_id = 'product-images' and (select private.is_admin()));

create policy "product_images_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-images' and (select private.is_admin()));
