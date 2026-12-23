import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowUpRight, ImagePlus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { isSafeImageUrl, isValidWhatsAppNumber, normalizeWhatsAppNumber } from '../../lib/format';
import { deleteCatalogImage, uploadCatalogImage } from '../../lib/imageUpload';
import type { StoreSettings } from '../../types/database';

interface StoreSettingsFormProps {
  settings: StoreSettings;
  onReload: () => Promise<void>;
}

export function StoreSettingsForm({ settings, onReload }: StoreSettingsFormProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [storeName, setStoreName] = useState(settings.store_name);
  const [tagline, setTagline] = useState(settings.tagline);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsapp_number);
  const [whatsappGreeting, setWhatsappGreeting] = useState(settings.whatsapp_greeting);
  const [address, setAddress] = useState(settings.address);
  const [openingHours, setOpeningHours] = useState(settings.opening_hours);
  const [announcement, setAnnouncement] = useState(settings.announcement);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url);
  const [logoPath, setLogoPath] = useState<string | null>(settings.logo_path);
  const [isStoreOpen, setIsStoreOpen] = useState(settings.is_store_open);
  const [showPrices, setShowPrices] = useState(settings.show_prices);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStoreName(settings.store_name);
    setTagline(settings.tagline);
    setWhatsappNumber(settings.whatsapp_number);
    setWhatsappGreeting(settings.whatsapp_greeting);
    setAddress(settings.address);
    setOpeningHours(settings.opening_hours);
    setAnnouncement(settings.announcement);
    setLogoUrl(settings.logo_url);
    setLogoPath(settings.logo_path);
    setIsStoreOpen(settings.is_store_open);
    setShowPrices(settings.show_prices);
  }, [settings]);

  const normalizedPhone = normalizeWhatsAppNumber(whatsappNumber);
  const phoneValid = isValidWhatsAppNumber(normalizedPhone);
  const isDummyPhone = normalizedPhone === '6281234567890';

  async function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const uploaded = await uploadCatalogImage(file, 'brand', storeName || 'logo');
      setLogoUrl(uploaded.publicUrl);
      setLogoPath(uploaded.storagePath);
      toast.success('Logo diunggah. Klik "Simpan Pengaturan" untuk menerapkan.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengunggah logo.');
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!storeName.trim()) {
      toast.error('Nama toko wajib diisi.');
      return;
    }
    if (!phoneValid) {
      toast.error('Nomor WhatsApp tidak valid (gunakan 8–16 digit, mis. 6281234567890).');
      return;
    }
    if (!isSafeImageUrl(logoUrl)) {
      toast.error('URL logo tidak valid (gunakan path lokal /images/... atau URL HTTPS).');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('store_settings')
        .update({
          store_name: storeName.trim(),
          tagline: tagline.trim(),
          whatsapp_number: normalizedPhone,
          whatsapp_greeting: whatsappGreeting.trim(),
          address: address.trim(),
          opening_hours: openingHours.trim(),
          announcement: announcement.trim(),
          logo_url: logoUrl.trim() || '/images/logo-warung-roti.jpg',
          logo_path: logoPath,
          is_store_open: isStoreOpen,
          show_prices: showPrices,
        })
        .eq('id', 1);

      if (error) throw error;

      if (settings.logo_path && settings.logo_path !== logoPath) {
        await deleteCatalogImage(settings.logo_path);
      }

      await onReload();
      toast.success('Pengaturan toko disimpan.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {isDummyPhone && (
        <div className="rounded-[20px] bg-honey px-5 py-4 text-xs font-semibold leading-relaxed text-ink">
          Nomor WhatsApp masih data contoh (<span className="font-mono">6281234567890</span>). Ganti dengan nomor asli toko agar nota pelanggan langsung masuk ke WhatsApp-mu.
        </div>
      )}

      <div className="space-y-6 rounded-[26px] bg-paper p-6">
        {/* Identity */}
        <div className="flex flex-col gap-4 border-b border-ground pb-6 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[40%] bg-honey p-2.5">
            <img
              src={logoUrl || '/images/logo-warung-roti.jpg'}
              alt="Logo toko"
              className="h-full w-full object-contain mix-blend-multiply"
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold text-ink">Logo Toko</p>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleLogoChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingLogo}
              onClick={() => logoInputRef.current?.click()}
              className="cbtn h-10 px-4 text-xs disabled:opacity-60"
            >
              {uploadingLogo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{uploadingLogo ? 'Mengunggah...' : 'Ganti Logo'}</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="block text-xs font-bold text-ink">
              Nama Toko *
            </label>
            <input
              id="set-name"
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>

          <div>
            <label htmlFor="set-wa" className="block text-xs font-bold text-ink">
              Nomor WhatsApp Pemesanan *
            </label>
            <input
              id="set-wa"
              type="tel"
              required
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="081234567890"
              className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs">
              <span className={phoneValid ? 'text-[var(--ink-soft)]' : 'font-semibold text-red-700'}>
                {phoneValid ? `Format WA: ${normalizedPhone}` : 'Masukkan 8–16 digit angka'}
              </span>
              {phoneValid && (
                <a
                  href={`https://wa.me/${normalizedPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-leaf hover:underline"
                >
                  Tes Link WA
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="set-tagline" className="block text-xs font-bold text-ink">
            Tagline / Deskripsi Singkat
          </label>
          <textarea
            id="set-tagline"
            rows={2}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="mt-1.5 w-full rounded-[14px] bg-ground p-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-hours" className="block text-xs font-bold text-ink">
              Jam Buka
            </label>
            <input
              id="set-hours"
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>

          <div>
            <label htmlFor="set-greeting" className="block text-xs font-bold text-ink">
              Kalimat Pembuka Pesan WA
            </label>
            <input
              id="set-greeting"
              type="text"
              value={whatsappGreeting}
              onChange={(e) => setWhatsappGreeting(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-address" className="block text-xs font-bold text-ink">
              Alamat Toko
            </label>
            <input
              id="set-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>

          <div>
            <label htmlFor="set-announcement" className="block text-xs font-bold text-ink">
              Info Promo / Pengumuman (Opsional)
            </label>
            <input
              id="set-announcement"
              type="text"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[14px] bg-ground px-3.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 rounded-[18px] bg-ground px-4 py-3.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={isStoreOpen}
              onChange={(e) => setIsStoreOpen(e.target.checked)}
              className="h-4 w-4 accent-leaf"
            />
            <span>Status Toko Buka</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={showPrices}
              onChange={(e) => setShowPrices(e.target.checked)}
              className="h-4 w-4 accent-leaf"
            />
            <span>Tampilkan Harga di Katalog</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploadingLogo || !phoneValid}
            className="cbtn cbtn--leaf h-11 px-6 text-sm disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
