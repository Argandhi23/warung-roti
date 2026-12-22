import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RefreshCw } from 'lucide-react';
import { useCatalogData } from '../hooks/useCatalogData';
import { useCart } from '../hooks/useCart';
import { scrollToHash, subscribeSmoothScroll, useLenisScroll } from '../hooks/useLenisScroll';
import { Header } from '../components/catalog/Header';
import { HeroBanner } from '../components/catalog/HeroBanner';
import { StorySection } from '../components/catalog/StorySection';
import { CategoryFilterBar } from '../components/catalog/CategoryFilterBar';
import { ProductCard } from '../components/catalog/ProductCard';
import { StepsSection } from '../components/catalog/StepsSection';
import { GallerySection } from '../components/catalog/GallerySection';
import { ReviewsSection } from '../components/catalog/ReviewsSection';
import { FaqSection } from '../components/catalog/FaqSection';
import { ContactSection } from '../components/catalog/ContactSection';
import { Footer } from '../components/catalog/Footer';
import { ProductDetailModal } from '../components/catalog/ProductDetailModal';
import { FloatingCartBar } from '../components/catalog/FloatingCartBar';
import { CartDrawer } from '../components/catalog/CartDrawer';
import type { Product } from '../types/database';

gsap.registerPlugin(ScrollTrigger);

