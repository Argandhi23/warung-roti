import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PHOTO_SELECTORS = [
  '.gal-photo-a',
  '.gal-photo-b',
  '.gal-photo-c',
  '.gal-photo-d',
  '.gal-photo-e',
] as const;

export function GallerySection() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);

  // Exact Crumbo Gallery scroll-unfold — runs on BOTH Desktop AND Mobile!
  // Uses numeric per-frame clip-path interpolation so Chromium shorthand canonicalization
  // NEVER breaks the circle -> squircle -> rounded-rectangle morph (silky continuous morph at every %!).
  useEffect(() => {
    const root = sectionRef.current;
    const stage = stageRef.current;
    const thumbsEl = thumbsRef.current;
    if (!root || !stage || !thumbsEl) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      let ctx: gsap.Context | null = null;
      let rafId = 0;
      let lastWidth = window.innerWidth;

      const buildTimeline = () => {
        ctx?.revert();
        ctx = gsap.context(() => {
          const photos = PHOTO_SELECTORS.map((sel) =>
            root.querySelector<HTMLElement>(sel),
          ).filter((el): el is HTMLElement => el !== null);

          if (photos.length !== 5) return;

          photos.forEach((p) => {
            p.style.clipPath = '';
          });
          gsap.set(photos, { clearProps: 'transform,clipPath' });

          // Exact Crumbo --stick & topOffset for screens shorter than min-height
          const vh = window.innerHeight;
          const sh = stage.offsetHeight || vh;
          const topOffset = Math.max(0, sh - vh);
          stage.style.setProperty('--stick', `${-topOffset}px`);

          const thumbsRect = thumbsEl.getBoundingClientRect();
          const n = photos.length;
          // Guard minimum thumbnail size so wide/short laptop screens never shrink thumbs into tiny dots
          const ts = Math.max(50, Math.min(84, thumbsRect.height || 64));
          const step = Math.min(ts * 0.72, (thumbsRect.width - ts) / Math.max(1, n - 1));
          const total = ts + step * (n - 1);
          const x0 = thumbsRect.left + Math.max(0, (thumbsRect.width - total) / 2);
          const rowCenterY = thumbsRect.top + thumbsRect.height / 2;
          const finalRadius =
            parseFloat(window.getComputedStyle(photos[0]).borderTopLeftRadius) || 24;

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: () => `top+=${topOffset} top`,
              end: 'bottom bottom',
              scrub: true,
              invalidateOnRefresh: false,
            },
          });

          photos.forEach((photo, idx) => {
            const rect = photo.getBoundingClientRect();
            const minDim = Math.min(rect.width, rect.height) || 1;
            const cx = Math.max(0, (rect.width - minDim) / 2);
            const cy = Math.max(0, (rect.height - minDim) / 2);
            const circleR = minDim / 2;
            const startScale = ts / minDim;

            const startX = x0 + ts / 2 + idx * step - (rect.left + rect.width / 2);
            const startY = rowCenterY - (rect.top + rect.height / 2);

            const state = { p: 0 };
            const applyFrame = () => {
              const t = 1 - state.p; // 1 = tucked circle, 0 = full rounded tile
              const curCy = cy * t;
              const curCx = cx * t;
              // Slightly softer radius curve (t^1.25) so the circle organically melts into a squircle
              // midway through flight instead of staying circular until the end
              const curR = finalRadius + (circleR - finalRadius) * Math.pow(t, 1.25);

              photo.style.clipPath = `inset(${curCy.toFixed(2)}px ${curCx.toFixed(2)}px round ${curR.toFixed(2)}px)`;
            };

            applyFrame();

            // Single unified timeline tween per photo driving position, scale, AND continuous clip-path morph
            tl.fromTo(
              photo,
              { x: startX, y: startY, scale: startScale },
              {
                x: 0,
                y: 0,
                scale: 1,
                ease: 'power2.inOut',
                duration: 1,
              },
              0.08 + idx * 0.16,
            );

            tl.to(
              state,
              {
                p: 1,
                ease: 'power2.inOut',
                duration: 1,
                onUpdate: applyFrame,
              },
              0.08 + idx * 0.16,
            );
          });

          // Exact Crumbo end hold so all 5 unfolded tiles stay cleanly framed before unsticking
          tl.to({}, { duration: 0.25 });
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
        const nextWidth = window.innerWidth;
        const widthChanged = Math.abs(nextWidth - lastWidth) > 2;
        if (!widthChanged && nextWidth < 800) return;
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
        const photos = PHOTO_SELECTORS.map((sel) =>
          root.querySelector<HTMLElement>(sel),
        ).filter((el): el is HTMLElement => el !== null);
        photos.forEach((p) => {
          p.style.clipPath = '';
        });
        ctx?.revert();
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <section id="galeri" ref={sectionRef} className="relative">
      <div
        ref={stageRef}
        className="cr-sticky-stage flex h-[max(100svh,640px)] items-center overflow-hidden px-[var(--edge)] pt-[calc(var(--head-h)+var(--gap)*2)] pb-[var(--gap)] min-[800px]:h-[max(100svh,560px)]"
      >
        <div className="gal-grid relative mx-auto w-full max-w-[1440px]">
          <figure className="gp-a gal-photo-a relative z-[2] overflow-hidden rounded-[var(--r-tile)] bg-paper">
            <img
              src="/images/editorial/gallery-counter.jpg"
              alt="Etalase kayu penuh roti hangat Warung Roti"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </figure>

          <figure className="gp-b gal-photo-b relative z-[2] overflow-hidden rounded-[var(--r-tile)] bg-paper">
            <img
              src="/images/editorial/gallery-dough.jpg"
              alt="Adonan roti lembut diuleni setiap pagi"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </figure>

          <figure className="gp-c gal-photo-c relative z-[2] overflow-hidden rounded-[var(--r-tile)] bg-paper">
            <img
              src="/images/editorial/gallery-oven.jpg"
              alt="Loyang roti keju dan coklat baru keluar dari oven"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </figure>

          <figure className="gp-d gal-photo-d relative z-[2] overflow-hidden rounded-[var(--r-tile)] bg-paper">
            <img
              src="/images/editorial/gallery-butter.jpg"
              alt="Olesan mentega hangat di atas roti keju"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </figure>

          <figure className="gp-e gal-photo-e relative z-[2] overflow-hidden rounded-[var(--r-tile)] bg-paper">
            <img
              src="/images/editorial/snackbox.jpg"
              alt="Pengemasan kotak roti untuk pesanan keluarga"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </figure>

          {/* Center White Mosaic Card (z-[1] so folded circular thumbs sit cleanly inside it on BOTH mobile & desktop) */}
          <div className="gp-t cr-tile tone-white relative z-[1] flex flex-col justify-center overflow-hidden !p-5 min-[800px]:!px-[var(--pad)] min-[800px]:!py-6">
            <h2 className="cr-h2 text-[clamp(26px,7vw,40px)] text-ink min-[800px]:text-[clamp(28px,min(4vw,5.8svh),64px)]">
              Intip
              <br />
              dapur kami
            </h2>
            <p className="mt-2 max-w-md text-[13px] leading-snug text-[var(--ink-soft)] min-[800px]:mt-3 min-[800px]:text-[clamp(13px,1.1vw,16px)] min-[800px]:leading-relaxed">
              Tepung di meja kayu, aroma mentega panggang sejak subuh, dan etalase roti lembut yang selalu jadi rebutan sebelum sore.
            </p>
            {/* Non-shrinking spacer row where the 5 overlapping circular thumbnails sit before unfolding */}
            <div
              ref={thumbsRef}
              aria-hidden="true"
              className="mt-3 h-[clamp(52px,13vw,64px)] w-full shrink-0 min-[800px]:mt-4 min-[800px]:h-[clamp(54px,8svh,80px)]"
            />
          </div>
        </div>
      </div>
      {/* Static 130svh scroll runway for native CSS sticky (active on Desktop AND Mobile!) */}
      <div aria-hidden="true" className="cr-sticky-runway-gal pointer-events-none" />
    </section>
  );
}
