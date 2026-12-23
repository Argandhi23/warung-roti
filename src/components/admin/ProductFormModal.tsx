import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatPercent, formatRupiah, isSafeImageUrl, slugify } from '../../lib/format';
import { deleteCatalogImage, uploadCatalogImage } from '../../lib/imageUpload';
import type { AdminProduct, Category } from '../../types/database';

interface ProductFormModalProps {
  open: boolean;
  product: AdminProduct | null;
  categories: Category[];
  defaultSortOrder: number;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

const UNIT_OPTIONS = ['pcs', 'bungkus', 'box', 'loyang'] as const;

export function ProductFormModal({
  open,
  product,
  categories,
  defaultSortOrder,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEditing = product !== null;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [categoryId, setCategoryId] = useState<string>('');
  const [price, setPrice] = useState('3500');
  const [costPrice, setCostPrice] = useState('2100');
  const [sku, setSku] = useState('');
  const [stockQty, setStockQty] = useState('20');
  const [minStock, setMinStock] = useState('5');
  const [unit, setUnit] = useState('pcs');
  const [description, setDescription] = useState('');
  const [badge, setBadge] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [financeNotes, setFinanceNotes] = useState('');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const newlyUploadedPaths = useRef<string[]>([]);

  useEffect(() => {
    if (!open) return;
    newlyUploadedPaths.current = [];
    setError(null);
    if (product) {
      setName(product.name);
      setSlug(product.slug);
      setSlugTouched(true);
      setCategoryId(product.category_id ? String(product.category_id) : '');
      setPrice(String(product.price));
      setCostPrice(String(product.cost_price));
      setSku(product.sku ?? '');
      setStockQty(String(product.stock_qty));
      setMinStock(String(product.min_stock));
      setUnit(product.unit || 'pcs');
      setDescription(product.description);
      setBadge(product.badge ?? '');
      setSortOrder(String(product.sort_order));
      setImageUrl(product.image_url);
      setImagePath(product.image_path);
      setIsAvailable(product.is_available);
      setIsActive(product.is_active);
      setFinanceNotes(product.finance_notes ?? '');
    } else {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setPrice('3500');
      setCostPrice('2100');
      setSku(`WR-${String(defaultSortOrder).padStart(3, '0')}`);
      setStockQty('20');
      setMinStock('5');
      setUnit('pcs');
      setDescription('');
      setBadge('');
      setSortOrder(String(defaultSortOrder));
      setImageUrl('');
      setImagePath(null);
      setIsAvailable(true);
      setIsActive(true);
      setFinanceNotes('');
    }
  }, [open, product, categories, defaultSortOrder]);

  const numericPrice = Math.max(0, Math.round(Number(price) || 0));
  const numericCost = Math.max(0, Math.round(Number(costPrice) || 0));
  const unitMargin = numericPrice - numericCost;
  const marginRatio = numericPrice > 0 ? unitMargin / numericPrice : 0;

  async function handleCancel() {
    if (saving || uploading) return;
    for (const path of newlyUploadedPaths.current) {
      await deleteCatalogImage(path);
    }
    newlyUploadedPaths.current = [];
    onClose();
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const result = await uploadCatalogImage(file, 'products', name || file.name);
      newlyUploadedPaths.current.push(result.storagePath);
      setImageUrl(result.publicUrl);
      setImagePath(result.storagePath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Nama produk wajib diisi.');
      return;
    }

    if (!isSafeImageUrl(imageUrl)) {
      setError('URL foto harus berupa path lokal (/images/...) atau alamat HTTPS yang valid.');
      return;
    }

    const finalSlug = slugify(slug.trim() || trimmedName);
    const parsedPrice = Math.max(0, Math.round(Number(price) || 0));
    const parsedCost = Math.max(0, Math.round(Number(costPrice) || 0));
    const parsedStock = Math.max(0, Math.round(Number(stockQty) || 0));
    const parsedMinStock = Math.max(0, Math.round(Number(minStock) || 0));
    const parsedSort = Math.round(Number(sortOrder) || 0);
    const normalizedSku = sku.trim().toUpperCase() || null;

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        slug: finalSlug,
        category_id: categoryId ? Number(categoryId) : null,
        price: parsedPrice,
        description: description.trim(),
        badge: badge.trim() || null,
        sort_order: parsedSort,
        image_url: imageUrl.trim(),
        image_path: imagePath,
        is_available: isAvailable,
        is_active: isActive,
      };

      let savedProductId: number;

      if (isEditing && product) {
        const { error: updateErr } = await supabase
          .from('products')
          .update(payload)
          .eq('id', product.id);
        if (updateErr) throw updateErr;

        savedProductId = product.id;

        if (product.image_path && product.image_path !== imagePath) {
          await deleteCatalogImage(product.image_path);
        }
      } else {
        const { data: inserted, error: insertErr } = await supabase
          .from('products')
          .insert(payload)
          .select('id')
          .single();
        if (insertErr) throw insertErr;
        savedProductId = inserted.id as number;
      }

      const { error: financeErr } = await supabase.from('product_finances').upsert(
        {
          product_id: savedProductId,
          sku: normalizedSku,
          cost_price: parsedCost,
          stock_qty: parsedStock,
          min_stock: parsedMinStock,
          unit: unit.trim() || 'pcs',
          notes: financeNotes.trim(),
        },
        { onConflict: 'product_id' },
      );

      if (financeErr) throw financeErr;

      for (const path of newlyUploadedPaths.current) {
        if (path !== imagePath) {
          await deleteCatalogImage(path);
        }
      }
      newlyUploadedPaths.current = [];

      await onSaved(isEditing ? 'Produk & data stok diperbarui.' : 'Produk baru ditambahkan.');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan produk.';
      if (msg.includes('products_slug_key')) {
        setError('Slug produk sudah dipakai produk lain.');
      } else if (msg.includes('product_finances_sku_unique_idx')) {
        setError('Kode SKU sudah digunakan oleh produk lain.');
      } else {
        setError(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) void handleCancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]">
          <Dialog.Content
            aria-describedby={undefined}
            className="animate-dialog-in flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[28px] bg-paper shadow-2xl focus:outline-none"
          >
            <div className="flex items-center justify-between bg-honey px-6 py-4">
              <Dialog.Title className="cr-display text-xl text-ink">
                {isEditing ? 'Edit Produk & Stok' : 'Tambah Produk Baru'}
              </Dialog.Title>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => void handleCancel()}
                aria-label="Tutup form"
                className="cr-ibtn h-9 w-9 bg-paper text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="flex-1 space-y-5 overflow-y-auto p-6"
            >
              {error && (
                <div
                  role="alert"
                  className="rounded-[14px] bg-red-50 px-4 py-3 text-xs font-semibold text-red-800"
                >
                  {error}
                </div>
              )}

              {/* Image Upload */}
              <div>
                <label className="block text-xs font-bold text-ink">Foto Produk</label>
                <div className="mt-2 flex flex-col gap-3.5 sm:flex-row sm:items-center">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[40%] bg-sky p-2">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={name || 'Preview'}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-ink/50" aria-hidden="true" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleFileChange(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="cbtn h-10 px-4 text-xs disabled:opacity-60"
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Mengompres &amp; Mengunggah...</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{imageUrl ? 'Ganti Foto' : 'Upload Foto (JPG/PNG/WebP)'}</span>
                        </>
                      )}
                    </button>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => {
                        setImageUrl(e.target.value);
                        if (imagePath && e.target.value !== imageUrl) setImagePath(null);
                      }}
                      placeholder="Atau tempel URL / path gambar..."
                      className="h-10 w-full rounded-[14px] bg-ground px-3.5 text-xs font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>
                </div>
              </div>

              {/* Basic Info */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="prod-name" className="block text-xs font-bold text-ink">
                    Nama Roti *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (!slugTouched) setSlug(slugify(val));
                    }}
                    placeholder="Contoh: Roti Susu Keju"
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>

                <div>
                  <label htmlFor="prod-category" className="block text-xs font-bold text-ink">
                    Kategori
                  </label>
                  <select
                    id="prod-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  >
                    <option value="">Tanpa Kategori</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pricing, HPP & Live Margin Box */}
              <div className="rounded-[20px] bg-ground/80 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink/70">
                    Harga, Modal (HPP) &amp; Stok Internal
                  </p>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                      unitMargin < 0
                        ? 'bg-red-100 text-red-800'
                        : marginRatio < 0.2
                          ? 'bg-honey text-ink'
                          : 'bg-leaf text-honey'
                    }`}
                  >
                    Laba: {formatRupiah(unitMargin)} ({formatPercent(marginRatio)})
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="prod-price" className="block text-xs font-bold text-ink">
                      Harga Jual (Rp) *
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      min={0}
                      step={500}
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-paper px-3.5 text-sm font-bold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-cost" className="block text-xs font-bold text-ink">
                      Harga Modal / HPP (Rp)
                    </label>
                    <input
                      id="prod-cost"
                      type="number"
                      min={0}
                      step={100}
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-paper px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-sku" className="block text-xs font-bold text-ink">
                      Kode SKU
                    </label>
                    <input
                      id="prod-sku"
                      type="text"
                      maxLength={24}
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="WR-001"
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-paper px-3.5 font-mono text-xs font-semibold uppercase text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="prod-stock" className="block text-xs font-bold text-ink">
                      Stok Saat Ini
                    </label>
                    <input
                      id="prod-stock"
                      type="number"
                      min={0}
                      value={stockQty}
                      onChange={(e) => setStockQty(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-paper px-3.5 text-sm font-bold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-min-stock" className="block text-xs font-bold text-ink">
                      Batas Stok Menipis
                    </label>
                    <input
                      id="prod-min-stock"
                      type="number"
                      min={0}
                      value={minStock}
                      onChange={(e) => setMinStock(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-paper px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-unit" className="block text-xs font-bold text-ink">
                      Satuan
                    </label>
                    <select
                      id="prod-unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-paper px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                    >
                      {UNIT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] font-medium text-[var(--ink-soft)]">
                  HPP, SKU, dan jumlah stok hanya terlihat di Panel Admin (tidak tampil ke pengunjung publik).
                </p>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="prod-badge" className="block text-xs font-bold text-ink">
                    Label Katalog
                  </label>
                  <input
                    id="prod-badge"
                    type="text"
                    maxLength={24}
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Favorit / Baru"
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>

                <div>
                  <label htmlFor="prod-sort" className="block text-xs font-bold text-ink">
                    Urutan Katalog
                  </label>
                  <input
                    id="prod-sort"
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>

                <div>
                  <label htmlFor="prod-slug" className="block text-xs font-bold text-ink">
                    Slug Unik
                  </label>
                  <input
                    id="prod-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 font-mono text-xs text-ink/75 focus:text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-bold text-ink">
                  Deskripsi Katalog
                </label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan rasa, isian, atau topping roti..."
                  className="mt-1.5 w-full rounded-[14px] bg-ground p-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                />
              </div>

              <div>
                <label htmlFor="prod-notes" className="block text-xs font-bold text-ink">
                  Catatan Internal Dapur <span className="font-normal text-ink/55">(opsional)</span>
                </label>
                <input
                  id="prod-notes"
                  type="text"
                  value={financeNotes}
                  onChange={(e) => setFinanceNotes(e.target.value)}
                  placeholder="Mis. 1 loyang jadi 12 pcs, bahan keju cheddar..."
                  className="mt-1.5 h-10 w-full rounded-[14px] bg-ground px-3.5 text-xs font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                />
              </div>

              <div className="flex flex-wrap gap-6 rounded-[18px] bg-ground px-4 py-3.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="h-4 w-4 accent-leaf"
                  />
                  <span>Stok Tersedia di Katalog</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-leaf"
                  />
                  <span>Tampil di Katalog Publik</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving || uploading}
                  onClick={() => void handleCancel()}
                  className="h-11 rounded-full bg-ground px-5 text-sm font-semibold text-ink hover:bg-ink/10"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="cbtn cbtn--leaf h-11 px-6 text-sm disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Tambah Produk'}</span>
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