export function CatalogPage() {
  useLenisScroll(true);

  const { categories, products, settings, loading, error, reload } = useCatalogData(false);
  const cart = useCart(products);

  const menuSectionRef = useRef<HTMLElement>(null);
  const menuGridRef = useRef<HTMLDivElement>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const categoryNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const cat of categories) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [categories]);

  const countsByCategory = useMemo(() => {
    const map = new Map<number, number>();
    for (const product of products) {
      if (product.category_id !== null) {
        map.set(product.category_id, (map.get(product.category_id) ?? 0) + 1);
      }
    }
    return map;
  }, [products]);

  const featuredProduct = useMemo(() => {
    if (products.length === 0) return null;
    return (
      products.find((p) => p.is_available && p.badge) ??
      products.find((p) => p.is_available) ??
      products[0]
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategoryId !== null && product.category_id !== selectedCategoryId) {
        return false;
      }
      if (!normalizedQuery) return true;
      const catName =
        product.category_id !== null ? (categoryNameMap.get(product.category_id) ?? '') : '';
      return (
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.description.toLowerCase().includes(normalizedQuery) ||
        catName.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [products, selectedCategoryId, searchQuery, categoryNameMap]);

  // Section heading reveal for #menu (exact Crumbo [data-reveal]: y: 44, autoAlpha: 0 -> 0, 1, dur 0.9)
  useEffect(() => {
    const sec = menuSectionRef.current;
    if (!sec || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.menu-head-anim',
        { y: 44, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: sec,
            start: 'top 88%',
            once: true,
          },
        },
      );
    }, sec);

    return () => ctx.revert();
  }, []);

  // Exact Crumbo Menu animations:
  // - [data-pop] cards enter row-by-row: y: 50, scale: 0.9, autoAlpha: 0 -> back.out(1.5), dur 0.8
  // - [data-sticker] price badges slam in: scale: 2.3, rotation: -40, autoAlpha: 0 -> back.out(2.4), dur 0.55, delay 0.25
  // - [data-spin] squircle blobs rotate directly with scroll (rotation = scrollY * 0.05) ONLY while visible (0 idle cost!)
  useEffect(() => {
    const grid = menuGridRef.current;
    if (!grid || loading || filteredProducts.length === 0) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ScrollTrigger.refresh();
      return;
    }

    // 1. Scroll-driven blob rotation (exact Crumbo [data-spin])
    const spinEls = Array.from(grid.querySelectorAll<HTMLElement>('[data-spin]'));
    const seenBlobs = new Set<HTMLElement>();
    const spinIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            seenBlobs.add(el);
            const factor = parseFloat(el.dataset.spin || '0.05') || 0.05;
            el.style.transform = `rotate(${(window.scrollY * factor).toFixed(2)}deg)`;
          } else {
            seenBlobs.delete(el);
          }
        });
      },
      { rootMargin: '80px 0px' },
    );
    spinEls.forEach((el) => spinIo.observe(el));

    const unsubscribeScroll = subscribeSmoothScroll(() => {
      if (seenBlobs.size === 0) return;
      const y = window.scrollY;
      seenBlobs.forEach((el) => {
        const factor = parseFloat(el.dataset.spin || '0.05') || 0.05;
        el.style.transform = `rotate(${(y * factor).toFixed(2)}deg)`;
      });
    });

    // 2. Card pop-in & price sticker stamp-in
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.cr-menu-card');
      const stickers = gsap.utils.toArray<HTMLElement>('.menu-sticker');

      gsap.set(cards, { autoAlpha: 0, y: 50, scale: 0.9 });
      gsap.set(stickers, { autoAlpha: 0, scale: 2.3, rotation: -40 });

      ScrollTrigger.batch(cards, {
        start: 'top 90%',
        once: true,
        onEnter(batch) {
          gsap.to(batch, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.8,
            stagger: 0.09,
            ease: 'back.out(1.5)',
            clearProps: 'transform',
          });

          const batchStickers = batch
            .map((card) => card.querySelector<HTMLElement>('.menu-sticker'))
            .filter((el): el is HTMLElement => el !== null);

          if (batchStickers.length > 0) {
            gsap.to(batchStickers, {
              autoAlpha: 1,
              scale: 1,
              rotation: -8,
              duration: 0.55,
              delay: 0.25,
              stagger: 0.1,
              ease: 'back.out(2.4)',
            });
          }
        },
      });
    }, grid);

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      unsubscribeScroll();
      spinIo.disconnect();
      ctx.revert();
    };
  }, [loading, filteredProducts]);

  return (
    <div className="min-h-screen bg-ground text-ink">
      <Header
        settings={settings}
        cartCount={cart.totalCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main>
        <HeroBanner
          settings={settings}
          products={products}
          featuredProduct={featuredProduct}
          featuredQty={featuredProduct ? (cart.quantityMap.get(featuredProduct.id) ?? 0) : 0}
          onIncrementFeatured={() => {
            if (featuredProduct) cart.increment(featuredProduct.id);
          }}
          onDecrementFeatured={() => {
            if (featuredProduct) cart.decrement(featuredProduct.id);
          }}
          onInspectProduct={(p) => setActiveProduct(p)}
          onOpenCart={() => setCartOpen(true)}
          cartCount={cart.totalCount}
        />

        <StorySection settings={settings} totalProducts={products.length} />

        {/* Live Supabase Catalog Menu Section (#menu) */}
        <section
          id="menu"
          ref={menuSectionRef}
          className="px-[var(--edge)] pt-[var(--sec-space)] pb-8"
        >
          <div className="mx-auto max-w-[1360px]">
            <div className="mb-8 flex flex-col justify-between gap-5 md:mb-10 md:flex-row md:items-end">
              <h2 className="menu-head-anim cr-h2 max-w-[12ch] text-ink">
                Di etalase
                <br />
                hari ini
              </h2>
              <div className="menu-head-anim max-w-sm space-y-3">
                <p className="text-sm leading-relaxed text-[var(--ink-soft)] sm:text-base">
                  Semua varian tersedia langsung dari dapur {settings.store_name}. Pilih beberapa roti sekaligus lalu kirim ke WhatsApp dalam satu klik.
                </p>
                <a
                  href="#kontak"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToHash('#kontak');
                  }}
                  className="cr-lnk text-sm text-ink"
                >
                  Pre-order snack box untuk besok
                </a>
              </div>
            </div>

            <CategoryFilterBar
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              countsByCategory={countsByCategory}
              totalCount={products.length}
            />

            {error ? (
              <div className="cr-tile tone-white p-10 text-center">
                <p className="cr-display text-2xl text-ink">Katalog gagal dimuat</p>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">{error}</p>
                <button
                  type="button"
                  onClick={() => void reload()}
                  className="cbtn cbtn--leaf mt-5"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 gap-[var(--gap)] sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="cr-tile tone-white space-y-4">
                    <div className="mx-auto aspect-square max-w-[220px] animate-pulse rounded-[40%] bg-ground" />
                    <div className="h-6 w-2/3 animate-pulse rounded-full bg-ground" />
                    <div className="h-4 w-full animate-pulse rounded-full bg-ground" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="cr-tile tone-white py-16 text-center">
                <p className="cr-display text-2xl text-ink">Roti tidak ditemukan</p>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  Coba kata kunci lain atau tampilkan semua kategori.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(null);
                    setSearchQuery('');
                  }}
                  className="cbtn mt-5"
                >
                  Tampilkan Semua Roti
                </button>
              </div>
            ) : (
              <div
                ref={menuGridRef}
                className="grid grid-cols-1 gap-[var(--gap)] sm:grid-cols-2 lg:grid-cols-3"
              >
                {filteredProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={index}
                    categoryName={
                      product.category_id !== null
                        ? categoryNameMap.get(product.category_id)
                        : undefined
                    }
                    quantity={cart.quantityMap.get(product.id) ?? 0}
                    showPrice={settings.show_prices}
                    priority={index < 3}
                    onIncrement={() => cart.increment(product.id)}
                    onDecrement={() => cart.decrement(product.id)}
                    onInspect={() => setActiveProduct(product)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <StepsSection />
        <GallerySection />
        <ReviewsSection />
        <FaqSection settings={settings} />
        <ContactSection settings={settings} />
      </main>

      <Footer settings={settings} onOpenCart={() => setCartOpen(true)} />

      {!cartOpen && (
        <FloatingCartBar
          totalCount={cart.totalCount}
          totalPrice={cart.totalPrice}
          showPrices={settings.show_prices}
          onOpen={() => setCartOpen(true)}
        />
      )}

      <ProductDetailModal
        product={activeProduct}
        categoryName={
          activeProduct && activeProduct.category_id !== null
            ? categoryNameMap.get(activeProduct.category_id)
            : undefined
        }
        quantity={activeProduct ? (cart.quantityMap.get(activeProduct.id) ?? 0) : 0}
        showPrice={settings.show_prices}
        onClose={() => setActiveProduct(null)}
        onIncrement={() => {
          if (activeProduct) cart.increment(activeProduct.id);
        }}
        onDecrement={() => {
          if (activeProduct) cart.decrement(activeProduct.id);
        }}
      />

      <CartDrawer
        open={cartOpen}
        items={cart.items}
        totalCount={cart.totalCount}
        totalPrice={cart.totalPrice}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onIncrement={cart.increment}
        onDecrement={cart.decrement}
        onRemove={cart.remove}
        onClear={cart.clear}
      />
    </div>
  );
}
