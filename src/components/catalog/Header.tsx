import { useEffect, useState } from 'react';
import { scrollToHash, scrollToTop } from '../../hooks/useLenisScroll';
import type { StoreSettings } from '../../types/database';

interface HeaderProps {
  settings: StoreSettings;
  cartCount: number;
  onOpenCart: () => void;
}

const NAV_ITEMS = [
  { href: '#menu', id: 'menu', label: 'Menu', tone: 'bg-[#77c1e3]' },
  { href: '#proses', id: 'proses', label: 'Cara Pesan', tone: 'bg-[#ffb951]' },
  { href: '#galeri', id: 'galeri', label: 'Dapur', tone: 'bg-[#fe8e49]' },
  { href: '#faq', id: 'faq', label: 'FAQ', tone: 'bg-[#77c1e3]' },
  { href: '#kontak', id: 'kontak', label: 'Kontak', tone: 'bg-[#ffb951]' },
];

export function Header({ settings, cartCount, onOpenCart }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.05, 0.25, 0.5] },
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  function handleNavClick(href: string) {
    setMenuOpen(false);
    scrollToHash(href);
  }

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-[var(--edge)] pt-[var(--gap)]">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2.5">
        {/* Left Floating Brand Pill */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            setActiveId(null);
            scrollToTop();
          }}
          className="pointer-events-auto flex h-[var(--head-h)] shrink-0 items-center gap-1.5 rounded-full bg-paper py-1.5 pr-3 pl-1.5 shadow-[0_8px_28px_var(--shade)] transition-transform duration-200 hover:scale-[1.02] sm:gap-2.5 sm:pr-5 sm:pl-2"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[40%] bg-honey p-1 sm:h-10 sm:w-10">
            <img
              src={settings.logo_url || '/images/logo-warung-roti.jpg'}
              alt={settings.store_name}
              className="h-full w-full object-contain mix-blend-multiply"
            />
          </span>
          <span className="cr-display whitespace-nowrap text-[14px] tracking-[-0.025em] text-ink sm:text-[18px]">
            {settings.store_name}
          </span>
          <span
            title={settings.is_store_open ? 'Toko Buka' : 'Toko Tutup'}
            className={`hidden h-2 w-2 rounded-full sm:inline-block ${
              settings.is_store_open ? 'bg-leaf' : 'bg-tangerine'
            }`}
          />
        </button>

        {/* Right Floating Navigation Pill */}
        <div className="pointer-events-auto flex items-center gap-2">
          <nav
            aria-label="Navigasi utama"
            className="flex h-[var(--head-h)] items-center gap-1 rounded-full bg-paper p-1.5 shadow-[0_8px_28px_var(--shade)]"
          >
            <div className="hidden items-center gap-0.5 pl-2 lg:flex">
              {NAV_ITEMS.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.href);
                    }}
                    className={`rounded-full px-3.5 py-2 text-sm font-medium text-ink transition-colors duration-200 hover:bg-ground ${
                      isActive ? 'bg-ground font-semibold' : ''
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Buka pesanan, ${cartCount} roti`}
              className="cbtn cbtn--leaf h-[calc(var(--head-h)-12px)] px-4 text-sm sm:px-5"
            >
              <span>Pesan</span>
              {cartCount > 0 && (
                <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-honey px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-ink">
                  {cartCount}
                </span>
              )}
            </button>
          </nav>

          {/* Mobile Hamburger Circle */}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex h-[var(--head-h)] w-[var(--head-h)] flex-col items-center justify-center gap-[5px] rounded-full bg-paper shadow-[0_8px_28px_var(--shade)] lg:hidden"
          >
            <span
              className={`h-[2.5px] w-5 rounded-full bg-ink transition-transform duration-300 ${
                menuOpen ? 'translate-y-[7.5px] rotate-45' : ''
              }`}
            />
            <span
              className={`h-[2.5px] w-5 rounded-full bg-ink transition-opacity duration-200 ${
                menuOpen ? 'opacity-0' : ''
              }`}
            />
            <span
              className={`h-[2.5px] w-5 rounded-full bg-ink transition-transform duration-300 ${
                menuOpen ? '-translate-y-[7.5px] -rotate-45' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Crumbo Signature Colorful Mobile Dropdown Sheet */}
      {menuOpen && (
        <div className="pointer-events-auto mx-auto mt-2.5 max-w-[1440px] lg:hidden">
          <div className="animate-dialog-in space-y-2 rounded-[26px] bg-paper p-3 shadow-[0_20px_40px_var(--shade)]">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.href);
                }}
                className={`cr-display block rounded-[18px] px-5 py-4 text-2xl text-ink transition-transform active:scale-[0.98] ${item.tone}`}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
