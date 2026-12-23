import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ArrowUp } from 'lucide-react';
import { buildWhatsAppDirectUrl } from '../../lib/format';
import { scrollToHash, scrollToTop } from '../../hooks/useLenisScroll';
import { navigate } from '../../lib/router';
import type { StoreSettings } from '../../types/database';

gsap.registerPlugin(ScrollTrigger, SplitText);

interface FooterProps {
  settings: StoreSettings;
  onOpenCart: () => void;
}

export function Footer({ settings, onOpenCart }: FooterProps) {
  const footRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = footRef.current;
    const wordEl = wordRef.current;
    if (!root || !wordEl) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let ctx: gsap.Context | null = null;
    let split: SplitText | null = null;

    void document.fonts.ready.then(() => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        // Exact Crumbo Footer wordmark drop + squash-and-stretch elastic bounce!
        split = SplitText.create(wordEl, { type: 'chars' });
        gsap.set(split.chars, { yPercent: -170, transformOrigin: '50% 100%' });

        gsap.to(split.chars, {
          keyframes: [
            { yPercent: 0, scaleY: 1.18, scaleX: 0.9, duration: 0.42, ease: 'power2.in' },
            { scaleY: 0.72, scaleX: 1.16, duration: 0.12, ease: 'power1.out' },
            { scaleY: 1, scaleX: 1, duration: 0.7, ease: 'elastic.out(1, 0.35)' },
          ],
          stagger: 0.08,
          scrollTrigger: {
            trigger: '.foot-word-box',
            start: 'top 88%',
            once: true,
          },
        });
      }, root);
    });

    return () => {
      cancelled = true;
      split?.revert();
      ctx?.revert();
    };
  }, [settings.store_name]);

  return (
    <footer ref={footRef} className="px-[var(--edge)] pb-8">
      <div className="mx-auto max-w-[1440px] space-y-[var(--gap)]">
        {/* Crumbo Signature Giant Dark-Green Wordmark Card with squash-and-stretch letter drop */}
        <div className="foot-word-box cr-fit-box flex items-center justify-center overflow-clip rounded-[var(--r-tile)] bg-leaf px-4 py-7 text-center sm:px-8 sm:py-10">
          <span
            ref={wordRef}
            className="cr-display block w-full whitespace-nowrap text-[clamp(36px,12cqi,164px)] leading-[0.9] tracking-[-0.04em] text-honey"
          >
            {settings.store_name}
          </span>
        </div>

        {/* 4 Equal Bento Footer Tiles */}
        <div className="grid grid-cols-1 gap-[var(--gap)] sm:grid-cols-2 lg:grid-cols-4">
          <div className="cr-tile tone-sky flex flex-col justify-between bg-sky">
            <p className="cr-hand text-xl text-ink sm:text-2xl">
              Roti hangat rumahan, dipanggang setiap pagi.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={scrollToTop}
                className="cr-lnk text-sm text-ink"
              >
                <span>Kembali ke atas</span>
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="cr-tile tone-white flex flex-col justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-ink/55">
              Kunjungi
            </p>
            <div className="mt-4 space-y-1.5 text-sm font-medium text-ink">
              <p>{settings.address}</p>
              <p className="text-[var(--ink-soft)]">{settings.opening_hours}</p>
            </div>
          </div>

          <div className="cr-tile tone-white flex flex-col justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-ink/55">
              Akses Cepat
            </p>
            <div className="mt-4 flex flex-col items-start gap-2.5 text-sm">
              <a
                href="#menu"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToHash('#menu');
                }}
                className="cr-lnk text-ink"
              >
                Katalog Menu
              </a>
              <a
                href={buildWhatsAppDirectUrl(settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="cr-lnk text-ink"
              >
                Chat WhatsApp
              </a>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="cr-lnk text-ink/75 hover:text-ink"
              >
                Panel Admin
              </button>
            </div>
          </div>

          <div className="cr-tile tone-honey flex flex-col justify-between bg-honey">
            <p className="text-xs font-bold uppercase tracking-wider text-ink/70">
              Pesan Sekarang
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={onOpenCart}
                className="cbtn h-12 w-full text-sm"
              >
                Buka Nota Pesanan
              </button>
            </div>
          </div>
        </div>

        {/* Legal Strip */}
        <div className="flex flex-col items-center justify-between gap-2 px-2 pt-3 text-xs text-[var(--ink-soft)] sm:flex-row">
          <p>© {new Date().getFullYear()} {settings.store_name}.</p>
          <p>Dipanggang hangat dengan mentega, tepung, dan semangat pagi.</p>
        </div>
      </div>
    </footer>
  );
}
