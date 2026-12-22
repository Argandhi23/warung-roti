import * as Tabs from '@radix-ui/react-tabs';
import { Search, X } from 'lucide-react';
import type { Category } from '../../types/database';

interface CategoryFilterBarProps {
  categories: Category[];
  selectedCategoryId: number | null;
  onSelectCategory: (categoryId: number | null) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  countsByCategory: Map<number, number>;
  totalCount: number;
}

export function CategoryFilterBar({
  categories,
  selectedCategoryId,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  countsByCategory,
  totalCount,
}: CategoryFilterBarProps) {
  const activeValue = selectedCategoryId === null ? 'all' : String(selectedCategoryId);

  return (
    <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
      <Tabs.Root
        value={activeValue}
        onValueChange={(val) => onSelectCategory(val === 'all' ? null : Number(val))}
      >
        <Tabs.List
          aria-label="Filter kategori roti"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0"
        >
          <Tabs.Trigger
            value="all"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-paper px-5 text-sm font-semibold text-ink transition-all duration-200 hover:scale-[1.02] data-[state=active]:bg-ink data-[state=active]:text-paper"
          >
            <span>Semua</span>
            <span className="rounded-full bg-honey px-2 py-0.5 text-xs font-bold tabular-nums text-ink">
              {totalCount}
            </span>
          </Tabs.Trigger>

          {categories.map((category) => {
            const count = countsByCategory.get(category.id) ?? 0;
            return (
              <Tabs.Trigger
                key={category.id}
                value={String(category.id)}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-paper px-5 text-sm font-semibold text-ink transition-all duration-200 hover:scale-[1.02] data-[state=active]:bg-ink data-[state=active]:text-paper"
              >
                <span>{category.name}</span>
                <span className="rounded-full bg-ground px-2 py-0.5 text-xs font-bold tabular-nums text-ink">
                  {count}
                </span>
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>
      </Tabs.Root>

      <div className="relative w-full sm:w-72">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink/50"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari rasa, keju, coklat..."
          aria-label="Cari produk roti"
          className="h-11 w-full rounded-full bg-paper pr-10 pl-10 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Hapus pencarian"
            className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 hover:bg-ground hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
