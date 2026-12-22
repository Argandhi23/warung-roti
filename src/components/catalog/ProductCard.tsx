import { Minus, Plus } from 'lucide-react';
import { formatStickerPrice } from '../../lib/format';
import { Sparks } from '../crumbo/Sparks';
import type { Product } from '../../types/database';

const CARD_TONES = ['tone-white', 'tone-sky', 'tone-tangerine', 'tone-honey'] as const;

interface ProductCardProps {
  product: Product;
  index: number;
  categoryName?: string;
  quantity: number;
  showPrice: boolean;
  priority?: boolean;
  onIncrement: () => void;
  onDecrement: () => void;
  onInspect: () => void;
}

export function ProductCard({
  product,
  index,
  categoryName,
  quantity,
  showPrice,
  priority = false,
  onIncrement,
  onDecrement,
  onInspect,
}: ProductCardProps) {
  const toneClass = CARD_TONES[index % CARD_TONES.length];
  const unavailable = !product.is_available;

  return (
    <article
      className={`cr-card cr-menu-card cr-tile ${toneClass} relative flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1`}
    >
      {/* Squircle Rotating Blob + Circular Cropped Product Photo + Slap-In Price Sticker */}
      <button
        type="button"
        onClick={onInspect}
        aria-label={`Lihat detail ${product.name}`}
        className="cr-art focus-visible:rounded-[40%]"
      >
        <span className="cr-art-blob" data-spin="0.05" />

        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            className={`cr-art-photo ${unavailable ? 'grayscale opacity-70' : ''}`}
          />
        ) : (
          <span className="cr-art-photo flex items-center justify-center bg-ground text-xs font-semibold text-ink/60">
            No Foto
          </span>
        )}

        <Sparks className="absolute -top-2 -right-3 h-7 w-7 sm:h-8 sm:w-8" />

        {unavailable ? (
          <span className="cr-sticker menu-sticker cr-menu-sticker right-[-4%] bottom-[2%] bg-ink px-3.5 py-2 text-paper">
            <span className="cr-display text-xs tracking-wider text-paper sm:text-sm">
              HABIS
            </span>
          </span>
        ) : (
          showPrice && (
            <span className="cr-sticker menu-sticker cr-menu-sticker right-[-4%] bottom-[2%] px-4 py-2 sm:px-5 sm:py-2.5">
              <span className="cr-display text-base leading-none text-honey sm:text-xl">
                {formatStickerPrice(product.price)}
              </span>
            </span>
          )
        )}
      </button>

      {/* Product Copy & Action */}
      <div className="flex min-w-0 flex-1 flex-col sm:mt-5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/65">
          {categoryName && <span>{categoryName}</span>}
          {product.badge && !unavailable && (
            <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] text-honey">
              {product.badge}
            </span>
          )}
        </div>

        <button type="button" onClick={onInspect} className="mt-1 text-left">
          <h3 className="cr-display text-[clamp(18px,2vw,26px)] leading-[0.95] text-ink transition-colors hover:text-leaf">
            {product.name}
          </h3>
        </button>

        {product.description && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--ink-soft)] sm:text-[14px]">
            {product.description}
          </p>
        )}

        <div className="mt-auto pt-3.5 sm:pt-5">
          {unavailable ? (
            <span className="inline-flex h-10 w-full items-center justify-center rounded-full bg-ink/10 text-xs font-bold uppercase tracking-wider text-ink/60">
              Stok Habis
            </span>
          ) : quantity === 0 ? (
            <button
              type="button"
              onClick={onIncrement}
              className={`cbtn h-10 w-full px-3 text-xs sm:px-5 sm:text-sm ${
                toneClass === 'tone-white' ? '' : 'cbtn--paper'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>Tambah</span>
              <span className="hidden sm:inline">ke Pesanan</span>
            </button>
          ) : (
            <div className="flex h-10 items-center justify-between rounded-full bg-ink px-1.5 text-paper">
              <button
                type="button"
                onClick={onDecrement}
                aria-label={`Kurangi ${product.name}`}
                className="cr-ibtn h-7 w-8 text-paper hover:bg-white/15"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                className="text-xs font-bold tabular-nums text-paper sm:text-sm"
              >
                {quantity} pcs
              </span>
              <button
                type="button"
                onClick={onIncrement}
                aria-label={`Tambah ${product.name}`}
                className="cr-ibtn h-7 w-8 bg-honey text-ink"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
