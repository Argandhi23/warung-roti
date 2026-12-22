import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { slugify } from '../../lib/format';
import { deleteCatalogImage, uploadCatalogImage } from '../../lib/imageUpload';
import type { Category, Product } from '../../types/database';

interface ProductFormModalProps {
  open: boolean;
  product: Product | null;
  categories: Category[];
  defaultSortOrder: number;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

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
  const [price, setPrice] = useState('6000');
  const [description, setDescription] = useState('');
  const [badge, setBadge] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isActive, setIsActive] = useState(true);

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
      setDescription(product.description);
      setBadge(product.badge ?? '');
      setSortOrder(String(product.sort_order));
      setImageUrl(product.image_url);
      setImagePath(product.image_path);
      setIsAvailable(product.is_available);
      setIsActive(product.is_active);
    } else {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setPrice('6000');
      setDescription('');
      setBadge('');
      setSortOrder(String(defaultSortOrder));
      setImageUrl('');
      setImagePath(null);
      setIsAvailable(true);
      setIsActive(true);
    }
  }, [open, product, categories, defaultSortOrder]);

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

    const finalSlug = slugify(slug.trim() || trimmedName);
    const parsedPrice = Math.max(0, Math.round(Number(price) || 0));
    const parsedSort = Math.round(Number(sortOrder) || 0);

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

      if (isEditing && product) {
        const { error: updateErr } = await supabase
          .from('products')
          .update(payload)
          .eq('id', product.id);
        if (updateErr) throw updateErr;

        if (product.image_path && product.image_path !== imagePath) {
          await deleteCatalogImage(product.image_path);
        }
      } else {
        const { error: insertErr } = await supabase.from('products').insert(payload);
        if (insertErr) throw insertErr;
      }

      for (const path of newlyUploadedPaths.current) {
        if (path !== imagePath) {
          await deleteCatalogImage(path);
        }
      }
      newlyUploadedPaths.current = [];

      await onSaved(isEditing ? 'Produk diperbarui.' : 'Produk baru ditambahkan.');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan produk.';
      if (msg.includes('products_slug_key')) {
        setError('Slug produk sudah dipakai produk lain.');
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
            className="animate-dialog-in flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] bg-paper shadow-2xl focus:outline-none"
          >
            <div className="flex items-center justify-between bg-honey px-6 py-4">
              <Dialog.Title className="cr-display text-xl text-ink">
                {isEditing ? 'Edit Produk' : 'Tambah Produk'}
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
              className="flex-1 space-y-4 overflow-y-auto p-6"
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

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="prod-price" className="block text-xs font-bold text-ink">
                    Harga (Rp) *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min={0}
                    step={500}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>

                <div>
                  <label htmlFor="prod-badge" className="block text-xs font-bold text-ink">
                    Label Opsional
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
                    Urutan
                  </label>
                  <input
                    id="prod-sort"
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-bold text-ink">
                  Deskripsi Singkat
                </label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan rasa, isian, atau topping roti..."
                  className="mt-1.5 w-full rounded-[14px] bg-ground p-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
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
                  className="mt-1.5 h-10 w-full rounded-[14px] bg-ground px-3.5 font-mono text-xs text-ink/75 focus:text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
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
                  <span>Stok Tersedia</span>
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
                  <span>{saving ? 'Menyimpan...' : isEditing ? 'Simpan' : 'Tambah Produk'}</span>
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
