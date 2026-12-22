import { useMemo, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { formatRupiah } from '../../lib/format';
import { deleteCatalogImage } from '../../lib/imageUpload';
import type { Category, Product } from '../../types/database';
import { ProductFormModal } from './ProductFormModal';

interface ProductsManagerProps {
  products: Product[];
  categories: Category[];
  onReload: () => Promise<void>;
}

export function ProductsManager({ products, categories, onReload }: ProductsManagerProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && String(p.category_id ?? 'none') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const stats = useMemo(() => {
    const activeCount = products.filter((p) => p.is_active).length;
    const outOfStockCount = products.filter((p) => p.is_active && !p.is_available).length;
    return { total: products.length, activeCount, outOfStockCount };
  }, [products]);

  const nextSortOrder = useMemo(() => {
    if (products.length === 0) return 1;
    return Math.max(...products.map((p) => p.sort_order)) + 1;
  }, [products]);

  async function toggleField(product: Product, field: 'is_available' | 'is_active') {
    setBusyId(product.id);
    try {
      const nextValue = !product[field];
      const { error } = await supabase
        .from('products')
        .update({ [field]: nextValue })
        .eq('id', product.id);
      if (error) throw error;
      await onReload();
      toast.success(
        field === 'is_available'
          ? `${product.name}: ${nextValue ? 'Tersedia' : 'Stok Habis'}`
          : `${product.name}: ${nextValue ? 'Ditampilkan' : 'Disembunyikan'}`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(product: Product) {
    const confirmed = window.confirm(`Hapus "${product.name}" secara permanen dari katalog?`);
    if (!confirmed) return;

    setBusyId(product.id);
    try {
      const { error } = await supabase.from('products').delete().eq('id', product.id);
      if (error) throw error;
      await deleteCatalogImage(product.image_path);
      await onReload();
      toast.success(`"${product.name}" dihapus.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus produk.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Crumbo Bento KPI Row */}
      <div className="grid grid-cols-3 gap-[var(--gap)]">
        <div className="rounded-[22px] bg-paper p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink/60">Total Varian</p>
          <p className="cr-display mt-1.5 text-3xl text-ink">{stats.total}</p>
        </div>
        <div className="rounded-[22px] bg-sky p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink/70">Tampil Publik</p>
          <p className="cr-display mt-1.5 text-3xl text-ink">{stats.activeCount}</p>
        </div>
        <div className="rounded-[22px] bg-honey p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink/70">Stok Habis</p>
          <p className="cr-display mt-1.5 text-3xl text-ink">{stats.outOfStockCount}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink/45"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama produk..."
              className="h-11 w-full rounded-full bg-paper pr-4 pl-10 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori"
            className="h-11 rounded-full bg-paper px-4 py-0 text-sm font-semibold leading-[44px] text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
            <option value="none">Tanpa Kategori</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="cbtn cbtn--leaf h-11 px-5 text-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Produk</span>
        </button>
      </div>

      {/* Product List */}
      <div className="overflow-hidden rounded-[24px] bg-paper">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">
            Tidak ada produk yang cocok dengan filter ini.
          </div>
        ) : (
          <ul className="divide-y divide-ground">
            {filtered.map((product) => {
              const busy = busyId === product.id;
              return (
                <li
                  key={product.id}
                  className={`flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-ground/40 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                    !product.is_active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-[40%] bg-sky p-1">
                      <img
                        src={product.image_url || '/images/logo-warung-roti.jpg'}
                        alt={product.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-ink">{product.name}</p>
                        {product.badge && (
                          <span className="rounded-full bg-honey px-2 py-0.5 text-[10px] font-bold uppercase text-ink">
                            {product.badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ink-soft)]">
                        <span>
                          {product.category_id
                            ? categoryMap.get(product.category_id)
                            : 'Tanpa Kategori'}
                        </span>
                        <span className="font-bold tabular-nums text-leaf">
                          {formatRupiah(product.price)}
                        </span>
                        <span>Urutan #{product.sort_order}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleField(product, 'is_available')}
                      className={`h-9 rounded-full px-3.5 text-xs font-bold transition-colors ${
                        product.is_available
                          ? 'bg-leaf text-honey hover:bg-leaf-dark'
                          : 'bg-tangerine text-ink hover:opacity-90'
                      }`}
                    >
                      {product.is_available ? 'Tersedia' : 'Habis'}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleField(product, 'is_active')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ground px-3.5 text-xs font-semibold text-ink hover:bg-honey"
                    >
                      {product.is_active ? (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tampil</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sembunyi</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditingProduct(product);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${product.name}`}
                      className="cr-ibtn h-9 w-9 bg-ground text-ink hover:bg-sky"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(product)}
                      aria-label={`Hapus ${product.name}`}
                      className="cr-ibtn h-9 w-9 bg-ground text-ink/70 hover:bg-red-100 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ProductFormModal
        open={modalOpen}
        product={editingProduct}
        categories={categories}
        defaultSortOrder={nextSortOrder}
        onClose={() => setModalOpen(false)}
        onSaved={async (msg) => {
          await onReload();
          toast.success(msg);
        }}
      />
    </div>
  );
}
