-- Admin-only product finances & inventory (keeps HPP/cost_price & internal stock invisible to anon)
create table if not exists public.product_finances (
  product_id bigint primary key references public.products(id) on delete cascade,
  sku text,
  cost_price integer not null default 0,
  stock_qty integer not null default 0,
  min_stock integer not null default 5,
  unit text not null default 'pcs',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_finances_cost_non_negative check (cost_price >= 0),
  constraint product_finances_stock_non_negative check (stock_qty >= 0),
  constraint product_finances_min_stock_non_negative check (min_stock >= 0),
  constraint product_finances_unit_not_empty check (char_length(trim(unit)) > 0)
);

create unique index if not exists product_finances_sku_unique_idx
  on public.product_finances (upper(sku))
  where sku is not null and char_length(trim(sku)) > 0;

-- Admin-only sales & daily calculation records
create table if not exists public.sales_records (
  id bigint generated always as identity primary key,
  record_code text not null unique,
  sale_date date not null default current_date,
  record_type text not null default 'harian',
  customer_name text not null default '',
  payment_method text not null default 'Tunai',
  discount integer not null default 0,
  other_cost integer not null default 0,
  total_qty integer not null default 0,
  gross_revenue integer not null default 0,
  net_revenue integer not null default 0,
  total_cost integer not null default 0,
  net_profit integer not null default 0,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_records_code_not_empty check (char_length(trim(record_code)) > 0),
  constraint sales_records_type_valid check (record_type in ('harian', 'pesanan', 'snackbox')),
  constraint sales_records_payment_valid check (payment_method in ('Tunai', 'Transfer', 'QRIS')),
  constraint sales_records_discount_non_negative check (discount >= 0),
  constraint sales_records_other_cost_non_negative check (other_cost >= 0),
  constraint sales_records_total_qty_non_negative check (total_qty >= 0),
  constraint sales_records_gross_revenue_non_negative check (gross_revenue >= 0),
  constraint sales_records_net_revenue_non_negative check (net_revenue >= 0),
  constraint sales_records_total_cost_non_negative check (total_cost >= 0)
);

