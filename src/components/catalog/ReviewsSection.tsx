import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useInView } from '../../hooks/useInView';

gsap.registerPlugin(ScrollTrigger);

const REVIEWS = [
  {
    quote:
      'Roti Susu Keju-nya empuk banget sampai besok paginya masih lembut. Anak-anak di rumah selalu minta tambah.',
    author: 'Ibu Rina — Tetangga sebelah',
    tone: 'tone-white',
  },
  {
    quote:
      'Pesan 40 snack box lewat WA gampang banget, tinggal pilih dari katalog lalu kirim rekap. Datang pas jam acara masih hangat!',
    author: 'Mbak Dinda — Panitia Arisan',
    tone: 'tone-sky',
  },
  {
    quote:
      'Konde Coklat sama Roti Moca juara buat teman kopi pagi. Harga ramah tapi isian coklatnya nggak pelit sama sekali.',
    author: 'Mas Fajar — Langganan Pagi',
    tone: 'tone-honey',
  },
  {
    quote:
      'Roti Pizza Mini dan Sosis Cup favorit banget buat bekal sekolah. Praktis karena tiap roti sudah terbungkus rapi.',
    author: 'Ibu Dewi — Wali Murid',
    tone: 'tone-tangerine',
  },
  {
    quote:
      'Roti Tiga Rasa cocok banget buat yang susah milih satu rasa. Satu bungkus sudah dapat manis dan gurih sekaligus.',
    author: 'Kak Nadia — Mahasiswa',
    tone: 'tone-white',
  },
  {
    quote:
      'Suka banget karena bisa cek stok dan pilih banyak varian dulu sebelum chat WhatsApp, nggak perlu tanya harga satu-satu.',
    author: 'Pak Hendra — Kantor Kecamatan',
    tone: 'tone-sky',
  },
] as const;

export function ReviewsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const bracketsRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef);

  useEffect(() => {
    const root = sectionRef.current;
    const bracketsEl = bracketsRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // Exact Crumbo [data-brackets]: giant "(" and ")" squeeze inward from +/-12vw on scroll!
      if (bracketsEl) {
        const brs = bracketsEl.querySelectorAll<HTMLElement>('.rev-br');
        if (brs.length >= 2) {
          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: bracketsEl,
              start: 'top bottom',
              end: 'center 55%',
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
          tl.fromTo(brs[0], { x: () => -window.innerWidth * 0.12 }, { x: 0 }, 0).fromTo(
            brs[brs.length - 1],
            { x: () => window.innerWidth * 0.12 },
            { x: 0 },
            0,
          );
        }
      }

      // Exact Crumbo [data-reveal] on .rev-intro heading & subtitle
      gsap.fromTo(
        '.rev-intro-anim',
        { y: 44, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '.rev-intro-card',
            start: 'top 88%',
            once: true,
          },
        },
      );
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="ulasan"
      ref={sectionRef}
      className={`py-[var(--sec-space)] ${inView ? 'is-inview' : ''}`}
    >
      {/* Header 5fr / 7fr Split */}
      <div className="mx-auto mb-[var(--gap)] grid max-w-[1440px] grid-cols-1 gap-[var(--gap)] px-[var(--edge)] md:grid-cols-12">
        <div className="cr-tile tone-honey flex flex-col items-center justify-center overflow-hidden bg-honey py-10 text-center md:col-span-5">
          <div ref={bracketsRef} className="flex items-center gap-2 text-ink">
            <span className="rev-br inline-block font-sans text-[clamp(56px,7.5vw,112px)] font-light leading-none">
              (
            </span>
            <span className="cr-display text-[clamp(44px,6vw,88px)] text-ink">4.9</span>
            <span className="rev-br inline-block font-sans text-[clamp(56px,7.5vw,112px)] font-light leading-none">
              )
            </span>
          </div>
          <p className="mt-3 max-w-[24ch] text-xs font-semibold text-ink/85 sm:text-sm">
            ulasan hangat dari pelanggan rutin &amp; pemesan snack box
          </p>
        </div>

        <div className="rev-intro-card cr-tile tone-white flex flex-col justify-center md:col-span-7">
          <h2 className="rev-intro-anim cr-h2 text-ink">
            Kata
            <br />
            tetangga
          </h2>
          <p className="rev-intro-anim mt-3 max-w-md text-sm leading-relaxed text-[var(--ink-soft)] sm:text-base">
            Cerita jujur dari pelanggan yang rutin mampir pagi atau memesan lewat WhatsApp.
          </p>
        </div>
      </div>

      {/* GPU-Composited Seamless Infinite Horizontal Marquee (auto-pauses off-screen, hover & focus) */}
      <div className="cr-marquee-wrap overflow-hidden py-2">
        <div className="cr-marquee-track">
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              aria-hidden={dupIndex === 1}
              className="flex shrink-0 gap-[var(--gap)]"
            >
              {REVIEWS.map((review) => (
                <blockquote
                  key={`${dupIndex}-${review.author}`}
                  className={`cr-tile ${review.tone} flex w-[300px] shrink-0 flex-col justify-between sm:w-[360px]`}
                >
                  <div>
                    <span
                      aria-hidden="true"
                      className="block font-serif text-[clamp(64px,6vw,92px)] font-black leading-[0.7] text-leaf"
                    >
                      “
                    </span>
                    <p className="mt-3 text-sm font-medium leading-relaxed text-ink sm:text-[15px]">
                      {review.quote}
                    </p>
                  </div>
                  <footer className="mt-6 text-xs font-bold text-ink/70">
                    {review.author}
                  </footer>
                </blockquote>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
