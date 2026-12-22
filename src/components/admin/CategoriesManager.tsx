import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { slugify } from '../../lib/format';
import type { Category } from '../../types/database';

interface CategoriesManagerProps {
  categories: Category[];
  onReload: () => Promise<void>;
}

export function CategoriesManager({ categories, onReload }: CategoriesManagerProps) {
  const [newName, setNewName] = useState('');
  const [newSortOrder, setNewSortOrder] = useState(() => String(categories.length + 1));
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('1');
  const [busyId, setBusyId] = useState<number | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      const { error } = await supabase.from('categories').insert({
        name: trimmed,
        slug: slugify(trimmed),
        sort_order: Math.round(Number(newSortOrder) || categories.length + 1),
      });
      if (error) throw error;
      setNewName('');
      setNewSortOrder(String(categories.length + 2));
      await onReload();
      toast.success(`Kategori "${trimmed}" ditambahkan.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(category: Category) {
    const trimmed = editName.trim();
    if (!trimmed) return;
    setBusyId(category.id);
    try {
      const { error } = await supabase
        .from('categories')
        .update({
          name: trimmed,
          slug: slugify(trimmed),
          sort_order: Math.round(Number(editSortOrder) || 0),
        })
        .eq('id', category.id);
      if (error) throw error;
      setEditingId(null);
      await onReload();
      toast.success(`Kategori "${trimmed}" diperbarui.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah kategori.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(category: Category) {
    const ok = window.confirm(
      `Hapus kategori "${category.name}"? Produk di dalamnya tetap aman (berubah ke Tanpa Kategori).`,
    );
    if (!ok) return;

    setBusyId(category.id);
    try {
      const { error } = await supabase.from('categories').delete().eq('id', category.id);
      if (error) throw error;
      await onReload();
      toast.success(`Kategori "${category.name}" dihapus.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="flex flex-col gap-3 rounded-[24px] bg-paper p-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="new-cat-name" className="block text-xs font-bold text-ink">
            Nama Kategori Baru
          </label>
          <input
            id="new-cat-name"
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Contoh: Snack Box / Roti Tawar"
            className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
          />
        </div>
        <div className="w-full sm:w-28">
          <label htmlFor="new-cat-sort" className="block text-xs font-bold text-ink">
            Urutan
          </label>
          <input
            id="new-cat-sort"
            type="number"
            value={newSortOrder}
            onChange={(e) => setNewSortOrder(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="cbtn cbtn--leaf h-11 px-5 text-sm disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah</span>
        </button>
      </form>

      <div className="overflow-hidden rounded-[24px] bg-paper">
        {categories.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[var(--ink-soft)]">
            Belum ada kategori.
          </div>
        ) : (
          <ul className="divide-y divide-ground">
            {categories.map((cat) => {
              const isEditing = editingId === cat.id;
              const busy = busyId === cat.id;
              return (
                <li
                  key={cat.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-10 flex-1 rounded-[12px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                      />
                      <input
                        type="number"
                        value={editSortOrder}
                        onChange={(e) => setEditSortOrder(e.target.value)}
                        className="h-10 w-20 rounded-[12px] bg-ground px-3 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveEdit(cat)}
                        aria-label="Simpan kategori"
                        className="cr-ibtn h-10 w-10 bg-leaf text-honey"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Batal edit"
                        className="cr-ibtn h-10 w-10 bg-ground text-ink"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-bold text-ink">{cat.name}</p>
                        <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                          /{cat.slug} · urutan #{cat.sort_order}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditName(cat.name);
                            setEditSortOrder(String(cat.sort_order));
                          }}
                          aria-label={`Edit ${cat.name}`}
                          className="cr-ibtn h-9 w-9 bg-ground text-ink hover:bg-sky"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(cat)}
                          aria-label={`Hapus ${cat.name}`}
                          className="cr-ibtn h-9 w-9 bg-ground text-ink/70 hover:bg-red-100 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
