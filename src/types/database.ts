export interface Category {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  category_id: number | null;
  name: string;
  slug: string;
  description: string;
  price: number;
  image_url: string;
  image_path: string | null;
  badge: string | null;
  is_available: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductFinance {
  product_id: number;
  sku: string | null;
  cost_price: number;
  stock_qty: number;
  min_stock: number;
  unit: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AdminProduct extends Product {
  sku: string | null;
  cost_price: number;
  stock_qty: number;
  min_stock: number;
  unit: string;
  finance_notes: string;
}

export interface ProductionSale {
  id: number;
  sale_date: string;
  product_id: number | null;
  product_name: string;
  category_name: string;
  unit_price: number;
  unit_cost: number;
  produced_qty: number;
  returned_qty: number;
  sold_qty: number;
  revenue: number;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRecord {
  id: number;
  expense_date: string;
  item_name: string;
  amount: number;
  notes: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  tagline: string;
  whatsapp_number: string;
  whatsapp_greeting: string;
  address: string;
  opening_hours: string;
  announcement: string;
  logo_url: string;
  logo_path: string | null;
  is_store_open: boolean;
  show_prices: boolean;
  updated_at: string;
}

export interface CartEntry {
  productId: number;
  quantity: number;
}

export interface ResolvedCartItem {
  product: Product;
  quantity: number;
  subtotal: number;
}
