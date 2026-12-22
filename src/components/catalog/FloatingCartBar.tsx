import { ArrowRight, ShoppingBag } from 'lucide-react';
import { formatRupiah } from '../../lib/format';

interface FloatingCartBarProps {
  totalCount: number;
  totalPrice: number;
  showPrices: boolean;
  onOpen: () => void;
}

export function FloatingCartBar({
  totalCount,
  totalPrice,
  showPrices,
  onOpen,
}: FloatingCartBarProps) {
  if (totalCount <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
      <button
        type="button"
        onClick={onOpen}
        className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-4 rounded-full bg-ink py-2.5 pr-3 pl-4 text-left text-paper shadow-[0_18px_42px_-10px_rgba(10,19,23,0.45)] transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-honey text-ink">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-paper/70 tabular-nums">
              {totalCount} roti dipilih
            </p>
            <p className="text-sm font-bold tabular-nums text-paper sm:text-base">
              {showPrices && totalPrice > 0 ? formatRupiah(totalPrice) : 'Siap kirim ke WA'}
            </p>
          </div>
        </div>

        <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-leaf px-4 text-xs font-bold text-honey sm:text-sm">
          <span>Lihat Nota</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
