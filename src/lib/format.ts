import type { ResolvedCartItem, StoreSettings } from '../types/database';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return idrFormatter.format(amount).replace(/\u00a0/g, ' ');
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return '0%';
  return `${(ratio * 100).toFixed(1).replace('.', ',')}%`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDateId(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function generateRecordCode(saleDate: string): string {
  const compact = saleDate.replace(/-/g, '').slice(0, 8) || getTodayIsoDate().replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `WR-${compact}-${rand}`;
}

/**
 * Compact sticker price format for Bricolage Grotesque stickers (e.g. 6000 -> "6K", 7500 -> "7,5K").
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

/**
 * Validates that an image URL is either a safe local path (/images/...) or an HTTPS URL.
 * Rejects javascript:, data:text/html, or malformed schemes.
 */
export function isSafeImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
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
