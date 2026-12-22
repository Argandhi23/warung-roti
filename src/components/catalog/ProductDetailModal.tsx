import * as Dialog from '@radix-ui/react-dialog';
import { Minus, Plus, X } from 'lucide-react';
import { formatRupiah, formatStickerPrice } from '../../lib/format';
import { Sparks } from '../crumbo/Sparks';
import type { Product } from '../../types/database';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName?: string;
  quantity: number;
  showPrice: boolean;
  onClose: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

export function ProductDetailModal({
  product,
  categoryName,
  quantity,
  showPrice,
  onClose,
  onIncrement,
  onDecrement,
}: ProductDetailModalProps) {
  const unavailable = product ? !product.is_available : false;

  return (
    <Dialog.Root
      open={product !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[3px]">
          <Dialog.Content className="animate-dialog-in max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] bg-paper p-5 shadow-2xl focus:outline-none sm:p-7">
            {product && (
              <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
                {/* Left Squircle Art Preview */}
                <div className="tone-white flex items-center justify-center rounded-[22px] bg-ground p-6">
                  <div className="cr-art max-w-[230px]">
                    <span className="cr-art-blob bg-sky" />
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="cr-art-photo"
                      />
                    ) : (
                      <span className="cr-art-photo flex items-center justify-center bg-paper text-xs font-semibold text-ink/60">
                        No Foto
                      </span>
                    )}
                    <Sparks className="absolute -top-2 -right-3 h-8 w-8" color="var(--honey)" />
                    {showPrice && !unavailable && (
                      <span className="cr-sticker right-[-4%] bottom-[2%] px-4 py-2">
                        <span className="cr-display text-lg leading-none text-honey">
                          {formatStickerPrice(product.price)}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Product Details */}
                <div className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink/60">
                        {categoryName && <span>{categoryName}</span>}
                        {product.badge && (
                          <span className="rounded-full bg-honey px-2.5 py-0.5 text-[10px] text-ink">
                            {product.badge}
                          </span>
                        )}
                      </div>
                      <Dialog.Close
                        aria-label="Tutup detail produk"
                        className="cr-ibtn -mt-1 -mr-1 h-9 w-9 bg-ground text-ink hover:bg-honey"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Dialog.Close>
                    </div>

                    <Dialog.Title className="cr-display mt-3 text-2xl leading-[0.95] text-ink sm:text-3xl">
                      {product.name}
                    </Dialog.Title>

                    {showPrice && (
                      <p className="mt-2.5 text-xl font-bold tabular-nums text-leaf">
                        {product.price > 0 ? formatRupiah(product.price) : 'Konfirmasi via WA'}
                      </p>
                    )}

                    <Dialog.Description className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">
                      {product.description || 'Roti rumahan Warung Roti, dipanggang hangat setiap hari.'}
                    </Dialog.Description>
                  </div>

                  <div className="mt-6">
                    {unavailable ? (
                      <div className="flex h-11 items-center justify-center rounded-full bg-ground text-xs font-bold uppercase tracking-wider text-ink/60">
                        Stok Habis
                      </div>
                    ) : quantity === 0 ? (
                      <button
                        type="button"
                        onClick={onIncrement}
                        className="cbtn cbtn--leaf h-11 w-full text-sm"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah ke Pesanan</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-11 flex-1 items-center justify-between rounded-full bg-ink px-1.5 text-paper">
                          <button
                            type="button"
                            onClick={onDecrement}
                            aria-label={`Kurangi ${product.name}`}
                            className="cr-ibtn h-8 w-8 hover:bg-white/15"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="text-sm font-bold tabular-nums">{quantity} pcs</span>
                          <button
                            type="button"
                            onClick={onIncrement}
                            aria-label={`Tambah ${product.name}`}
                            className="cr-ibtn h-8 w-8 bg-honey text-ink"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <Dialog.Close asChild>
                          <button
                            type="button"
                            className="cbtn cbtn--honey h-11 px-5 text-sm"
                          >
                            Selesai
                          </button>
                        </Dialog.Close>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
