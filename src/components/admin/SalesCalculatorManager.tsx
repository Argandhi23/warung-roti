import { useMemo, useState, type FormEvent } from 'react';
import {
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  formatPercent,
  formatRupiah,
  formatShortDateId,
  getTodayIsoDate,
} from '../../lib/format';
import { exportFullReportExcel } from '../../lib/excelExport';
import type {
  AdminProduct,
  Category,
  ExpenseRecord,
  ProductionSale,
} from '../../types/database';
import type {
  SaveExpenseInput,
  SaveProductionSaleInput,
} from '../../hooks/useFinanceRecords';
import { ProductFormModal } from './ProductFormModal';

interface SalesCalculatorManagerProps {
  storeName: string;
  userId?: string | null;
  products: AdminProduct[];
  categories: Category[];
  sales: ProductionSale[];
  expenses: ExpenseRecord[];
  loading: boolean;
  error: string | null;
  onSaveSale: (input: SaveProductionSaleInput) => Promise<void>;
  onDeleteSale: (id: number) => Promise<void>;
  onSaveExpense: (input: SaveExpenseInput) => Promise<void>;
  onDeleteExpense: (id: number) => Promise<void>;
  onReloadFinance: () => Promise<void>;
  onProductsReload: () => Promise<void>;
}

type PeriodPreset = 'today' | '7d' | 'month' | 'all' | 'custom';

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function SalesCalculatorManager({
  storeName,
  userId,
  products,
  categories,
  sales,
  expenses,
  loading,
  error,
  onSaveSale,
  onDeleteSale,
  onSaveExpense,
  onDeleteExpense,
  onReloadFinance,
  onProductsReload,
}: SalesCalculatorManagerProps) {
  const today = useMemo(() => getTodayIsoDate(), []);

  // Period filter for KPI, tables & Excel export
  const [period, setPeriod] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState(() => `${today.slice(0, 8)}01`);
  const [customEnd, setCustomEnd] = useState(() => today);

  // Column 1: Manajemen Penjualan form
  const [editingSaleId, setEditingSaleId] = useState<number | null>(null);
  const [saleDate, setSaleDate] = useState(() => today);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [customUnitPrice, setCustomUnitPrice] = useState<string>('');
  const [producedQty, setProducedQty] = useState<string>('0');
  const [returnedQty, setReturnedQty] = useState<string>('0');
  const [savingSale, setSavingSale] = useState(false);
  const [saleSearch, setSaleSearch] = useState('');
  const [quickAddModalOpen, setQuickAddModalOpen] = useState(false);

  // Column 2: Manajemen Pengeluaran form
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [expenseDate, setExpenseDate] = useState(() => today);
  const [expenseItemName, setExpenseItemName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState<string>('0');
  const [savingExpense, setSavingExpense] = useState(false);

  const [busySaleId, setBusySaleId] = useState<number | null>(null);
  const [busyExpenseId, setBusyExpenseId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const productMap = useMemo(() => {
    const map = new Map<number, AdminProduct>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const nextSortOrder = useMemo(() => {
    if (products.length === 0) return 1;
    return Math.max(...products.map((p) => p.sort_order)) + 1;
  }, [products]);

  const selectedProduct = selectedProductId ? productMap.get(Number(selectedProductId)) ?? null : null;

  const effectiveUnitPrice = useMemo(() => {
    if (customUnitPrice.trim() !== '') {
      return Math.max(0, Math.round(Number(customUnitPrice) || 0));
    }
    return selectedProduct?.price ?? 0;
  }, [customUnitPrice, selectedProduct]);

  const numericProduced = Math.max(0, Math.round(Number(producedQty) || 0));
  const numericReturned = Math.max(0, Math.round(Number(returnedQty) || 0));
  const invalidReturn = numericReturned > numericProduced;
  const computedSold = Math.max(0, numericProduced - numericReturned);
  const computedRevenue = computedSold * effectiveUnitPrice;

  // Period filtering
  const { filteredSales, filteredExpenses, periodLabel } = useMemo(() => {
    if (period === 'all') {
      return {
        filteredSales: sales,
        filteredExpenses: expenses,
        periodLabel: 'Semua Periode',
      };
    }

    let start = today;
    let end = today;
    let label = `Hari Ini (${formatShortDateId(today)})`;

    if (period === '7d') {
      start = shiftIsoDate(today, -6);
      end = today;
      label = `7 Hari Terakhir (${formatShortDateId(start)} – ${formatShortDateId(end)})`;
    } else if (period === 'month') {
      start = `${today.slice(0, 8)}01`;
      end = today;
      label = `Bulan Ini (${formatShortDateId(start)} – ${formatShortDateId(end)})`;
    } else if (period === 'custom') {
      start = customStart || '1970-01-01';
      end = customEnd || '2999-12-31';
      label = `${formatShortDateId(start)} – ${formatShortDateId(end)}`;
    }

    return {
      filteredSales: sales.filter((s) => {
        const d = s.sale_date.slice(0, 10);
        return d >= start && d <= end;
      }),
      filteredExpenses: expenses.filter((e) => {
        const d = e.expense_date.slice(0, 10);
        return d >= start && d <= end;
      }),
      periodLabel: label,
    };
  }, [sales, expenses, period, today, customStart, customEnd]);

  const searchedSales = useMemo(() => {
    const q = saleSearch.trim().toLowerCase();
    if (!q) return filteredSales;
    return filteredSales.filter(
      (s) =>
        s.product_name.toLowerCase().includes(q) ||
        s.category_name.toLowerCase().includes(q) ||
        formatShortDateId(s.sale_date).toLowerCase().includes(q),
    );
  }, [filteredSales, saleSearch]);

  const kpi = useMemo(() => {
    let totalProd = 0;
    let totalRet = 0;
    let totalSold = 0;
    let totalRevenue = 0;
    let totalExpenses = 0;

    for (const s of filteredSales) {
      const sold = Math.max(0, s.produced_qty - s.returned_qty);
      totalProd += s.produced_qty;
      totalRet += s.returned_qty;
      totalSold += sold;
      totalRevenue += sold * s.unit_price;
    }

    for (const e of filteredExpenses) {
      totalExpenses += e.amount;
    }

    const netProfit = totalRevenue - totalExpenses;
    const marginRatio = totalRevenue > 0 ? netProfit / totalRevenue : 0;

    return {
      totalProd,
      totalRet,
      totalSold,
      totalRevenue,
      totalExpenses,
      netProfit,
      marginRatio,
    };
  }, [filteredSales, filteredExpenses]);

  function resetSaleForm() {
    setEditingSaleId(null);
    setSelectedProductId('');
    setCustomUnitPrice('');
    setProducedQty('0');
    setReturnedQty('0');
  }

  function startEditSale(record: ProductionSale) {
    setEditingSaleId(record.id);
    setSaleDate(record.sale_date.slice(0, 10));
    setSelectedProductId(record.product_id ? String(record.product_id) : '');
    setCustomUnitPrice(String(record.unit_price));
    setProducedQty(String(record.produced_qty));
    setReturnedQty(String(record.returned_qty));
  }

  async function handleSubmitSale(e: FormEvent) {
    e.preventDefault();
    if (!selectedProduct) {
      toast.error('Silakan pilih produk roti terlebih dahulu.');
      return;
    }
    if (numericProduced <= 0) {
      toast.error('Jumlah produksi harus lebih dari 0.');
      return;
    }
    if (invalidReturn) {
      toast.error('Sisa / Return tidak boleh melebihi jumlah Produksi.');
      return;
    }

    setSavingSale(true);
    try {
      await onSaveSale({
        id: editingSaleId ?? undefined,
        sale_date: saleDate || today,
        product_id: selectedProduct.id,
        product_name: selectedProduct.name,
        category_name: selectedProduct.category_id
          ? (categoryMap.get(selectedProduct.category_id) ?? '')
          : '',
        unit_price: effectiveUnitPrice,
        unit_cost: selectedProduct.cost_price,
        produced_qty: numericProduced,
        returned_qty: numericReturned,
        userId,
      });

      toast.success(
        editingSaleId
          ? `Data produksi "${selectedProduct.name}" diperbarui.`
          : `Data produksi "${selectedProduct.name}" tersimpan.`,
      );
      resetSaleForm();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan data produksi.');
    } finally {
      setSavingSale(false);
    }
  }

  async function handleDeleteSaleRow(record: ProductionSale) {
    const ok = window.confirm(
      `Hapus data produksi "${record.product_name}" (${formatShortDateId(record.sale_date)})?`,
    );
    if (!ok) return;

    setBusySaleId(record.id);
    try {
      await onDeleteSale(record.id);
      if (editingSaleId === record.id) resetSaleForm();
      toast.success('Data produksi dihapus.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setBusySaleId(null);
    }
  }

  function resetExpenseForm() {
    setEditingExpenseId(null);
    setExpenseItemName('');
    setExpenseAmount('0');
  }

  function startEditExpense(exp: ExpenseRecord) {
    setEditingExpenseId(exp.id);
    setExpenseDate(exp.expense_date.slice(0, 10));
    setExpenseItemName(exp.item_name);
    setExpenseAmount(String(exp.amount));
  }

  async function handleSubmitExpense(e: FormEvent) {
    e.preventDefault();
    const trimmed = expenseItemName.trim();
    const parsedAmount = Math.max(0, Math.round(Number(expenseAmount) || 0));

    if (!trimmed) {
      toast.error('Nama barang pengeluaran wajib diisi.');
      return;
    }
    if (parsedAmount <= 0) {
      toast.error('Total harga pengeluaran harus lebih dari Rp 0.');
      return;
    }

    setSavingExpense(true);
    try {
      await onSaveExpense({
        id: editingExpenseId ?? undefined,
        expense_date: expenseDate || today,
        item_name: trimmed,
        amount: parsedAmount,
        userId,
      });
      toast.success(
        editingExpenseId
          ? `Pengeluaran "${trimmed}" diperbarui.`
          : `Pengeluaran "${trimmed}" dicatat.`,
      );
      resetExpenseForm();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.');
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleDeleteExpenseRow(exp: ExpenseRecord) {
    const ok = window.confirm(
      `Hapus pengeluaran "${exp.item_name}" (${formatRupiah(exp.amount)})?`,
    );
    if (!ok) return;

    setBusyExpenseId(exp.id);
    try {
      await onDeleteExpense(exp.id);
      if (editingExpenseId === exp.id) resetExpenseForm();
      toast.success('Data pengeluaran dihapus.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus pengeluaran.');
    } finally {
      setBusyExpenseId(null);
    }
  }

  async function handleExportExcel() {
    setExporting(true);
    try {
      const fileName = await exportFullReportExcel({
        storeName,
        periodLabel,
        products,
        categories,
        sales: filteredSales,
        expenses: filteredExpenses,
      });
      toast.success(`Laporan Excel diunduh: ${fileName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor Excel.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Bar: Period Filter + Export Excel CTA */}
      <div className="flex flex-col gap-3 rounded-[24px] bg-paper p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['today', 'Hari Ini'],
                ['7d', '7 Hari'],
                ['month', 'Bulan Ini'],
                ['all', 'Semua'],
                ['custom', 'Pilih Tanggal'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`h-9 rounded-full px-3.5 text-xs font-bold transition-colors ${
                  period === key
                    ? 'bg-ink text-paper'
                    : 'bg-ground text-ink hover:bg-honey'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                aria-label="Tanggal mulai"
                className="h-9 rounded-full bg-ground px-3 text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
              />
              <span className="text-ink/50">s/d</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                aria-label="Tanggal akhir"
                className="h-9 rounded-full bg-ground px-3 text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
              />
            </div>
          )}

          <p className="text-xs font-medium text-[var(--ink-soft)]">
            Periode aktif: <strong className="text-ink">{periodLabel}</strong>
          </p>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportExcel()}
          className="cbtn cbtn--leaf h-12 shrink-0 px-6 text-sm disabled:opacity-60"
        >
          {exporting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{exporting ? 'Menyiapkan Excel...' : 'Export Excel Rapi (.xlsx)'}</span>
        </button>
      </div>

      {/* 4 Bento KPI Cards */}
      <div className="grid grid-cols-2 gap-[var(--gap)] lg:grid-cols-4">
        <div className="rounded-[22px] bg-leaf p-4 text-paper sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-paper/75">
            Total Omzet
          </p>
          <p className="cr-display mt-1.5 text-2xl tabular-nums text-honey sm:text-3xl">
            {formatRupiah(kpi.totalRevenue)}
          </p>
          <p className="mt-1 text-xs font-medium text-paper/80 tabular-nums">
            {filteredSales.length} catatan penjualan
          </p>
        </div>

        <div className="rounded-[22px] bg-[#fee4e2] p-4 text-[#7a271a] sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#912018]/80">
            Total Pengeluaran
          </p>
          <p className="cr-display mt-1.5 text-2xl tabular-nums text-[#b42318] sm:text-3xl">
            {formatRupiah(kpi.totalExpenses)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#912018]/80 tabular-nums">
            {filteredExpenses.length} catatan belanja
          </p>
        </div>

        <div className="rounded-[22px] bg-honey p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">
            Laba Bersih
          </p>
          <p
            className={`cr-display mt-1.5 text-2xl tabular-nums sm:text-3xl ${
              kpi.netProfit < 0 ? 'text-red-800' : 'text-ink'
            }`}
          >
            {formatRupiah(kpi.netProfit)}
          </p>
          <p className="mt-1 text-xs font-bold text-ink/80 tabular-nums">
            Margin {formatPercent(kpi.marginRatio)}
          </p>
        </div>

        <div className="rounded-[22px] bg-sky p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">
            Laku / Produksi
          </p>
          <p className="cr-display mt-1.5 text-2xl tabular-nums text-ink sm:text-3xl">
            {kpi.totalSold.toLocaleString('id-ID')}{' '}
            <span className="text-base font-bold opacity-70">
              / {kpi.totalProd.toLocaleString('id-ID')}
            </span>
          </p>
          <p className="mt-1 text-xs font-semibold text-ink/80 tabular-nums">
            Sisa / Return: {kpi.totalRet.toLocaleString('id-ID')} pcs
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-[20px] bg-red-50 px-5 py-4 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      {/* 2-Column Layout Matching Reference Image */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* ============================================================
            COLUMN 1: MANAJEMEN PENJUALAN + RIWAYAT PRODUKSI
           ============================================================ */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#dbeafe] text-xs font-extrabold text-[#2563eb]">
              1
            </span>
            <h2 className="cr-display text-xl text-ink">Manajemen Penjualan</h2>
          </div>

          {/* Form Card */}
          <form
            onSubmit={(e) => void handleSubmitSale(e)}
            className="space-y-4 rounded-[24px] bg-paper p-5 shadow-[0_8px_28px_var(--shade)]"
          >
            {editingSaleId && (
              <div className="flex items-center justify-between rounded-[14px] bg-[#eff6ff] px-3.5 py-2 text-xs font-bold text-[#1d4ed8]">
                <span>Sedang mengedit data produksi #{editingSaleId}</span>
                <button
                  type="button"
                  onClick={resetSaleForm}
                  className="inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-0.5 text-[11px] text-ink hover:bg-ground"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Batal
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="sale-date"
                className="block text-[11px] font-bold uppercase tracking-wider text-ink/60"
              >
                Tanggal
              </label>
              <input
                id="sale-date"
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-[14px] border border-ink/10 bg-ground/45 px-4 text-sm font-bold text-ink focus:border-leaf focus:bg-paper focus:outline-none focus:ring-2 focus:ring-leaf/25"
              />
            </div>

            <div>
              <label
                htmlFor="sale-product"
                className="block text-[11px] font-bold uppercase tracking-wider text-ink/60"
              >
                Nama Produk
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  id="sale-product"
                  required
                  value={selectedProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProductId(nextId);
                    const found = productMap.get(Number(nextId));
                    setCustomUnitPrice(found ? String(found.price) : '');
                  }}
                  className="h-12 flex-1 rounded-[14px] border border-ink/10 bg-paper px-3.5 text-sm font-semibold text-ink focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25"
                >
                  <option value="">-- Pilih Roti --</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name} ({formatRupiah(p.price)})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setQuickAddModalOpen(true)}
                  title="Tambah produk roti baru"
                  aria-label="Tambah produk roti baru"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#eff6ff] text-[#2563eb] transition-colors hover:bg-[#dbeafe]"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {selectedProduct && (
              <div className="flex items-center justify-between gap-3 rounded-[14px] bg-ground/60 px-3.5 py-2">
                <span className="text-xs font-semibold text-ink/70">
                  Harga Satuan (bisa diubah jika harga khusus)
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-ink/60">Rp</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={customUnitPrice}
                    onChange={(e) => setCustomUnitPrice(e.target.value)}
                    aria-label="Harga satuan roti"
                    className="h-8 w-24 rounded-[10px] bg-paper px-2.5 text-right text-xs font-bold tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                </div>
              </div>
            )}

            {/* Produksi & Sisa / Return dual tinted boxes */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sale-produced"
                  className="block text-[11px] font-bold uppercase tracking-wider text-ink/60"
                >
                  Produksi
                </label>
                <input
                  id="sale-produced"
                  type="number"
                  min={0}
                  required
                  value={producedQty}
                  onChange={(e) => setProducedQty(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mt-1.5 h-13 w-full rounded-[14px] border border-[#bfdbfe] bg-[#eff6ff] px-4 text-lg font-extrabold tabular-nums text-[#1e3a8a] focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/25"
                />
              </div>

              <div>
                <label
                  htmlFor="sale-returned"
                  className="block text-[11px] font-bold uppercase tracking-wider text-ink/60"
                >
                  Sisa / Return
                </label>
                <input
                  id="sale-returned"
                  type="number"
                  min={0}
                  max={numericProduced || undefined}
                  required
                  value={returnedQty}
                  onChange={(e) => setReturnedQty(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mt-1.5 h-13 w-full rounded-[14px] border border-[#fecaca] bg-[#fef2f2] px-4 text-lg font-extrabold tabular-nums text-[#991b1b] focus:border-[#dc2626] focus:outline-none focus:ring-2 focus:ring-[#dc2626]/25"
                />
              </div>
            </div>

            {invalidReturn && (
              <p className="text-xs font-bold text-red-700">
                Jumlah Sisa / Return tidak boleh lebih besar dari Produksi.
              </p>
            )}

            {/* Live Sold & Estimated Revenue Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ground pt-3.5 text-xs">
              <span className="font-medium text-ink/70">
                Terjual:{' '}
                <strong className="font-extrabold tabular-nums text-leaf">
                  {computedSold.toLocaleString('id-ID')} {selectedProduct?.unit || 'pcs'}
                </strong>
              </span>
              <span className="font-medium text-ink/70">
                Est. Pendapatan:{' '}
                <strong className="font-extrabold tabular-nums text-leaf">
                  {formatRupiah(computedRevenue)}
                </strong>
              </span>
            </div>

            <button
              type="submit"
              disabled={savingSale || invalidReturn}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#3b82f6] text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(59,130,246,0.65)] transition-all hover:bg-[#2563eb] active:scale-[0.99] disabled:opacity-60"
            >
              {savingSale && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{editingSaleId ? 'Simpan Perubahan' : 'Simpan'}</span>
            </button>
          </form>

          {/* Riwayat Produksi Card */}
          <div className="overflow-hidden rounded-[24px] bg-paper p-5 shadow-[0_8px_28px_var(--shade)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <h3 className="cr-display text-lg text-ink">Riwayat Produksi</h3>
                <span className="rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#2563eb]">
                  {searchedSales.length} Data
                </span>
              </div>

              <div className="relative w-full sm:w-44">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink/40"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={saleSearch}
                  onChange={(e) => setSaleSearch(e.target.value)}
                  placeholder="Cari roti..."
                  className="h-9 w-full rounded-full border border-ink/10 bg-ground/40 pr-3 pl-8 text-xs font-medium text-ink placeholder:text-ink/45 focus:border-leaf focus:bg-paper focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[490px] text-left text-xs">
                <thead>
                  <tr className="border-y border-ground bg-ground/45 text-[10px] font-bold uppercase tracking-wider text-ink/60">
                    <th className="px-2.5 py-2.5">Tanggal</th>
                    <th className="px-2.5 py-2.5">Produk</th>
                    <th className="px-2 py-2.5 text-right">Prod</th>
                    <th className="px-2 py-2.5 text-right">Laku</th>
                    <th className="px-2 py-2.5 text-right">Sisa</th>
                    <th className="px-2.5 py-2.5 text-right">Omzet</th>
                    <th className="px-2 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ground">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-ink/50">
                        Memuat riwayat produksi...
                      </td>
                    </tr>
                  ) : searchedSales.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs italic text-ink/45">
                        Data tidak ditemukan.
                      </td>
                    </tr>
                  ) : (
                    searchedSales.map((row) => {
                      const sold = Math.max(0, row.produced_qty - row.returned_qty);
                      const omzet = sold * row.unit_price;
                      const busy = busySaleId === row.id;
                      return (
                        <tr
                          key={row.id}
                          className={`transition-colors hover:bg-ground/40 ${
                            editingSaleId === row.id ? 'bg-[#eff6ff]/70' : ''
                          }`}
                        >
                          <td className="whitespace-nowrap px-2.5 py-3 text-[11px] font-medium text-ink/70">
                            {formatShortDateId(row.sale_date)}
                          </td>
                          <td className="px-2.5 py-3 font-bold text-ink">
                            <span className="block truncate max-w-[140px]" title={row.product_name}>
                              {row.product_name}
                            </span>
                          </td>
                          <td className="px-2 py-3 text-right font-semibold tabular-nums text-ink">
                            {row.produced_qty}
                          </td>
                          <td className="px-2 py-3 text-right font-extrabold tabular-nums text-leaf">
                            {sold}
                          </td>
                          <td
                            className={`px-2 py-3 text-right font-semibold tabular-nums ${
                              row.returned_qty > 0 ? 'text-red-700' : 'text-ink/45'
                            }`}
                          >
                            {row.returned_qty}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-right font-bold tabular-nums text-ink">
                            {formatRupiah(omzet)}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => startEditSale(row)}
                                aria-label={`Edit ${row.product_name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-ground text-ink hover:bg-sky"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteSaleRow(row)}
                                aria-label={`Hapus ${row.product_name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-ground text-ink/70 hover:bg-red-100 hover:text-red-700"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ============================================================
            COLUMN 2: MANAJEMEN PENGELUARAN + RIWAYAT BELANJA
           ============================================================ */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fee2e2] text-xs font-extrabold text-[#dc2626]">
              2
            </span>
            <h2 className="cr-display text-xl text-ink">Manajemen Pengeluaran</h2>
          </div>

          {/* Catat Pengeluaran Card */}
          <form
            onSubmit={(e) => void handleSubmitExpense(e)}
            className="space-y-4 rounded-[24px] bg-paper p-5 shadow-[0_8px_28px_var(--shade)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fee2e2] text-[#dc2626]">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-ink">
                  {editingExpenseId ? `Edit Pengeluaran #${editingExpenseId}` : 'Catat Pengeluaran'}
                </span>
              </div>

              {editingExpenseId && (
                <button
                  type="button"
                  onClick={resetExpenseForm}
                  className="inline-flex items-center gap-1 rounded-full bg-ground px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-honey"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Batal
                </button>
              )}
            </div>

            <div>
              <label htmlFor="exp-date" className="block text-xs font-bold text-ink/70">
                Tanggal
              </label>
              <input
                id="exp-date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-[14px] border border-ink/10 bg-ground/45 px-4 text-sm font-bold text-ink focus:border-[#dc2626] focus:bg-paper focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20"
              />
            </div>

            <div>
              <label htmlFor="exp-name" className="block text-xs font-bold text-ink/70">
                Nama Barang
              </label>
              <input
                id="exp-name"
                type="text"
                required
                value={expenseItemName}
                onChange={(e) => setExpenseItemName(e.target.value)}
                placeholder="Cth: Tepung, Gas, Listrik, Mentega"
                className="mt-1.5 h-12 w-full rounded-[14px] border border-ink/10 bg-ground/45 px-4 text-sm font-medium text-ink placeholder:text-ink/40 focus:border-[#dc2626] focus:bg-paper focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20"
              />
            </div>

            <div>
              <label htmlFor="exp-amount" className="block text-xs font-bold text-ink/70">
                Total Harga (Rp)
              </label>
              <input
                id="exp-amount"
                type="number"
                min={0}
                step={500}
                required
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-1.5 h-12 w-full rounded-[14px] border border-ink/10 bg-ground/45 px-4 text-base font-extrabold tabular-nums text-ink focus:border-[#dc2626] focus:bg-paper focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingExpense}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#dc2626] text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(220,38,38,0.65)] transition-all hover:bg-[#b91c1c] active:scale-[0.99] disabled:opacity-60"
            >
              {savingExpense && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{editingExpenseId ? 'Simpan Perubahan' : 'Simpan Pengeluaran'}</span>
            </button>
          </form>

          {/* Riwayat Belanja Card */}
          <div className="overflow-hidden rounded-[24px] bg-paper p-5 shadow-[0_8px_28px_var(--shade)]">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fee2e2] text-[#dc2626]">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="cr-display text-lg text-ink">Riwayat Belanja</h3>
                <span className="rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#b91c1c]">
                  {filteredExpenses.length} Data
                </span>
              </div>

              <button
                type="button"
                onClick={() => void onReloadFinance()}
                aria-label="Muat ulang riwayat belanja"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-ground text-ink/70 hover:bg-honey hover:text-ink"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-ink/50">
                Memuat riwayat belanja...
              </div>
            ) : filteredExpenses.length === 0 ? (
              <div className="py-10 text-center text-xs italic text-ink/45">
                Belum ada data.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[380px] text-left text-xs">
                  <thead>
                    <tr className="border-y border-ground bg-ground/45 text-[10px] font-bold uppercase tracking-wider text-ink/60">
                      <th className="px-2.5 py-2.5">Tanggal</th>
                      <th className="px-2.5 py-2.5">Nama Barang</th>
                      <th className="px-2.5 py-2.5 text-right">Total Harga</th>
                      <th className="px-2 py-2.5 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ground">
                    {filteredExpenses.map((exp) => {
                      const busy = busyExpenseId === exp.id;
                      return (
                        <tr
                          key={exp.id}
                          className={`transition-colors hover:bg-ground/40 ${
                            editingExpenseId === exp.id ? 'bg-[#fef2f2]' : ''
                          }`}
                        >
                          <td className="whitespace-nowrap px-2.5 py-3 text-[11px] font-medium text-ink/70">
                            {formatShortDateId(exp.expense_date)}
                          </td>
                          <td className="px-2.5 py-3 font-bold text-ink">{exp.item_name}</td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-right font-extrabold tabular-nums text-[#b91c1c]">
                            {formatRupiah(exp.amount)}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => startEditExpense(exp)}
                                aria-label={`Edit ${exp.item_name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-ground text-ink hover:bg-sky"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeleteExpenseRow(exp)}
                                aria-label={`Hapus ${exp.item_name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-ground text-ink/70 hover:bg-red-100 hover:text-red-700"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Add Product Modal triggered from the "+" button next to Pilih Roti */}
      <ProductFormModal
        open={quickAddModalOpen}
        product={null}
        categories={categories}
        defaultSortOrder={nextSortOrder}
        onClose={() => setQuickAddModalOpen(false)}
        onSaved={async (msg) => {
          await onProductsReload();
          toast.success(msg);
        }}
      />
    </div>
  );
}
