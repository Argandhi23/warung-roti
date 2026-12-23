import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ExpenseRecord, ProductionSale } from '../types/database';

const MAX_RECORDS_LIMIT = 1000;

const PRODUCTION_SALE_COLS =
  'id,sale_date,product_id,product_name,category_name,unit_price,unit_cost,produced_qty,returned_qty,sold_qty,revenue,notes,created_by,created_at,updated_at';

const EXPENSE_COLS = 'id,expense_date,item_name,amount,notes,created_by,created_at,updated_at';

export interface SaveProductionSaleInput {
  id?: number;
  sale_date: string;
  product_id: number | null;
  product_name: string;
  category_name: string;
  unit_price: number;
  unit_cost: number;
  produced_qty: number;
  returned_qty: number;
  notes?: string;
  userId?: string | null;
}

export interface SaveExpenseInput {
  id?: number;
  expense_date: string;
  item_name: string;
  amount: number;
  notes?: string;
  userId?: string | null;
}

function sortByDateDesc<T extends { id: number }>(
  list: T[],
  getDate: (item: T) => string,
): T[] {
  return [...list].sort((a, b) => {
    const cmp = getDate(b).localeCompare(getDate(a));
    return cmp !== 0 ? cmp : b.id - a.id;
  });
}

export function useFinanceRecords(enabled: boolean) {
  const [sales, setSales] = useState<ProductionSale[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedOnceRef = useRef(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [salesRes, expRes] = await Promise.all([
        supabase
          .from('production_sales')
          .select(PRODUCTION_SALE_COLS)
          .order('sale_date', { ascending: false })
          .order('id', { ascending: false })
          .limit(MAX_RECORDS_LIMIT),
        supabase
          .from('expenses')
          .select(EXPENSE_COLS)
          .order('expense_date', { ascending: false })
          .order('id', { ascending: false })
          .limit(MAX_RECORDS_LIMIT),
      ]);

      if (salesRes.error) throw salesRes.error;
      if (expRes.error) throw expRes.error;

      setSales((salesRes.data ?? []) as ProductionSale[]);
      setExpenses((expRes.data ?? []) as ExpenseRecord[]);
      loadedOnceRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data penjualan & pengeluaran.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled && !loadedOnceRef.current) {
      void reload();
    }
  }, [enabled, reload]);

  const saveProductionSale = useCallback(async (input: SaveProductionSaleInput): Promise<void> => {
    const produced = Math.max(0, Math.round(input.produced_qty));
    const returned = Math.max(0, Math.round(input.returned_qty));

    if (returned > produced) {
      throw new Error('Jumlah Sisa / Return tidak boleh lebih besar dari Produksi.');
    }
    if (!input.product_name.trim()) {
      throw new Error('Pilih produk roti terlebih dahulu.');
    }

    const payload = {
      sale_date: input.sale_date,
      product_id: input.product_id,
      product_name: input.product_name.trim(),
      category_name: input.category_name.trim(),
      unit_price: Math.max(0, Math.round(input.unit_price)),
      unit_cost: Math.max(0, Math.round(input.unit_cost)),
      produced_qty: produced,
      returned_qty: returned,
      notes: (input.notes ?? '').trim(),
    };

    if (input.id) {
      const { data, error: updateErr } = await supabase
        .from('production_sales')
        .update(payload)
        .eq('id', input.id)
        .select(PRODUCTION_SALE_COLS)
        .single();
      if (updateErr) throw updateErr;
      const updated = data as ProductionSale;
      setSales((prev) =>
        sortByDateDesc(
          prev.map((item) => (item.id === updated.id ? updated : item)),
          (x) => x.sale_date,
        ),
      );
    } else {
      const { data, error: insertErr } = await supabase
        .from('production_sales')
        .insert({
          ...payload,
          created_by: input.userId ?? null,
        })
        .select(PRODUCTION_SALE_COLS)
        .single();
      if (insertErr) throw insertErr;
      const inserted = data as ProductionSale;
      setSales((prev) => sortByDateDesc([inserted, ...prev], (x) => x.sale_date));
    }
  }, []);

  const deleteProductionSale = useCallback(async (id: number): Promise<void> => {
    const { error: delErr } = await supabase.from('production_sales').delete().eq('id', id);
    if (delErr) throw delErr;
    setSales((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const saveExpense = useCallback(async (input: SaveExpenseInput): Promise<void> => {
    const trimmed = input.item_name.trim();
    if (!trimmed) {
      throw new Error('Nama barang pengeluaran wajib diisi.');
    }

    const payload = {
      expense_date: input.expense_date,
      item_name: trimmed,
      amount: Math.max(0, Math.round(input.amount)),
      notes: (input.notes ?? '').trim(),
    };

    if (input.id) {
      const { data, error: updateErr } = await supabase
        .from('expenses')
        .update(payload)
        .eq('id', input.id)
        .select(EXPENSE_COLS)
        .single();
      if (updateErr) throw updateErr;
      const updated = data as ExpenseRecord;
      setExpenses((prev) =>
        sortByDateDesc(
          prev.map((item) => (item.id === updated.id ? updated : item)),
          (x) => x.expense_date,
        ),
      );
    } else {
      const { data, error: insertErr } = await supabase
        .from('expenses')
        .insert({
          ...payload,
          created_by: input.userId ?? null,
        })
        .select(EXPENSE_COLS)
        .single();
      if (insertErr) throw insertErr;
      const inserted = data as ExpenseRecord;
      setExpenses((prev) => sortByDateDesc([inserted, ...prev], (x) => x.expense_date));
    }
  }, []);

  const deleteExpense = useCallback(async (id: number): Promise<void> => {
    const { error: delErr } = await supabase.from('expenses').delete().eq('id', id);
    if (delErr) throw delErr;
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return {
    sales,
    expenses,
    loading,
    error,
    reload,
    saveProductionSale,
    deleteProductionSale,
    saveExpense,
    deleteExpense,
  };
}
