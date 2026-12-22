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
