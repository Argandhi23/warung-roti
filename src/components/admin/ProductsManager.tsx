import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { formatPercent, formatRupiah } from '../../lib/format';
import { deleteCatalogImage } from '../../lib/imageUpload';
import { exportProductsCatalogExcel } from '../../lib/excelExport';
import { SmartImage } from '../SmartImage';
import type { AdminProduct, Category } from '../../types/database';
import { ProductFormModal } from './ProductFormModal';

interface ProductsManagerProps {
  storeName: string;
  products: AdminProduct[];
  categories: Category[];
  onReload: () => Promise<void>;
}

type StockFilter = 'all' | 'safe' | 'low' | 'out' | 'hidden';

export function ProductsManager({
  storeName,
  products,
  categories,
  onReload,
}: ProductsManagerProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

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

      if (stockFilter === 'safe' && (!p.is_available || p.stock_qty <= p.min_stock)) {
        return false;
      }
      if (stockFilter === 'low' && (!p.is_available || p.stock_qty === 0 || p.stock_qty > p.min_stock)) {
        return false;
      }
      if (stockFilter === 'out' && p.is_available && p.stock_qty > 0) {
        return false;
      }
      if (stockFilter === 'hidden' && p.is_active) {
        return false;
      }

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let totalStock = 0;
    let totalCostValue = 0;
    let totalSellValue = 0;
    let lowOrOutCount = 0;

    for (const p of products) {
      if (p.is_active) activeCount += 1;
      totalStock += p.stock_qty;
      totalCostValue += p.cost_price * p.stock_qty;
      totalSellValue += p.price * p.stock_qty;
      if (!p.is_available || p.stock_qty <= p.min_stock) {
        lowOrOutCount += 1;
      }
    }

    const avgMargin = totalSellValue > 0 ? (totalSellValue - totalCostValue) / totalSellValue : 0;

    return {
      total: products.length,
      activeCount,
      totalStock,
      totalCostValue,
      totalSellValue,
      avgMargin,
      lowOrOutCount,
    };
  }, [products]);

  const nextSortOrder = useMemo(() => {
    if (products.length === 0) return 1;
    return Math.max(...products.map((p) => p.sort_order)) + 1;
  }, [products]);

  async function toggleField(product: AdminProduct, field: 'is_available' | 'is_active') {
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

  async function adjustStock(product: AdminProduct, delta: number) {
    const nextStock = Math.max(0, product.stock_qty + delta);
    if (nextStock === product.stock_qty) return;

    setBusyId(product.id);
    try {
      const { error: finErr } = await supabase.from('product_finances').upsert(
        {
          product_id: product.id,
          sku: product.sku,
          cost_price: product.cost_price,
          stock_qty: nextStock,
          min_stock: product.min_stock,
          unit: product.unit || 'pcs',
          notes: product.finance_notes || '',
        },
        { onConflict: 'product_id' },
      );
      if (finErr) throw finErr;

      // Sync availability automatically when stock hits 0 or is restocked from 0
      if (nextStock === 0 && product.is_available) {
        await supabase.from('products').update({ is_available: false }).eq('id', product.id);
      } else if (nextStock > 0 && product.stock_qty === 0 && !product.is_available) {
        await supabase.from('products').update({ is_available: true }).eq('id', product.id);
      }

      await onReload();
      toast.success(`Stok ${product.name}: ${nextStock} ${product.unit}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah stok.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(product: AdminProduct) {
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

  async function handleExportCatalog() {
    setExporting(true);
    try {
      const fileName = await exportProductsCatalogExcel({
        storeName,
        products: filtered.length > 0 ? filtered : products,
        categories,
      });
      toast.success(`Excel diunduh: ${fileName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor Excel.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* 4 Bento KPI Row */}
      <div className="grid grid-cols-2 gap-[var(--gap)] lg:grid-cols-4">
        <div className="rounded-[22px] bg-paper p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/60">Total Varian</p>
          <p className="cr-display mt-1.5 text-3xl text-ink">{stats.total}</p>
          <p className="mt-1 text-xs font-medium text-[var(--ink-soft)]">
            {stats.activeCount} tampil di katalog
          </p>
        </div>

        <div className="rounded-[22px] bg-sky p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">Total Stok</p>
          <p className="cr-display mt-1.5 text-3xl tabular-nums text-ink">
            {stats.totalStock.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs font-semibold text-ink/75 tabular-nums">
            Nilai jual {formatRupiah(stats.totalSellValue)}
          </p>
        </div>

        <div className="rounded-[22px] bg-honey p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">Aset Modal (HPP)</p>
          <p className="cr-display mt-1.5 text-2xl tabular-nums text-ink sm:text-[26px]">
            {formatRupiah(stats.totalCostValue)}
          </p>
          <p className="mt-1 text-xs font-semibold text-ink/80 tabular-nums">
            Margin rata-rata {formatPercent(stats.avgMargin)}
          </p>
        </div>

        <div
          className={`rounded-[22px] p-4 sm:p-5 ${
            stats.lowOrOutCount > 0 ? 'bg-tangerine text-ink' : 'bg-paper text-ink'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">
            Menipis / Habis
          </p>
          <p className="cr-display mt-1.5 text-3xl tabular-nums">{stats.lowOrOutCount}</p>
          <p className="mt-1 text-xs font-semibold text-ink/80">
            {stats.lowOrOutCount > 0 ? 'Perlu restok segera' : 'Semua stok aman'}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink/45"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau SKU..."
              className="h-11 w-full rounded-full bg-paper pr-4 pl-10 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori"
            className="h-11 rounded-full bg-paper px-4 text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
            <option value="none">Tanpa Kategori</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as StockFilter)}
            aria-label="Filter status stok"
            className="h-11 rounded-full bg-paper px-4 text-sm font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
          >
            <option value="all">Semua Status</option>
            <option value="safe">Stok Aman</option>
            <option value="low">Stok Menipis</option>
            <option value="out">Stok Habis</option>
            <option value="hidden">Disembunyikan</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting || products.length === 0}
            onClick={() => void handleExportCatalog()}
            className="cbtn cbtn--paper h-11 px-4 text-sm disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Export Excel Stok</span>
          </button>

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
      </div>

      {/* Product & Inventory List */}
      <div className="overflow-hidden rounded-[24px] bg-paper">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">
            Tidak ada produk yang cocok dengan filter ini.
          </div>
        ) : (
          <ul className="divide-y divide-ground">
            {filtered.map((product) => {
              const busy = busyId === product.id;
              const unitProfit = product.price - product.cost_price;
              const marginRatio = product.price > 0 ? unitProfit / product.price : 0;
              const isOut = !product.is_available || product.stock_qty <= 0;
              const isLow = !isOut && product.stock_qty <= product.min_stock;

              return (
                <li
                  key={product.id}
                  className={`flex flex-col gap-3.5 px-4 py-4 transition-colors hover:bg-ground/40 lg:flex-row lg:items-center lg:justify-between sm:px-5 ${
                    !product.is_active ? 'opacity-60' : ''
                  }`}
                >
                  {/* Left: Thumb + Product Details + HPP/Margin */}
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[40%] bg-sky p-1">
                      <SmartImage
                        src={product.image_url || '/images/logo-warung-roti.jpg'}
                        alt={product.name}
                        thumb
                        width={56}
                        height={56}
                        className="h-full w-full rounded-full object-cover"
                      />
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-ground px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink/70">
                          {product.sku || `WR-${String(product.id).padStart(3, '0')}`}
                        </span>
                        <p className="truncate text-sm font-bold text-ink">{product.name}</p>
                        {product.badge && (
                          <span className="rounded-full bg-honey px-2 py-0.5 text-[10px] font-bold uppercase text-ink">
                            {product.badge}
                          </span>
                        )}
                        {isLow && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Menipis
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-soft)]">
                        <span>
                          {product.category_id
                            ? categoryMap.get(product.category_id)
                            : 'Tanpa Kategori'}
                        </span>
                        <span className="font-bold tabular-nums text-leaf">
                          Jual {formatRupiah(product.price)}
                        </span>
                        <span className="tabular-nums">
                          HPP {formatRupiah(product.cost_price)}
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            unitProfit < 0 ? 'text-red-700' : 'text-ink'
                          }`}
                        >
                          Laba {formatRupiah(unitProfit)} ({formatPercent(marginRatio)})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Inline Stock Control + Quick Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:shrink-0 lg:justify-end">
                    {/* Quick Stock Stepper */}
                    <div
                      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-1 ${
                        isOut
                          ? 'bg-red-50 ring-1 ring-red-200'
                          : isLow
                            ? 'bg-amber-50 ring-1 ring-amber-200'
                            : 'bg-ground'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={busy || product.stock_qty <= 0}
                        onClick={() => void adjustStock(product, -1)}
                        aria-label={`Kurangi stok ${product.name}`}
                        className="cr-ibtn h-7 w-7 bg-paper text-ink hover:bg-honey disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <span className="min-w-[64px] px-1 text-center text-xs font-bold tabular-nums text-ink">
                        {product.stock_qty} {product.unit}
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void adjustStock(product, 1)}
                        aria-label={`Tambah stok ${product.name}`}
                        className="cr-ibtn h-7 w-7 bg-ink text-paper hover:bg-leaf hover:text-honey disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void adjustStock(product, 5)}
                        title="Tambah cepat +5 stok"
                        className="ml-0.5 rounded-full bg-honey px-2 py-1 text-[10px] font-extrabold text-ink transition-colors hover:bg-leaf hover:text-honey disabled:opacity-40"
                      >
                        +5
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleField(product, 'is_available')}
                        className={`h-9 rounded-full px-3 text-xs font-bold transition-colors ${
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
                        title={product.is_active ? 'Tampil di Katalog' : 'Disembunyikan'}
                        aria-label={product.is_active ? 'Sembunyikan produk' : 'Tampilkan produk'}
                        className="cr-ibtn h-9 w-9 bg-ground text-ink hover:bg-honey"
                      >
                        {product.is_active ? (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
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
