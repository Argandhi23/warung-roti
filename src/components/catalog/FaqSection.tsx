import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Plus } from 'lucide-react';
import { buildWhatsAppDirectUrl } from '../../lib/format';
import type { StoreSettings } from '../../types/database';

gsap.registerPlugin(ScrollTrigger);

interface FaqSectionProps {
  settings: StoreSettings;
}

const FAQS = [
  {
    q: 'Bagaimana cara memesan roti dari katalog ini?',
    a: 'Cukup klik tombol "Tambah" pada roti yang kamu mau di bagian Menu, atur jumlahnya, lalu klik tombol "Pesan" untuk membuka nota pesanan dan langsung kirim ke WhatsApp kami tanpa perlu login.',
  },
  {
    q: 'Apakah menerima pesanan snack box atau acara keluarga?',
    a: 'Ya, kami melayani pesanan snack box untuk arisan, pengajian, rapat kantor, hingga acara sekolah. Sebaiknya konfirmasi minimal H-1 via WhatsApp supaya roti bisa kami panggang khusus masih hangat.',
  },
  {
    q: 'Berapa lama roti Warung Roti tahan disimpan?',
    a: 'Karena dibuat tanpa bahan pengawet, roti paling nikmat disantap dalam 2–3 hari pada suhu ruang dalam kemasan tertutup rapat.',
  },
  {
    q: 'Bisa pilih rasa tertentu untuk Roti Selai atau Roti Mesis?',
    a: 'Tentu bisa! Tulis saja permintaan varianmu (misalnya selai blueberry/pandan atau mesis coklat/pelangi/keju) di kolom Catatan pada Nota Pesanan sebelum menekan tombol kirim WhatsApp.',
  },
  {
    q: 'Apakah bisa diantar atau harus ambil di tempat?',
    a: 'Pesanan bisa diambil langsung di toko sesuai jam buka, atau dikirim lewat ojek online/kurir lokal setelah konfirmasi ongkir dan ketersediaan bersama admin di WhatsApp.',
  },
];

export function FaqSection({ settings }: FaqSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      // Exact Crumbo [data-reveal] on .qa cards: y: 44, autoAlpha: 0 -> 0, 1, dur 0.9, stagger 0.08
      gsap.fromTo(
        '.cr-qa',
        { y: 44, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '.faq-list',
            start: 'top 88%',
            once: true,
          },
        },
      );
    }, root);

    return () => ctx.revert();
  }, []);

  return (
    <section id="faq" ref={sectionRef} className="px-[var(--edge)] py-[var(--sec-space)]">
      <div className="mx-auto grid max-w-[1360px] grid-cols-1 items-start gap-[var(--gap)] lg:grid-cols-12">
        {/* Left Sticky Sky Card */}
        <div className="cr-tile tone-sky bg-sky lg:sticky lg:top-[calc(var(--head-h)+var(--gap)*3)] lg:col-span-5">
          <h2 className="cr-h2 text-[clamp(30px,4vw,56px)] text-ink">
            Tanya
            <br />
            jawab
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink/85 sm:text-base">
            Hal-hal yang paling sering ditanyakan pelanggan sebelum memesan roti hangat atau snack box.
          </p>

          <p className="cr-hand mt-10 -rotate-2 text-xl text-paper sm:text-2xl">
            Masih bingung? Chat kami!
          </p>

          <div className="mt-4">
            <a
              href={buildWhatsAppDirectUrl(settings)}
              target="_blank"
              rel="noopener noreferrer"
              className="cbtn cbtn--paper"
            >
              Tanya via WhatsApp
            </a>
          </div>
        </div>

        {/* Right Native Details Accordion List */}
        <div className="faq-list space-y-[var(--gap)] lg:col-span-7">
          {FAQS.map((item) => (
            <details key={item.q} className="cr-qa cr-tile tone-white group">
              <summary className="flex cursor-pointer items-center justify-between gap-4 select-none">
                <span className="text-base font-bold leading-snug text-ink sm:text-lg">
                  {item.q}
                </span>
                <span className="cr-plus flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink">
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </span>
              </summary>
              <p className="pt-4 pr-10 text-sm leading-relaxed text-[var(--ink-soft)] sm:text-[15px]">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
