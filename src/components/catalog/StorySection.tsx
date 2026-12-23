import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { SmartImage } from '../SmartImage';
import type { StoreSettings } from '../../types/database';

gsap.registerPlugin(ScrollTrigger, SplitText);

interface StorySectionProps {
  settings: StoreSettings;
  totalProducts: number;
}

export function StorySection({ settings, totalProducts }: StorySectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    const textEl = textRef.current;
    if (!root || !textEl) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let ctx: gsap.Context | null = null;
    let split: SplitText | null = null;

    void document.fonts.ready.then(() => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        // Exact Crumbo SplitText masked line-by-line slide-up (yPercent: 108 -> 0, dur 1, stagger 0.09)
        split = SplitText.create(textEl, {
          type: 'lines',
          mask: 'lines',
        });

        const inls = gsap.utils.toArray<HTMLElement>('.cr-inl', textEl);
        gsap.set(inls, { scale: 0, rotation: -30 });

        const lineTl = gsap.timeline({
          scrollTrigger: {
            trigger: textEl,
            start: 'top 88%',
            once: true,
          },
        });

        lineTl.from(split.lines, {
          yPercent: 108,
          duration: 1,
          stagger: 0.09,
          ease: 'power3.out',
        });

        // Exact Crumbo inline photo pill bounce-pop (scale: 0, rot: -30 -> scale: 1, -5/+6, back.out(2.2))
        if (inls.length > 0) {
          lineTl.fromTo(
            inls,
            { scale: 0, rotation: -30 },
            {
              scale: 1,
              rotation: (_i, el: Element) => (el.classList.contains('inl-r') ? 6 : -5),
              duration: 0.7,
              ease: 'back.out(2.2)',
              stagger: 0.22,
            },
            0.55,
          );
        }

        // Exact Crumbo [data-reveal] on signature
        gsap.fromTo(
          '.story-sign',
          { y: 44, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '.story-sign',
              start: 'top 90%',
              once: true,
            },
          },
        );

        // Exact Crumbo [data-pop] on fact cards
        gsap.fromTo(
          '.story-fact-card',
          { y: 50, scale: 0.9, autoAlpha: 0 },
          {
            y: 0,
            scale: 1,
            autoAlpha: 1,
            duration: 0.8,
            stagger: 0.09,
            ease: 'back.out(1.5)',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: '.story-facts-grid',
              start: 'top 88%',
              once: true,
            },
          },
        );
      }, root);
    });

    return () => {
      cancelled = true;
      split?.revert();
      ctx?.revert();
    };
  }, []);

  const facts = [
    {
      fig: `${totalProducts > 0 ? totalProducts : 14}+`,
      label: 'Varian roti manis & gurih siap pilih setiap hari',
    },
    {
      fig: '100%',
      label: 'Dipanggang segar harian tanpa bahan pengawet',
    },
    {
      fig: '07:00',
      label: settings.opening_hours || 'Buka setiap pagi dari jam tujuh',
    },
    {
      fig: '1 KLIK',
      label: 'Pilih di katalog lalu kirim rekap langsung ke WhatsApp',
    },
  ];

  return (
    <section
      id="cerita"
      ref={sectionRef}
      className="relative z-10 bg-honey px-[var(--edge)] py-[clamp(64px,8.5vw,124px)]"
    >
      <div className="mx-auto max-w-[1360px]">
        <p
          ref={textRef}
          className="max-w-[24ch] text-[clamp(26px,4.5vw,66px)] font-semibold leading-[1.12] tracking-[-0.028em] text-ink"
        >
          Kami uleni tiap pagi
          <span className="cr-inl -rotate-[5deg]">
            <SmartImage
              src="/images/editorial/gallery-dough.jpg"
              alt="Menguleni adonan roti segar"
              className="h-full w-full object-cover"
            />
          </span>
          , panggang hangat tanpa pengawet, dan sajikan lembut
          <span className="cr-inl inl-r rotate-[6deg]">
            <SmartImage
              src="/images/editorial/gallery-butter.jpg"
              alt="Olesan mentega hangat di atas roti"
              className="h-full w-full object-cover"
            />
          </span>
          — wangi mentega dan ramah di kantong.
        </p>

        <p className="story-sign cr-hand mt-5 inline-block -rotate-2 text-lg text-ink sm:text-xl">
          — Dapur {settings.store_name}
        </p>

        <div className="story-facts-grid mt-12 grid grid-cols-1 gap-[var(--gap)] sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact) => (
            <div
              key={fact.fig}
              className="story-fact-card cr-tile tone-white flex flex-row items-center gap-4 sm:flex-col sm:items-start sm:justify-between sm:gap-6"
            >
              <span className="cr-display shrink-0 text-[clamp(30px,3.6vw,50px)] text-ink">
                {fact.fig}
              </span>
              <p className="text-xs leading-relaxed text-[var(--ink-soft)] sm:text-sm">
                {fact.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
