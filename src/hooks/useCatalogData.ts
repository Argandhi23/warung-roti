import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  AdminProduct,
  Category,
  Product,
  ProductFinance,
  StoreSettings,
} from '../types/database';

const PUBLIC_CACHE_KEY = 'warung_roti_catalog_cache_v2';
const PUBLIC_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes (saves Supabase Free Tier API/egress)

const PUBLIC_CATEGORY_COLS = 'id,name,slug,sort_order';
const PUBLIC_PRODUCT_COLS =
  'id,category_id,name,slug,description,price,image_url,badge,is_available,is_active,sort_order';
const PUBLIC_SETTINGS_COLS =
  'id,store_name,tagline,whatsapp_number,whatsapp_greeting,address,opening_hours,announcement,logo_url,is_store_open,show_prices';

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

interface CachedPublicCatalog {
  ts: number;
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
}

function readPublicCache(): CachedPublicCatalog | null {
  try {
    const raw = window.sessionStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPublicCatalog;
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > PUBLIC_CACHE_TTL_MS) return null;
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.categories)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePublicCache(data: Omit<CachedPublicCatalog, 'ts'>): void {
  try {
    const payload: CachedPublicCatalog = { ts: Date.now(), ...data };
    window.sessionStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function invalidatePublicCatalogCache(): void {
  try {
    window.sessionStorage.removeItem(PUBLIC_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface CatalogDataState {
  categories: Category[];
  products: Product[];
  adminProducts: AdminProduct[];
  settings: StoreSettings;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

export function useCatalogData(includeAdminData = false): CatalogDataState {
  const initialCache = useMemo(
    () => (includeAdminData ? null : readPublicCache()),
    [includeAdminData],
  );

  const [categories, setCategories] = useState<Category[]>(
    () => initialCache?.categories ?? [],
  );
  const [products, setProducts] = useState<Product[]>(
    () => initialCache?.products ?? [],
  );
  const [finances, setFinances] = useState<ProductFinance[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(
    () => initialCache?.settings ?? DEFAULT_STORE_SETTINGS,
  );
  const [loading, setLoading] = useState(() => !initialCache);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (bypassCache = false) => {
      if (!includeAdminData && !bypassCache) {
        const cached = readPublicCache();
        if (cached) {
          setCategories(cached.categories);
          setProducts(cached.products);
          setSettings(cached.settings);
          setLoading(false);
          setError(null);
          return;
        }
      }

      setLoading(true);
      setError(null);
      try {
        const productsQuery = supabase
          .from('products')
          .select(includeAdminData ? '*' : PUBLIC_PRODUCT_COLS)
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true });

        if (!includeAdminData) {
          productsQuery.eq('is_active', true);
        }

        const [catRes, prodRes, setRes, finRes] = await Promise.all([
          supabase
            .from('categories')
            .select(includeAdminData ? '*' : PUBLIC_CATEGORY_COLS)
            .order('sort_order', { ascending: true })
            .order('id', { ascending: true }),
          productsQuery,
          supabase
            .from('store_settings')
            .select(includeAdminData ? '*' : PUBLIC_SETTINGS_COLS)
            .eq('id', 1)
            .maybeSingle(),
          includeAdminData
            ? supabase
                .from('product_finances')
                .select('product_id,sku,cost_price,stock_qty,min_stock,unit,notes,created_at,updated_at')
            : Promise.resolve({ data: [] as ProductFinance[], error: null }),
        ]);

        if (catRes.error) throw catRes.error;
        if (prodRes.error) throw prodRes.error;
        if (setRes.error) throw setRes.error;
        if (finRes.error) throw finRes.error;

        const nextCategories = (catRes.data ?? []) as unknown as Category[];
        const nextProducts = (prodRes.data ?? []) as unknown as Product[];
        const nextSettings: StoreSettings = setRes.data
          ? { ...DEFAULT_STORE_SETTINGS, ...(setRes.data as unknown as Partial<StoreSettings>) }
          : DEFAULT_STORE_SETTINGS;

        setCategories(nextCategories);
        setProducts(nextProducts);
        setFinances((finRes.data ?? []) as ProductFinance[]);
        setSettings(nextSettings);

        if (!includeAdminData) {
          writePublicCache({
            categories: nextCategories,
            products: nextProducts,
            settings: nextSettings,
          });
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Gagal memuat data katalog dari server.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [includeAdminData],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const reload = useCallback(async () => {
    if (includeAdminData) {
      invalidatePublicCatalogCache();
    }
    await load(true);
  }, [includeAdminData, load]);

  const adminProducts = useMemo<AdminProduct[]>(() => {
    const finMap = new Map<number, ProductFinance>();
    for (const f of finances) finMap.set(f.product_id, f);

    return products.map((product) => {
      const fin = finMap.get(product.id);
      return {
        ...product,
        sku: fin?.sku ?? `WR-${String(product.id).padStart(3, '0')}`,
        cost_price: fin?.cost_price ?? 0,
        stock_qty: fin?.stock_qty ?? 0,
        min_stock: fin?.min_stock ?? 5,
        unit: fin?.unit ?? 'pcs',
        finance_notes: fin?.notes ?? '',
      };
    });
  }, [products, finances]);

  return { categories, products, adminProducts, settings, loading, error, reload };
}
