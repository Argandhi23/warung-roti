-- 1. Admin-only daily production & sales tracking (Produksi, Sisa/Return -> Laku & Omzet)
create table if not exists public.production_sales (
  id bigint generated always as identity primary key,
  sale_date date not null default current_date,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  category_name text not null default '',
  unit_price integer not null default 0,
  unit_cost integer not null default 0,
  produced_qty integer not null default 0,
  returned_qty integer not null default 0,
  sold_qty integer generated always as (produced_qty - returned_qty) stored,
  revenue integer generated always as ((produced_qty - returned_qty) * unit_price) stored,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint production_sales_name_not_empty check (char_length(trim(product_name)) > 0),
  constraint production_sales_price_non_negative check (unit_price >= 0),
  constraint production_sales_cost_non_negative check (unit_cost >= 0),
  constraint production_sales_produced_non_negative check (produced_qty >= 0),
  constraint production_sales_returned_non_negative check (returned_qty >= 0),
  constraint production_sales_returned_lte_produced check (returned_qty <= produced_qty)
);

-- 2. Admin-only expense tracking (Belanja bahan baku & operasional)
create table if not exists public.expenses (
  id bigint generated always as identity primary key,
  expense_date date not null default current_date,
  item_name text not null,
  amount integer not null default 0,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_item_name_not_empty check (char_length(trim(item_name)) > 0),
  constraint expenses_amount_non_negative check (amount >= 0)
);

-- Indexes for date filtering & foreign key lookups
create index if not exists production_sales_date_idx on public.production_sales (sale_date desc, id desc);
create index if not exists production_sales_product_id_idx on public.production_sales (product_id);
create index if not exists production_sales_created_by_idx on public.production_sales (created_by);

create index if not exists expenses_date_idx on public.expenses (expense_date desc, id desc);
create index if not exists expenses_created_by_idx on public.expenses (created_by);

-- Updated_at triggers
drop trigger if exists set_production_sales_updated_at on public.production_sales;
create trigger set_production_sales_updated_at
  before update on public.production_sales
  for each row execute function private.set_updated_at();

drop trigger if exists set_expenses_updated_at on public.expenses;
create trigger set_expenses_updated_at
  before update on public.expenses
  for each row execute function private.set_updated_at();

-- Least-privilege grants (admin-only via authenticated + RLS; zero anon access)
revoke all on public.production_sales, public.expenses from public, anon, authenticated;
grant select, insert, update, delete on public.production_sales, public.expenses to authenticated;
grant usage, select on sequence public.production_sales_id_seq, public.expenses_id_seq to authenticated;

-- Enable Row Level Security
alter table public.production_sales enable row level security;
alter table public.expenses enable row level security;

-- RLS policies: production_sales
create policy "production_sales_select_admin"
  on public.production_sales for select
  to authenticated
  using ((select private.is_admin()));

create policy "production_sales_insert_admin"
  on public.production_sales for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "production_sales_update_admin"
  on public.production_sales for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "production_sales_delete_admin"
  on public.production_sales for delete
  to authenticated
  using ((select private.is_admin()));

-- RLS policies: expenses
create policy "expenses_select_admin"
  on public.expenses for select
  to authenticated
  using ((select private.is_admin()));

create policy "expenses_insert_admin"
  on public.expenses for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "expenses_update_admin"
  on public.expenses for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "expenses_delete_admin"
  on public.expenses for delete
  to authenticated
  using ((select private.is_admin()));
