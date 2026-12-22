import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  {
    num: '01',
    title: 'Pilih Roti',
    desc: 'Jelajahi varian roti manis & gurih hangat di katalog lalu tekan Tambah.',
    tone: 'tone-white',
  },
  {
    num: '02',
    title: 'Atur Jumlah',
    desc: 'Buka keranjang pesanan, sesuaikan jumlah pcs, dan tulis catatan bila perlu.',
    tone: 'tone-honey',
  },
  {
    num: '03',
    title: 'Kirim ke WA',
    desc: 'Satu klik langsung mengirim rekap pesanan rapi ke WhatsApp Warung Roti.',
    tone: 'tone-sky',
  },
  {
    num: '04',
    title: 'Ambil Hangat',
    desc: 'Kami siapkan roti segar dari loyang — tinggal ambil di toko atau kirim sesuai janji.',
    tone: 'tone-tangerine',
  },
] as const;

export function StepsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    const track = trackRef.current;
    const line = lineRef.current;
    if (!root || !track || !line) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const headCtx = gsap.context(() => {
      // Exact Crumbo [data-reveal] on heading & subtitle
      gsap.fromTo(
        '.steps-head-anim',
        { y: 44, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: root,
            start: 'top 88%',
            once: true,
          },
        },
      );
    }, root);

    // Exact Crumbo scroll-scrubbed .steps timeline:
    // - Dashed line + right arrowhead draw progressively via clipPath as you scroll (scrub: true)
    // - Each .step-card (with its .steps-dot inside!) pops up with back.out(1.6) right as the
    //   drawing dashed line reaches that card's exact offset position!
    const mm = gsap.matchMedia();
    mm.add(
      {
        wide: '(min-width: 800px)',
        narrow: '(max-width: 799px)',
      },
      (matchCtx) => {
        const wide = Boolean(matchCtx.conditions?.wide);
        const steps = Array.from(track.querySelectorAll<HTMLElement>('.step-card'));
        if (steps.length === 0) return;

        const at = steps.map((st) =>
          Math.min(
            0.9,
            Math.max(
              0,
              wide
                ? st.offsetLeft / (track.offsetWidth || 1)
                : st.offsetTop / (track.offsetHeight || 1),
            ),
          ),
        );

        const lineProxy = { pct: 100 };
        const applyLineClip = () => {
          const p = lineProxy.pct.toFixed(2);
          line.style.clipPath = wide ? `inset(0% ${p}% 0% 0%)` : `inset(0% 0% ${p}% 0%)`;
        };
        applyLineClip();

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: track,
            start: 'top 78%',
            end: wide ? 'top 25%' : 'bottom 65%',
            scrub: true,
          },
        });

        tl.to(
          lineProxy,
          {
            pct: 0,
            duration: 1,
            onUpdate: applyLineClip,
          },
          0,
        );

        steps.forEach((st, i) => {
          tl.fromTo(
            st,
            { y: 60, scale: 0.86, autoAlpha: 0 },
            { y: 0, scale: 1, autoAlpha: 1, ease: 'back.out(1.6)', duration: 0.12 },
            at[i],
          );
        });

        return () => {
          line.style.clipPath = '';
        };
      },
    );

    return () => {
      headCtx.revert();
      mm.revert();
    };
  }, []);

  return (
    <section id="proses" ref={sectionRef} className="px-[var(--edge)] py-[var(--sec-space)]">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-[clamp(28px,4vw,52px)] flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <h2 className="steps-head-anim cr-h2 max-w-[12ch] text-ink">
            Dari oven
            <br />
            ke mejamu
          </h2>
          <p className="steps-head-anim max-w-sm text-sm leading-relaxed text-[var(--ink-soft)] sm:text-base">
            Tidak perlu daftar akun atau isi formulir panjang. Cukup empat langkah ringan dari pilih roti sampai hangat di tangan.
          </p>
        </div>

        {/* Exact Crumbo .steps-track: dashed green timeline draws progressively & pops each card + dot */}
        <div ref={trackRef} className="steps-track">
          <div ref={lineRef} aria-hidden="true" className="steps-line">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M8 5l8 7-8 7"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <ol className="grid grid-cols-1 gap-[var(--gap)] min-[800px]:grid-cols-4">
            {STEPS.map((step) => (
              <li
                key={step.num}
                className={`step-card cr-tile ${step.tone} relative flex min-h-0 flex-col justify-between min-[800px]:min-h-[270px]`}
              >
                {/* Dot locked to parent card so it pops straight onto the drawing dashed line */}
                <span aria-hidden="true" className="steps-dot" />

                <span className="cr-display text-[clamp(34px,4vw,54px)] text-ink">
                  {step.num}
                </span>
                <div className="mt-3 min-[800px]:mt-8">
                  <h3 className="text-lg font-bold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-soft)]">
                    {step.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
