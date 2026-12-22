import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

let activeLenis: Lenis | null = null;
const scrollListeners = new Set<() => void>();

export function subscribeSmoothScroll(fn: () => void): () => void {
  scrollListeners.add(fn);
  return () => {
    scrollListeners.delete(fn);
  };
}

export function scrollToHash(target: string): void {
  const el = document.querySelector(target);
  if (!el) return;
  if (activeLenis) {
    activeLenis.scrollTo(el as HTMLElement, { offset: -76 });
  } else {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export function scrollToTop(): void {
  if (activeLenis) {
    activeLenis.scrollTo(0);
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

export function useLenisScroll(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const notifyListeners = () => {
      scrollListeners.forEach((fn) => fn());
    };

    const onNativeScroll = () => {
      if (!activeLenis) {
        notifyListeners();
      }
    };
    window.addEventListener('scroll', onNativeScroll, { passive: true });

    // Refresh ScrollTrigger once web fonts finish loading (exact Crumbo timing stability)
    if (document.fonts && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => ScrollTrigger.refresh());
    }

    // Respect reduced motion & keep native OS scrolling on touch/mobile devices
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    if (reducedMotion || isCoarsePointer) {
      return () => {
        window.removeEventListener('scroll', onNativeScroll);
      };
    }

    // Exact Crumbo Lenis feel: lerp: 0.1 synced to GSAP ticker with zero lag smoothing
    const lenis = new Lenis({ lerp: 0.1 });

    activeLenis = lenis;
    lenis.on('scroll', () => {
      ScrollTrigger.update();
      notifyListeners();
    });

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      window.removeEventListener('scroll', onNativeScroll);
      gsap.ticker.remove(onTick);
      lenis.destroy();
      if (activeLenis === lenis) {
        activeLenis = null;
      }
    };
  }, [enabled]);
}
