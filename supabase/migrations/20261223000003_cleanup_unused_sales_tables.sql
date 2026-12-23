-- Remove unused legacy tables from initial prototype (0 rows; superseded by production_sales & expenses)
drop table if exists public.sales_record_items;
drop table if exists public.sales_records;
