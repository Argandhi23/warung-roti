import type { ResolvedCartItem, StoreSettings } from '../types/database';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return idrFormatter.format(amount).replace(/\u00a0/g, ' ');
}

/**
 * Compact sticker price format for chunky Climate Crisis stickers (e.g. 6000 -> "6K", 7500 -> "7,5K").
 */
export function formatStickerPrice(amount: number): string {
  if (amount <= 0) return 'WA';
  if (amount >= 1000) {
    const thousands = amount / 1000;
    const formatted = Number.isInteger(thousands)
      ? String(thousands)
      : thousands.toFixed(1).replace('.', ',');
    return `${formatted}K`;
  }
  return String(amount);
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  return cleaned || `item-${Date.now()}`;
}

/**
 * Normalizes Indonesian WhatsApp input into international digits (e.g. 0812... -> 62812...).
 */
export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidWhatsAppNumber(digits: string): boolean {
  return /^[0-9]{8,16}$/.test(digits);
}

export function formatPhoneDisplay(raw: string): string {
  const clean = normalizeWhatsAppNumber(raw);
  if (!clean) return '-';
  if (clean.startsWith('62') && clean.length >= 10) {
    const rest = clean.slice(2);
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return `+${clean}`;
}

export function buildWhatsAppOrderUrl(params: {
  settings: StoreSettings;
  items: ResolvedCartItem[];
  customerName?: string;
  customerNote?: string;
}): string {
  const { settings, items, customerName, customerNote } = params;
  const phone = normalizeWhatsAppNumber(settings.whatsapp_number);
  const greeting =
    settings.whatsapp_greeting.trim() || `Halo ${settings.store_name}, saya mau pesan:`;

  const lines: string[] = [greeting, ''];

  items.forEach((item, index) => {
    const priceSuffix =
      settings.show_prices && item.product.price > 0
        ? ` — ${formatRupiah(item.subtotal)}`
        : '';
    lines.push(`${index + 1}. ${item.product.name} x${item.quantity}${priceSuffix}`);
  });

  if (settings.show_prices) {
    const total = items.reduce((sum, item) => sum + item.subtotal, 0);
    if (total > 0) {
      lines.push('');
      lines.push(`Estimasi Total: ${formatRupiah(total)}`);
    }
  }

  const trimmedName = customerName?.trim();
  const trimmedNote = customerNote?.trim();

  if (trimmedName || trimmedNote) {
    lines.push('');
  }
  if (trimmedName) {
    lines.push(`Nama: ${trimmedName}`);
  }
  if (trimmedNote) {
    lines.push(`Catatan: ${trimmedNote}`);
  }

  const message = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${phone}?text=${message}`;
}

export function buildWhatsAppDirectUrl(settings: StoreSettings, customText?: string): string {
  const phone = normalizeWhatsAppNumber(settings.whatsapp_number);
  const text = encodeURIComponent(
    customText ?? `Halo ${settings.store_name}, saya mau tanya tentang katalog roti.`,
  );
  return `https://wa.me/${phone}?text=${text}`;
}
