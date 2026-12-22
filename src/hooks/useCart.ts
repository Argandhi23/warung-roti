import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CartEntry, Product, ResolvedCartItem } from '../types/database';

const STORAGE_KEY = 'warung_roti_cart_v1';

function readStoredCart(): CartEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartEntry).productId === 'number' &&
        typeof (item as CartEntry).quantity === 'number' &&
        (item as CartEntry).quantity > 0,
    );
  } catch {
    return [];
  }
}

export function useCart(products: Product[]) {
  const [entries, setEntries] = useState<CartEntry[]>(() => readStoredCart());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [entries]);

  const quantityMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const entry of entries) {
      map.set(entry.productId, entry.quantity);
    }
    return map;
  }, [entries]);

  const items: ResolvedCartItem[] = useMemo(() => {
    const productById = new Map<number, Product>();
    for (const product of products) {
      if (product.is_active && product.is_available) {
        productById.set(product.id, product);
      }
    }

    const resolved: ResolvedCartItem[] = [];
    for (const entry of entries) {
      const product = productById.get(entry.productId);
      if (product) {
        resolved.push({
          product,
          quantity: entry.quantity,
          subtotal: product.price * entry.quantity,
        });
      }
    }
    return resolved;
  }, [entries, products]);

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const totalPrice = useMemo(
    () => items.reduce((sum, item) => sum + item.subtotal, 0),
    [items],
  );

  const increment = useCallback((productId: number) => {
    setEntries((prev) => {
      const existing = prev.find((e) => e.productId === productId);
      if (existing) {
        return prev.map((e) =>
          e.productId === productId
            ? { ...e, quantity: Math.min(99, e.quantity + 1) }
            : e,
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
  }, []);

  const decrement = useCallback((productId: number) => {
    setEntries((prev) =>
      prev
        .map((e) =>
          e.productId === productId ? { ...e, quantity: e.quantity - 1 } : e,
        )
        .filter((e) => e.quantity > 0),
    );
  }, []);

  const remove = useCallback((productId: number) => {
    setEntries((prev) => prev.filter((e) => e.productId !== productId));
  }, []);

  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  return {
    items,
    quantityMap,
    totalCount,
    totalPrice,
    increment,
    decrement,
    remove,
    clear,
  };
}
