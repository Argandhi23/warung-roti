import { useEffect, useState } from 'react';
import { Drawer } from 'vaul';
import { ArrowUpRight, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import { buildWhatsAppOrderUrl, formatRupiah } from '../../lib/format';
import { SmartImage } from '../SmartImage';
import type { ResolvedCartItem, StoreSettings } from '../../types/database';

interface CartDrawerProps {
  open: boolean;
  items: ResolvedCartItem[];
  totalCount: number;
  totalPrice: number;
  settings: StoreSettings;
  onClose: () => void;
  onIncrement: (productId: number) => void;
  onDecrement: (productId: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
}

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 640px)').matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return desktop;
}

export function CartDrawer({
  open,
  items,
  totalCount,
  totalPrice,
  settings,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
}: CartDrawerProps) {
  const isDesktop = useIsDesktop();
  const [customerName, setCustomerName] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  const whatsappUrl = buildWhatsAppOrderUrl({
    settings,
    items,
    customerName,
    customerNote,
  });

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      direction={isDesktop ? 'right' : 'bottom'}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[2px]" />
        <Drawer.Content
          aria-describedby={undefined}
          className={
            isDesktop
              ? 'fixed top-0 right-0 bottom-0 z-50 flex w-[min(430px,100vw)] flex-col overflow-hidden rounded-l-[28px] bg-ground shadow-2xl focus:outline-none'
              : 'fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] flex-col overflow-hidden rounded-t-[28px] bg-ground shadow-2xl focus:outline-none'
          }
        >
          {!isDesktop && (
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-ink/20" />
          )}

          {/* Header */}
          <div className="flex items-center justify-between bg-honey px-6 py-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/75 tabular-nums">
                Nota Pesanan · {totalCount} pcs
              </p>
              <Drawer.Title className="cr-display mt-0.5 text-2xl text-ink">
                {settings.store_name}
              </Drawer.Title>
            </div>
            <Drawer.Close
              aria-label="Tutup keranjang"
              className="cr-ibtn h-10 w-10 bg-paper text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Drawer.Close>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-[22px] bg-paper p-8 text-center">
                <p className="cr-display text-2xl text-ink">Keranjang kosong</p>
                <p className="mt-2 max-w-xs text-sm text-[var(--ink-soft)]">
                  Pilih roti manis atau gurih favoritmu di katalog, lalu kirim rekap pesanan langsung ke WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="cbtn cbtn--leaf mt-6"
                >
                  Pilih Roti Sekarang
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {!settings.is_store_open && (
                  <div className="rounded-[18px] bg-tangerine/25 px-4 py-3 text-xs font-medium leading-relaxed text-ink">
                    Toko sedang tutup. Kamu tetap bisa kirim pesanan ini ke WhatsApp untuk pre-order berikutnya.
                  </div>
                )}

                <ul className="space-y-2.5">
                  {items.map(({ product, quantity, subtotal }) => (
                    <li
                      key={product.id}
                      className="flex items-center gap-3.5 rounded-[20px] bg-paper p-3.5"
                    >
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[40%] bg-sky p-1">
                        <SmartImage
                          src={product.image_url}
                          alt={product.name}
                          thumb
                          width={56}
                          height={56}
                          className="h-full w-full rounded-full object-cover"
                        />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-bold text-ink">{product.name}</p>
                          {settings.show_prices && product.price > 0 && (
                            <span className="shrink-0 text-xs font-bold tabular-nums text-leaf">
                              {formatRupiah(subtotal)}
                            </span>
                          )}
                        </div>
                        {settings.show_prices && product.price > 0 && (
                          <p className="text-[11px] tabular-nums text-[var(--ink-soft)]">
                            {formatRupiah(product.price)} / pcs
                          </p>
                        )}

                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-full bg-ground p-0.5">
                            <button
                              type="button"
                              onClick={() => onDecrement(product.id)}
                              aria-label={`Kurangi ${product.name}`}
                              className="cr-ibtn h-7 w-7 text-ink hover:bg-paper"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="min-w-[2.5ch] text-center text-xs font-bold tabular-nums text-ink">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onIncrement(product.id)}
                              aria-label={`Tambah ${product.name}`}
                              className="cr-ibtn h-7 w-7 bg-ink text-paper"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemove(product.id)}
                            aria-label={`Hapus ${product.name}`}
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-ink/55 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Optional Customer Info */}
                <div className="space-y-3 rounded-[20px] bg-paper p-4">
                  <div>
                    <label
                      htmlFor="cart-customer-name"
                      className="block text-xs font-bold text-ink"
                    >
                      Nama Pemesan <span className="font-normal text-ink/55">(opsional)</span>
                    </label>
                    <input
                      id="cart-customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Ibu Sari"
                      maxLength={80}
                      className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cart-customer-note"
                      className="block text-xs font-bold text-ink"
                    >
                      Catatan <span className="font-normal text-ink/55">(opsional)</span>
                    </label>
                    <textarea
                      id="cart-customer-note"
                      rows={2}
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder="Mis. Roti Selai rasa pandan, ambil jam 16.00"
                      maxLength={240}
                      className="mt-1.5 w-full resize-none rounded-[14px] bg-ground p-3.5 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer CTA */}
          {items.length > 0 && (
            <div className="bg-paper px-5 py-4 shadow-[0_-8px_24px_rgba(10,19,23,0.06)]">
              {settings.show_prices && totalPrice > 0 && (
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink/60">
                    Estimasi Total
                  </span>
                  <span className="text-xl font-extrabold tabular-nums text-ink">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              )}

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cbtn cbtn--leaf h-12 w-full text-sm"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Pesan via WhatsApp</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={onClear}
                className="mt-2.5 block w-full py-1 text-center text-xs font-semibold text-ink/55 hover:text-ink"
              >
                Kosongkan Pesanan
              </button>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