-- Admin-only sales line items
create table if not exists public.sales_record_items (
  id bigint generated always as identity primary key,
  sale_id bigint not null references public.sales_records(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  category_name text not null default '',
  quantity integer not null,
  unit_price integer not null default 0,
  unit_cost integer not null default 0,
  line_revenue integer generated always as (quantity * unit_price) stored,
  line_cost integer generated always as (quantity * unit_cost) stored,
  line_profit integer generated always as (quantity * (unit_price - unit_cost)) stored,
  created_at timestamptz not null default now(),
  constraint sales_record_items_name_not_empty check (char_length(trim(product_name)) > 0),
  constraint sales_record_items_qty_positive check (quantity > 0),
  constraint sales_record_items_price_non_negative check (unit_price >= 0),
  constraint sales_record_items_cost_non_negative check (unit_cost >= 0)
);

-- Indexes for sorting & foreign key lookups
create index if not exists sales_records_sale_date_idx on public.sales_records (sale_date desc, id desc);
create index if not exists sales_records_created_by_idx on public.sales_records (created_by);
create index if not exists sales_record_items_sale_id_idx on public.sales_record_items (sale_id);
create index if not exists sales_record_items_product_id_idx on public.sales_record_items (product_id);

-- Updated_at triggers
drop trigger if exists set_product_finances_updated_at on public.product_finances;
create trigger set_product_finances_updated_at
  before update on public.product_finances
  for each row execute function private.set_updated_at();

drop trigger if exists set_sales_records_updated_at on public.sales_records;
create trigger set_sales_records_updated_at
  before update on public.sales_records
  for each row execute function private.set_updated_at();

-- Least-privilege grants (strictly admin-only via authenticated + RLS; anon has zero access)
revoke all on public.product_finances, public.sales_records, public.sales_record_items from public, anon, authenticated;

grant select, insert, update, delete on public.product_finances, public.sales_records, public.sales_record_items to authenticated;
grant usage, select on sequence public.sales_records_id_seq, public.sales_record_items_id_seq to authenticated;

-- Enable Row Level Security
alter table public.product_finances enable row level security;
alter table public.sales_records enable row level security;
alter table public.sales_record_items enable row level security;

-- RLS policies: product_finances (admin-only)
create policy "product_finances_select_admin"
  on public.product_finances for select
  to authenticated
  using ((select private.is_admin()));

create policy "product_finances_insert_admin"
  on public.product_finances for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "product_finances_update_admin"
  on public.product_finances for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "product_finances_delete_admin"
  on public.product_finances for delete
  to authenticated
  using ((select private.is_admin()));

-- RLS policies: sales_records (admin-only)
create policy "sales_records_select_admin"
  on public.sales_records for select
  to authenticated
  using ((select private.is_admin()));

create policy "sales_records_insert_admin"
  on public.sales_records for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "sales_records_update_admin"
  on public.sales_records for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "sales_records_delete_admin"
  on public.sales_records for delete
  to authenticated
  using ((select private.is_admin()));

-- RLS policies: sales_record_items (admin-only)
create policy "sales_record_items_select_admin"
  on public.sales_record_items for select
  to authenticated
  using ((select private.is_admin()));

create policy "sales_record_items_insert_admin"
  on public.sales_record_items for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "sales_record_items_update_admin"
  on public.sales_record_items for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "sales_record_items_delete_admin"
  on public.sales_record_items for delete
  to authenticated
  using ((select private.is_admin()));

-- Add new category for family/loaf breads
insert into public.categories (name, slug, sort_order)
values ('Roti Sobek & Tawar', 'roti-sobek-tawar', 3)
on conflict (slug) do nothing;

-- Seed 6 new products from uploaded photos (prices & HPP easily editable in Admin Panel)
with cat as (
  select slug, id from public.categories
)
insert into public.products (
  category_id,
  name,
  slug,
  description,
  price,
  image_url,
  badge,
  is_available,
  is_active,
  sort_order
)
values
  (
    (select id from cat where slug = 'roti-manis'),
    'Roti Coklat',
    'roti-coklat',
    'Roti bulat empuk dengan isian coklat manis lembut dan taburan keju parut panggang di atasnya.',
    3000,
    '/images/catalog/roti-coklat.jpg',
    'Baru',
    true,
    true,
    15
  ),
  (
    (select id from cat where slug = 'roti-gurih'),
    'Roti Frossroll',
    'roti-frossroll',
    'Roti gulung lembut berbalut abon gurih melimpah, mayones creamy, dan taburan wijen sangrai.',
    4500,
    '/images/catalog/roti-frossroll.jpg',
    'Baru',
    true,
    true,
    16
  ),
  (
    (select id from cat where slug = 'roti-manis'),
    'Roti Roll Meses',
    'roti-roll-meses',
    'Roti gulung empuk dengan olesan krim manis dan baluran meses coklat melimpah di sisinya.',
    3500,
    '/images/catalog/roti-roll-meses.jpg',
    'Baru',
    true,
    true,
    17
  ),
  (
    (select id from cat where slug = 'roti-gurih'),
    'Pizza Loyang',
    'pizza-loyang',
    'Pizza rumahan empuk ukuran box dengan saus tomat gurih, smoked beef, paprika, dan keju parut melimpah.',
    25000,
    '/images/catalog/pizza-loyang.jpg',
    'Baru',
    true,
    true,
    18
  ),
  (
    (select id from cat where slug = 'roti-sobek-tawar'),
    'Roti Sobek',
    'roti-sobek',
    'Roti sobek lembut isi 4 potong dalam satu kemasan praktis dengan taburan keju parut dan meses coklat.',
    12000,
    '/images/catalog/roti-sobek.jpg',
    'Favorit',
    true,
    true,
    19
  ),
  (
    (select id from cat where slug = 'roti-sobek-tawar'),
    'Roti Tawar',
    'roti-tawar',
    'Roti tawar potong lembut dan wangi mentega, pas untuk sarapan keluarga atau roti bakar.',
    12000,
    '/images/catalog/roti-tawar.jpg',
    null,
    true,
    true,
    20
  )
on conflict (slug) do nothing;

-- Seed default finance & inventory records for all products without one yet (~60% HPP estimate)
insert into public.product_finances (product_id, sku, cost_price, stock_qty, min_stock, unit)
select
  p.id,
  'WR-' || lpad(p.id::text, 3, '0'),
  round((p.price * 0.6) / 100.0)::integer * 100,
  case when p.is_available then 20 else 0 end,
  5,
  case
    when p.slug = 'pizza-loyang' then 'box'
    when p.slug in ('roti-sobek', 'roti-tawar') then 'bungkus'
    else 'pcs'
  end
from public.products p
on conflict (product_id) do nothing;
