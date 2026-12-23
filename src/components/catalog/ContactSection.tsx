import { useEffect, useRef, useState, type FormEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { buildWhatsAppDirectUrl, formatPhoneDisplay } from '../../lib/format';
import { SmartImage } from '../SmartImage';
import { Sparks } from '../crumbo/Sparks';
import type { StoreSettings } from '../../types/database';

gsap.registerPlugin(ScrollTrigger);

interface ContactSectionProps {
  settings: StoreSettings;
}

export function ContactSection({ settings }: ContactSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLElement>(null);
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const root = sectionRef.current;
    const card = cardRef.current;
    const photo = photoRef.current;
    if (!root || !card) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // Exact Crumbo scroll-scrubbed [data-grow]:
      // Card unfolds from inset(18% 30% 18% 30% round 40%) -> inset(0% 0% 0% 0% round 0%)
      // while storefront photo springs in from rotation: -24, scale: 0.6 -> rotation: 0, scale: 1!
      const cardState = { p: 0 };
      const applyCardClip = () => {
        if (cardState.p >= 0.999) {
          card.style.clipPath = '';
          return;
        }
        const t = 1 - cardState.p;
        card.style.clipPath = `inset(${(18 * t).toFixed(2)}% ${(30 * t).toFixed(2)}% round ${(40 * t).toFixed(2)}%)`;
      };
      applyCardClip();

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: card,
          start: 'top 96%',
          end: 'top 45%',
          scrub: true,
        },
      });

      tl.to(
        cardState,
        {
          p: 1,
          ease: 'power2.out',
          duration: 1,
          onUpdate: applyCardClip,
        },
        0,
      );

      if (photo) {
        tl.fromTo(
          photo,
          { rotation: -24, scale: 0.6 },
          { rotation: 0, scale: 1, ease: 'back.out(1.4)', duration: 1 },
          0,
        );
      }
    }, root);

    return () => {
      card.style.clipPath = '';
      ctx.revert();
    };
  }, []);

  function handlePreOrderSubmit(e: FormEvent) {
    e.preventDefault();
    const lines = [
      `Halo ${settings.store_name}, saya mau pre-order / tanya pesanan:`,
      '',
      name.trim() ? `Nama: ${name.trim()}` : null,
      occasion.trim() ? `Keperluan / Jumlah: ${occasion.trim()}` : null,
      message.trim() ? `Pesanan: ${message.trim()}` : null,
    ].filter(Boolean);

    const url = buildWhatsAppDirectUrl(settings, lines.join('\n'));
    window.open(url, '_blank', 'noopener,noreferrer');
    setSent(true);
    toast.success('Mengarahkan ke WhatsApp Warung Roti...');
  }

  const directWa = buildWhatsAppDirectUrl(settings);

  return (
    <section id="kontak" ref={sectionRef} className="px-[var(--edge)] pb-[var(--sec-space)]">
      <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-[var(--gap)] lg:grid-cols-12">
        {/* Left Tangerine Visit Card (Exact Crumbo scroll-scrubbed [data-grow]) */}
        <div
          ref={cardRef}
          className="contact-grow-card cr-tile tone-tangerine relative flex flex-col justify-between overflow-hidden bg-tangerine lg:col-span-7"
        >
          <div className="relative flex items-start justify-between gap-4">
            <h2 className="cr-h2 relative z-10 max-w-[60%] text-[clamp(34px,9vw,74px)] leading-[0.88] text-paper sm:text-[clamp(36px,5.2vw,74px)]">
              Mampir
              <br />
              yuk!
            </h2>

            <figure
              ref={photoRef}
              className="contact-store-photo relative w-[34%] max-w-[208px] shrink-0 aspect-[0.84]"
            >
              <SmartImage
                src="/images/editorial/storefront.jpg"
                alt={`Toko ${settings.store_name}`}
                className="h-full w-full rotate-[6deg] rounded-[40%] object-cover shadow-[0_18px_36px_-14px_rgba(10,19,23,0.3)]"
              />
              <Sparks
                className="absolute -top-[10%] -left-[22%] h-7 w-7 -rotate-[20deg] sm:h-9 sm:w-9"
                color="#ffffff"
              />
            </figure>
          </div>

          <dl className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">
                Alamat
              </dt>
              <dd className="mt-1 text-sm font-medium leading-snug text-ink">
                {settings.address}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">
                Jam Buka
              </dt>
              <dd className="mt-1 text-sm font-medium leading-snug text-ink">
                {settings.opening_hours}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink/70">
                WhatsApp
              </dt>
              <dd className="mt-1">
                <a
                  href={directWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cr-lnk text-sm font-semibold text-ink"
                >
                  {formatPhoneDisplay(settings.whatsapp_number)}
                </a>
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <a
              href={directWa}
              target="_blank"
              rel="noopener noreferrer"
              className="cbtn flex-1 justify-center px-4 py-3.5 text-center sm:flex-initial sm:px-6 sm:py-4"
            >
              <span className="cr-display text-xs tracking-normal sm:text-base sm:tracking-wide">
                CHAT WHATSAPP
              </span>
            </a>
            <a
              href={directWa}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka chat WhatsApp"
              className="cr-ibtn h-12 w-12 shrink-0 bg-honey text-ink sm:h-13 sm:w-13"
            >
              <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Right White Quick Pre-Order Form -> Direct WhatsApp */}
        <form
          onSubmit={handlePreOrderSubmit}
          className="cr-tile tone-white flex flex-col justify-between lg:col-span-5"
        >
          <div>
            <h3 className="cr-display text-[clamp(24px,3vw,36px)] text-ink">
              Pre-order WA
            </h3>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="po-name" className="block text-xs font-bold text-ink">
                  Nama kamu
                </label>
                <input
                  id="po-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSent(false);
                  }}
                  placeholder="Contoh: Ibu Sari"
                  className="mt-1.5 h-12 w-full rounded-[18px] bg-ground px-4 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                />
              </div>

              <div>
                <label htmlFor="po-occasion" className="block text-xs font-bold text-ink">
                  Jumlah / Untuk acara (opsional)
                </label>
                <input
                  id="po-occasion"
                  type="text"
                  value={occasion}
                  onChange={(e) => {
                    setOccasion(e.target.value);
                    setSent(false);
                  }}
                  placeholder="Mis. 30 box arisan, ambil Minggu jam 08.00"
                  className="mt-1.5 h-12 w-full rounded-[18px] bg-ground px-4 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                />
              </div>

              <div>
                <label htmlFor="po-msg" className="block text-xs font-bold text-ink">
                  Roti apa yang ingin dipesan?
                </label>
                <textarea
                  id="po-msg"
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setSent(false);
                  }}
                  placeholder="Mis. Roti Susu Keju 15, Konde Coklat 15, Sosis Cup 10..."
                  className="mt-1.5 w-full resize-none rounded-[18px] bg-ground p-4 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="submit"
              className={`cbtn h-12 w-full text-sm sm:w-auto sm:px-7 ${
                sent ? 'cbtn--sent' : 'cbtn--leaf'
              }`}
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{sent ? 'WhatsApp terbuka! Terima kasih' : 'Kirim Pre-Order ke WA'}</span>
            </button>
            <p className="mt-2.5 text-xs text-[var(--ink-soft)]">
              Langsung terhubung ke WhatsApp admin, balasan cepat selama jam operasional.
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
