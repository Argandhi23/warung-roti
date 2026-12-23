import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Minus, Plus } from 'lucide-react';
import { formatRupiah, formatStickerPrice } from '../../lib/format';
import { scrollToHash } from '../../hooks/useLenisScroll';
import { useInView } from '../../hooks/useInView';
import { SmartImage } from '../SmartImage';
import { CurvedArrow, Sparks } from '../crumbo/Sparks';
import type { Product, StoreSettings } from '../../types/database';

gsap.registerPlugin(ScrollTrigger);

interface HeroBannerProps {
  settings: StoreSettings;
  products: Product[];
  featuredProduct: Product | null;
  featuredQty: number;
  onIncrementFeatured: () => void;
  onDecrementFeatured: () => void;
  onInspectProduct: (product: Product) => void;
  onOpenCart: () => void;
  cartCount: number;
}

export function HeroBanner({
  settings,
  products,
  featuredProduct,
  featuredQty,
  onIncrementFeatured,
  onDecrementFeatured,
  onInspectProduct,
  onOpenCart,
  cartCount,
}: HeroBannerProps) {
  const heroRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mainCardRef = useRef<HTMLDivElement>(null);
  const mainArtRef = useRef<HTMLDivElement>(null);
  const inView = useInView(heroRef);

  const minPrice = useMemo(() => {
    const priced = products.filter((p) => p.price > 0).map((p) => p.price);
    return priced.length > 0 ? Math.min(...priced) : 5000;
  }, [products]);

  const topPicks = useMemo(() => products.slice(0, 4), [products]);

  // Exact Crumbo Hero scroll choreography — runs on BOTH Desktop AND Mobile!
  // Uses Crumbo's dynamic --stick offset (Math.min(0, innerHeight - stage.offsetHeight)) so on mobile
  // the full 2-column bento grid scrolls into view first, THEN sticks at top: -topOffset and plays
  // the exact honey flood, radial tile blast, bread zoom-to-center, spark grow, sticker spin & headline split!
  useEffect(() => {
    const root = heroRef.current;
    const stage = stageRef.current;
    const mainCard = mainCardRef.current;
    const mainArt = mainArtRef.current;
    if (!root || !stage || !mainCard || !mainArt) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      let ctx: gsap.Context | null = null;
      let rafId = 0;
      let lastWidth = window.innerWidth;

      const buildTimeline = () => {
        ctx?.revert();
        ctx = gsap.context(() => {
          const vh = window.innerHeight;
          const stageRect = stage.getBoundingClientRect();
          const sw = stage.offsetWidth || stageRect.width;
          const sh = stage.offsetHeight || stageRect.height;

          // Exact Crumbo --stick & g.top offset (0 on desktop, >0 when mobile stage is taller than viewport)
          const topOffset = Math.max(0, sh - vh);
          stage.style.setProperty('--stick', `${-topOffset}px`);

          const relRect = (el: Element) => {
            const r = el.getBoundingClientRect();
            return {
              x: r.left - stageRect.left,
              y: r.top - stageRect.top,
              w: r.width,
              h: r.height,
            };
          };

          const m = relRect(mainCard);
          const tileRadius = parseFloat(window.getComputedStyle(mainCard).borderTopLeftRadius) || 24;

          // Activate flood layer seamlessly underneath .area-main across ALL viewports
          gsap.set('.hero-flood', { display: 'block' });
          gsap.set(mainCard, { backgroundColor: 'transparent' });

          // Exact Crumbo radial explosion vectors for the 4 outer tiles from center of .area-main
          const cx = m.x + m.w / 2;
          const cy = m.y + m.h / 2;
          const far = Math.max(sw, vh) * 0.75;
          const otherTiles = gsap.utils.toArray<HTMLElement>('.hero-outer-tile');
          const otherVectors = otherTiles.map((tile) => {
            const o = relRect(tile);
            const dx = o.x + o.w / 2 - cx;
            const dy = o.y + o.h / 2 - cy;
            const d = Math.hypot(dx, dy) || 1;
            return {
              x: (dx / d) * far,
              y: (dy / d) * far,
              r: dx >= 0 ? 14 : -14,
            };
          });

          const isNarrowMobile = sw < 700;

          // Exact Crumbo centered bread zoom (capped cleanly on narrow phones so the spinning sticker stays 100% inside viewport!)
          const artBox = relRect(mainArt);
          const artTarget = {
            x: sw / 2 - (artBox.x + artBox.w / 2),
            y: topOffset + vh / 2 - (artBox.y + artBox.h / 2),
            s: isNarrowMobile
              ? Math.min(1.42, (vh * 0.56) / (artBox.h || 1))
              : Math.min(1.7, (vh * 0.62) / (artBox.h || 1)),
          };

          // Exact Crumbo headline split targets (relative to visible viewport vertical center!)
          const lines = gsap.utils.toArray<HTMLElement>('.hero-title-line');
          const lineTargets = lines.map((ln, idx) => {
            const o = relRect(ln);
            return idx % 2 === 0
              ? { x: -(o.x + o.w * 0.42), y: topOffset + vh * 0.5 - o.h * 1.05 - o.y }
              : { x: sw - o.w * 0.58 - o.x, y: topOffset + vh * 0.5 + o.h * 0.05 - o.y };
          });

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: root,
              start: () => `top+=${topOffset} top`,
              end: 'bottom bottom',
              scrub: true,
              invalidateOnRefresh: false,
            },
          });

          // 1. Honey flood expanding seamlessly via numeric interpolation (immune to Chromium inset shorthand snap!)
          const floodEl = root.querySelector<HTMLElement>('.hero-flood');
          const floodRight = Math.max(0, sw - m.x - m.w);
          const floodBottom = Math.max(0, sh - m.y - m.h);
          const floodState = { p: 0 };
          const applyFloodClip = () => {
            if (!floodEl) return;
            const t = 1 - floodState.p;
            const curTop = topOffset + (m.y - topOffset) * t;
            const curRight = floodRight * t;
            const curBottom = floodBottom * t;
            const curLeft = m.x * t;
            const curR = tileRadius * t;
            floodEl.style.clipPath = `inset(${curTop.toFixed(2)}px ${curRight.toFixed(2)}px ${curBottom.toFixed(2)}px ${curLeft.toFixed(2)}px round ${curR.toFixed(2)}px)`;
          };
          applyFloodClip();

          tl.to(
            floodState,
            {
              p: 1,
              ease: 'power2.inOut',
              duration: 1,
              onUpdate: applyFloodClip,
            },
            0,
          );

          // 2. Outer 4 bento tiles accelerate radially outward (exact Crumbo power2.in, dur 0.85)
          otherTiles.forEach((tile, i) => {
            tl.to(
              tile,
              {
                x: otherVectors[i].x,
                y: otherVectors[i].y,
                rotation: otherVectors[i].r,
                ease: 'power2.in',
                duration: 0.85,
              },
              0,
            );
          });

          // 3. Tagline & CTA buttons drop & fade out early (exact Crumbo power1.in, dur 0.35)
          tl.to(
            '.hero-main-foot',
            { y: 60, autoAlpha: 0, ease: 'power1.in', duration: 0.35 },
            0,
          );

          // 4. Tilted bread oval glides smoothly to visible viewport dead-center & zooms (power2.inOut, dur 1)
          tl.to(
            mainArt,
            {
              x: artTarget.x,
              y: artTarget.y,
              scale: artTarget.s,
              ease: 'power2.inOut',
              duration: 1,
            },
            0,
          );

          // 5. Green price sticker spins full +360deg (-8deg -> 352deg) & nudges inward on narrow phones so it never clips
          tl.fromTo(
            '.hero-sticker',
            { x: 0, rotation: -8, scale: 1 },
            {
              x: isNarrowMobile ? 22 : 0,
              rotation: 352,
              scale: 0.9,
              ease: 'power2.inOut',
              duration: 1,
            },
            0,
          );

          // 6. White spark inside mainArt expands 1.6x & swings on scroll (exact Crumbo!)
          tl.fromTo(
            '.hero-spark',
            { rotation: isNarrowMobile ? 20 : -24, scale: 1 },
            { rotation: -60, scale: 1.6, ease: 'power1.inOut', duration: 1 },
            0,
          );

          // 7. Headline lines glide symmetrically left/right BEHIND the bread (t=0.05, power2.inOut, dur 0.95)
          lines.forEach((ln, i) => {
            tl.to(
              ln,
              {
                x: lineTargets[i].x,
                y: lineTargets[i].y,
                ease: 'power2.inOut',
                duration: 0.95,
              },
              0.05,
            );
          });
        }, root);
      };

      const startBuild = () => {
        rafId = window.requestAnimationFrame(buildTimeline);
      };

      if (document.fonts && document.fonts.status !== 'loaded') {
        void document.fonts.ready.then(startBuild);
      } else {
        startBuild();
      }

      let resizeTimer = 0;
      const onResize = () => {
        // Ignore minor mobile URL-bar height-only jiggles; rebuild only on actual width change or desktop height change
        const nextWidth = window.innerWidth;
        const widthChanged = Math.abs(nextWidth - lastWidth) > 2;
        if (!widthChanged && nextWidth < 1100) return;
        lastWidth = nextWidth;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(buildTimeline, 180);
      };
      window.addEventListener('resize', onResize);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(resizeTimer);
        window.removeEventListener('resize', onResize);
        stage.style.removeProperty('--stick');
        const floodEl = root.querySelector<HTMLElement>('.hero-flood');
        if (floodEl) floodEl.style.clipPath = '';
        ctx?.revert();
      };
    });

    return () => mm.revert();
  }, [featuredProduct?.id]);

  return (
    <section id="top" ref={heroRef} className={`relative ${inView ? 'is-inview' : ''}`}>
      <div
        ref={stageRef}
        className="cr-sticky-stage overflow-hidden px-[var(--edge)] pt-[calc(var(--head-h)+var(--gap)*2)] pb-[var(--gap)] min-[1100px]:h-[100svh]"
      >
        {/* Seamless honey flood layer (z-[2]): spans .area-main -> full visible viewport on BOTH desktop & mobile */}
        <div
          aria-hidden="true"
          className="hero-flood pointer-events-none absolute inset-0 z-[2] hidden bg-honey"
        />

        <div className="hero-board relative mx-auto max-w-[1440px]">
          {/* 1. Tall Left Featured Product Tile (z-[1]) */}
          <div className="hero-outer-tile area-feature cr-card tone-white cr-tile relative z-[1] flex flex-col justify-between transition-colors duration-300 hover:bg-[#edf6fa]">
            {featuredProduct ? (
              <>
                <div className="flex items-start justify-center sm:justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectProduct(featuredProduct)}
                    className="cr-display text-center text-[clamp(18px,2.2vw,30px)] leading-[1.02] text-ink transition-colors hover:text-leaf sm:text-left"
                  >
                    {featuredProduct.name}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectProduct(featuredProduct)}
                  aria-label={`Lihat detail ${featuredProduct.name}`}
                  className="cr-art my-2.5 max-w-[126px] sm:my-4 sm:max-w-[230px]"
                >
                  <span className="cr-art-blob cr-blob-spin" />
                  <SmartImage
                    src={featuredProduct.image_url}
                    alt={featuredProduct.name}
                    priority
                    width={240}
                    height={240}
                    className="cr-art-photo"
                  />
                  <Sparks
                    className="cr-spark-feat absolute -top-2 -right-2.5 h-6 w-6 sm:-right-3 sm:h-7 sm:w-7"
                    color="var(--honey)"
                  />
                </button>

                <div className="text-center">
                  {settings.show_prices && featuredProduct.price > 0 && (
                    <p className="text-base font-bold tabular-nums text-ink sm:text-xl">
                      {formatRupiah(featuredProduct.price)}
                    </p>
                  )}
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ink-soft)] sm:mt-1.5 sm:text-[13px] sm:leading-relaxed">
                    {featuredProduct.description}
                  </p>

                  {featuredProduct.is_available && (
                    <div className="mt-2.5 flex justify-center sm:mt-3.5">
                      {featuredQty === 0 ? (
                        <button
                          type="button"
                          onClick={onIncrementFeatured}
                          className="cbtn h-8 px-3.5 text-[11px] sm:h-9 sm:px-4 sm:text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tambah</span>
                        </button>
                      ) : (
                        <div className="inline-flex h-8 items-center gap-1 rounded-full bg-ink px-1.5 text-paper sm:h-9">
                          <button
                            type="button"
                            onClick={onDecrementFeatured}
                            aria-label={`Kurangi ${featuredProduct.name}`}
                            className="cr-ibtn h-6 w-6 hover:bg-white/15 sm:h-7 sm:w-7"
                          >
                            <Minus className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-[2ch] text-center text-xs font-bold tabular-nums">
                            {featuredQty}
                          </span>
                          <button
                            type="button"
                            onClick={onIncrementFeatured}
                            aria-label={`Tambah ${featuredProduct.name}`}
                            className="cr-ibtn h-6 w-6 bg-honey text-ink sm:h-7 sm:w-7"
                          >
                            <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center">
                <div className="h-28 w-28 animate-pulse rounded-[40%] bg-ground sm:h-44 sm:w-44" />
              </div>
            )}
          </div>

          {/* 2. Giant Honey Main Hero Tile (z-[3] — transparent bg so .hero-flood seamlessly IS its background!) */}
          <div
            ref={mainCardRef}
            className="area-main cr-tile tone-honey relative z-[3] flex flex-col justify-between bg-honey"
          >
            {/* Oversized White Display Headline (z-[10] — sits BEHIND the zooming bread photo!) */}
            <div className="cr-fit-box relative z-[10] max-w-full min-[700px]:max-w-[64%]">
              <h1 className="cr-display text-[clamp(48px,13.5vw,122px)] leading-[0.88] tracking-[-0.04em] text-paper drop-shadow-[0_2px_0_rgba(10,19,23,0.06)] min-[700px]:text-[clamp(56px,8.4vw,126px)]">
                <span className="hero-title-line block w-fit whitespace-nowrap">ROTI</span>
                <span className="hero-title-line block w-fit whitespace-nowrap">HANGAT!</span>
              </h1>
            </div>

            {/* Tilted Oval Hero Bakery Photo (z-[20] IN FRONT of headline) + Growing/Pulsing Spark + Spinning Sticker (z-[30]) */}
            <div className="pointer-events-none relative z-[20] -mt-2 ml-auto w-[49%] max-w-[220px] min-[700px]:absolute min-[700px]:inset-y-0 min-[700px]:right-[5%] min-[700px]:mt-0 min-[700px]:flex min-[700px]:w-[30%] min-[700px]:max-w-[300px] min-[700px]:items-center">
              <div ref={mainArtRef} className="pointer-events-auto relative w-full">
                <div className="relative aspect-[0.8] -rotate-[5deg] overflow-hidden rounded-[40%] shadow-[0_24px_50px_color-mix(in_oklab,var(--tangerine)_60%,transparent)]">
                  <SmartImage
                    src="/images/editorial/hero-bread.jpg"
                    alt="Roti hangat Warung Roti baru keluar dari oven"
                    priority
                    width={630}
                    height={840}
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Exact Crumbo spark: top-right (+20deg) on <700px mobile, top-left (-24deg) on >=700px */}
                <Sparks
                  className="hero-spark cr-spark-hero absolute -top-[12%] -right-[8%] z-[25] h-8 w-8 rotate-[20deg] min-[700px]:-top-[8%] min-[700px]:right-auto min-[700px]:-left-[22%] min-[700px]:h-11 min-[700px]:w-11 min-[700px]:-rotate-[24deg]"
                  color="#ffffff"
                />

                {/* Exact Crumbo price sticker: mid-left on mobile (-left-[34%] top-[42%]), bottom-left on desktop */}
                <div className="hero-sticker cr-sticker z-[30] top-[42%] -left-[34%] px-3.5 py-2 text-center min-[700px]:top-auto min-[700px]:bottom-[10%] min-[700px]:-left-[24%] min-[700px]:px-6 min-[700px]:py-3.5">
                  <span className="font-sans text-[9px] font-bold uppercase tracking-[0.14em] text-paper min-[700px]:text-[10px]">
                    Mulai
                  </span>
                  <span className="cr-display text-lg leading-none text-honey min-[700px]:text-3xl">
                    {formatStickerPrice(minPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Tagline + Action Buttons (tucked into left space on mobile like Crumbo, drops & fades in first 35% scroll) */}
            <div className="hero-main-foot relative z-[15] -mt-[18%] max-w-none min-[700px]:mt-8 min-[700px]:max-w-[54%]">
              <p className="pr-[52%] text-[13px] font-medium leading-snug text-ink min-[700px]:pr-0 min-[700px]:text-[16px] min-[700px]:leading-relaxed">
                {settings.tagline}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 min-[700px]:mt-5">
                <button
                  type="button"
                  onClick={() => {
                    if (cartCount > 0) {
                      onOpenCart();
                    } else {
                      scrollToHash('#menu');
                    }
                  }}
                  className="cbtn"
                >
                  {cartCount > 0 ? `Buka Pesanan (${cartCount})` : 'Pesan via WhatsApp'}
                </button>
                <a
                  href="#menu"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToHash('#menu');
                  }}
                  className="cbtn cbtn--paper hidden min-[700px]:inline-flex"
                >
                  Lihat Menu
                </a>
              </div>
            </div>
          </div>

          {/* 3. Tangerine Stat Tile (z-[1]) */}
          <div className="hero-outer-tile area-rating cr-tile tone-tangerine relative z-[1] flex flex-col items-center justify-center bg-tangerine text-center">
            <div className="flex items-center gap-1.5 text-paper sm:gap-2">
              <span className="font-sans text-[clamp(36px,5vw,70px)] font-light leading-none opacity-90">
                (
              </span>
              <span className="cr-display text-[clamp(28px,4.2vw,60px)] text-paper">
                {products.length > 0 ? `${products.length}+` : '14+'}
              </span>
              <span className="font-sans text-[clamp(36px,5vw,70px)] font-light leading-none opacity-90">
                )
              </span>
            </div>
            <p className="mt-1.5 max-w-[19ch] text-[11px] font-medium leading-snug text-paper sm:mt-2 sm:text-sm">
              varian roti manis &amp; gurih segar setiap pagi
            </p>
          </div>

          {/* 4. White Top Picks Tile (z-[1]) */}
          <button
            type="button"
            onClick={() => scrollToHash('#menu')}
            className="hero-outer-tile area-picks cr-tile tone-white relative z-[1] flex flex-col justify-between text-left transition-colors duration-300 hover:bg-[#fff6e6]"
          >
            <div>
              <h2 className="cr-display text-[clamp(16px,2.1vw,26px)] text-ink">
                Terlaris
              </h2>
              <p className="mt-1 text-[11px] leading-snug text-[var(--ink-soft)] sm:text-[13px]">
                Empat varian paling sering dipesan lewat WA.
              </p>
            </div>

            <div className="mt-3 flex items-center -space-x-2 sm:mt-4">
              {topPicks.map((item) => (
                <span
                  key={item.id}
                  title={item.name}
                  className="relative flex h-10 w-10 items-center justify-center rounded-[38%] bg-sky p-1 ring-2 ring-paper transition-transform duration-300 hover:z-10 hover:-translate-y-1 sm:h-14 sm:w-14"
                >
                  <SmartImage
                    src={item.image_url}
                    alt={item.name}
                    thumb
                    width={56}
                    height={56}
                    className="h-full w-full rounded-full object-cover"
                  />
                </span>
              ))}
            </div>
          </button>

          {/* 5. Sky Snack Box / Pre-Order Tile (z-[1] — exact Crumbo .t-school mobile absolute photo + handwritten arrow!) */}
          <a
            href="#kontak"
            onClick={(e) => {
              e.preventDefault();
              scrollToHash('#kontak');
            }}
            className="hero-outer-tile area-snackbox cr-tile tone-sky relative z-[1] flex flex-col justify-between overflow-hidden bg-sky"
          >
            <div className="relative z-10">
              <h2 className="cr-display text-[clamp(16px,2.1vw,26px)] text-ink">
                Snack Box
              </h2>
              <p className="mt-1 max-w-[16ch] text-[11px] leading-snug text-ink/85 sm:text-[13px]">
                Pesan H-1 untuk arisan, rapat, &amp; acara keluarga.
              </p>
            </div>

            <div className="pointer-events-none absolute top-[41%] left-3 z-10 -rotate-6 min-[700px]:top-auto min-[700px]:bottom-5 min-[700px]:left-[var(--pad)]">
              <span className="cr-hand block text-xs text-paper sm:text-base">
                Pesan H-1!
              </span>
              <CurvedArrow className="mt-0.5 ml-3 h-5 w-10 text-paper sm:h-6 sm:w-12" />
            </div>

            <div className="pointer-events-none absolute -right-[4%] bottom-0 h-[50%] w-[64%] overflow-hidden rounded-t-[40%] sm:h-[62%] sm:w-[56%]">
              <SmartImage
                src="/images/editorial/snackbox.jpg"
                alt="Pesanan snack box Warung Roti"
                width={630}
                height={840}
                className="h-full w-full object-cover"
              />
            </div>
          </a>
        </div>
      </div>
      {/* Static 110svh scroll runway for native CSS sticky (active on Desktop AND Mobile!) */}
      <div aria-hidden="true" className="cr-sticky-runway-hero pointer-events-none" />
    </section>
  );
}
