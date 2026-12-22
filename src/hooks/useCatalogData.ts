import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Category, Product, StoreSettings } from '../types/database';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'Warung Roti',
  tagline: 'Roti rumahan empuk, wangi mentega, dan baru dipanggang setiap hari.',
  whatsapp_number: '6281234567890',
  whatsapp_greeting: 'Halo Warung Roti, saya mau pesan:',
  address: 'Jl. Contoh Warung Roti No. 12',
  opening_hours: 'Setiap hari, 07.00 - 20.00 WIB',
  announcement: '',
  logo_url: '/images/logo-warung-roti.jpg',
  logo_path: null,
  is_store_open: true,
  show_prices: true,
  updated_at: '',
};

interface CatalogDataState {
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

export function useCatalogData(includeInactive = false): CatalogDataState {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const productsQuery = supabase
        .from('products')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });

      if (!includeInactive) {
        productsQuery.eq('is_active', true);
      }

      const [catRes, prodRes, setRes] = await Promise.all([
        supabase
          .from('categories')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true }),
        productsQuery,
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;
      if (setRes.error) throw setRes.error;

      setCategories((catRes.data ?? []) as Category[]);
      setProducts((prodRes.data ?? []) as Product[]);
      if (setRes.data) {
        setSettings(setRes.data as StoreSettings);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memuat data katalog dari server.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void load();
  }, [load]);

  return { categories, products, settings, loading, error, reload: load };
}
