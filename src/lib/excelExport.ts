import type { Workbook, Worksheet, Cell, FillPattern, Borders, Alignment } from 'exceljs';
import type { AdminProduct, Category, ExpenseRecord, ProductionSale } from '../types/database';
import { formatShortDateId, getTodayIsoDate } from './format';

const COLORS = {
  leaf: 'FF02614A',
  leafDark: 'FF014A38',
  honey: 'FFFFB951',
  honeySoft: 'FFFFF4DE',
  ground: 'FFF4F5EE',
  white: 'FFFFFFFF',
  ink: 'FF0A1317',
  muted: 'FF556065',
  border: 'FFD4D8CC',
  greenBg: 'FFDCFCE7',
  greenText: 'FF166534',
  amberBg: 'FFFEF3C7',
  amberText: 'FF92400E',
  redBg: 'FFFEE2E2',
  redText: 'FF991B1B',
  blueTab: 'FF3B82F6',
  redTab: 'FFDC2626',
};

const IDR_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';
const QTY_FMT = '#,##0';
const PCT_FMT = '0.0%';

const THIN_BORDER: Partial<Borders> = {
  top: { style: 'thin', color: { argb: COLORS.border } },
  left: { style: 'thin', color: { argb: COLORS.border } },
  bottom: { style: 'thin', color: { argb: COLORS.border } },
  right: { style: 'thin', color: { argb: COLORS.border } },
};

const TOTAL_BORDER: Partial<Borders> = {
  top: { style: 'medium', color: { argb: COLORS.leaf } },
  left: { style: 'thin', color: { argb: COLORS.border } },
  bottom: { style: 'double', color: { argb: COLORS.leaf } },
  right: { style: 'thin', color: { argb: COLORS.border } },
};

function solidFill(argb: string): FillPattern {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

function styleBanner(
  ws: Worksheet,
  colCount: number,
  storeName: string,
  title: string,
  subtitle: string,
  accentArgb = COLORS.leaf,
): number {
  const lastCol = ws.getColumn(colCount).letter;

  ws.mergeCells(`A1:${lastCol}1`);
  const titleCell = ws.getCell('A1');
  titleCell.value = `${storeName.toUpperCase()} — ${title}`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: COLORS.white } };
  titleCell.fill = solidFill(accentArgb);
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 34;

  ws.mergeCells(`A2:${lastCol}2`);
  const subCell = ws.getCell('A2');
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.ink } };
  subCell.fill = solidFill(COLORS.honeySoft);
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;

  ws.getRow(3).height = 8;
  return 4;
}

function styleTableHeader(
  ws: Worksheet,
  rowNum: number,
  headers: string[],
  bgArgb = COLORS.leaf,
): void {
  const row = ws.getRow(rowNum);
  row.height = 28;
  headers.forEach((label, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = label;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: COLORS.white } };
    cell.fill = solidFill(bgArgb);
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function styleDataCell(
  cell: Cell,
  opts: {
    align?: Alignment['horizontal'];
    numFmt?: string;
    bold?: boolean;
    zebra?: boolean;
    color?: string;
    bg?: string;
  } = {},
): void {
  cell.font = {
    name: 'Calibri',
    size: 10,
    bold: Boolean(opts.bold),
    color: { argb: opts.color ?? COLORS.ink },
  };
  cell.fill = solidFill(opts.bg ?? (opts.zebra ? COLORS.ground : COLORS.white));
  cell.alignment = {
    vertical: 'middle',
    horizontal: opts.align ?? 'left',
    wrapText: true,
  };
  if (opts.numFmt) cell.numFmt = opts.numFmt;
  cell.border = THIN_BORDER;
}

function styleTotalCell(
  cell: Cell,
  opts: { align?: Alignment['horizontal']; numFmt?: string; color?: string } = {},
): void {
  cell.font = {
    name: 'Calibri',
    size: 10.5,
    bold: true,
    color: { argb: opts.color ?? COLORS.leafDark },
  };
  cell.fill = solidFill(COLORS.honeySoft);
  cell.alignment = { vertical: 'middle', horizontal: opts.align ?? 'right' };
  if (opts.numFmt) cell.numFmt = opts.numFmt;
  cell.border = TOTAL_BORDER;
}

function configurePrintAndView(
  ws: Worksheet,
  freezeRow: number,
  colWidths: number[],
  orientation: 'landscape' | 'portrait' = 'landscape',
): void {
  colWidths.forEach((width, idx) => {
    ws.getColumn(idx + 1).width = width;
  });
  ws.views = [{ state: 'frozen', ySplit: freezeRow, showGridLines: true }];
  ws.pageSetup = {
    orientation,
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
  };
}

function getStockStatus(p: AdminProduct): { label: string; bg: string; fg: string } {
  if (!p.is_available || p.stock_qty <= 0) {
    return { label: 'Habis', bg: COLORS.redBg, fg: COLORS.redText };
  }
  if (p.stock_qty <= p.min_stock) {
    return { label: 'Menipis', bg: COLORS.amberBg, fg: COLORS.amberText };
  }
  return { label: 'Aman', bg: COLORS.greenBg, fg: COLORS.greenText };
}

function buildProductsSheet(
  wb: Workbook,
  storeName: string,
  products: AdminProduct[],
  categories: Category[],
  generatedAtText: string,
): { sheetName: string; totalRow: number } {
  const sheetName = 'Katalog & Stok';
  const ws = wb.addWorksheet(sheetName, { properties: { tabColor: { argb: COLORS.leaf } } });

  const catMap = new Map<number, string>();
  for (const c of categories) catMap.set(c.id, c.name);

  const headers = [
    'No',
    'SKU',
    'Nama Produk',
    'Kategori',
    'Satuan',
    'Modal (HPP)',
    'Harga Jual',
    'Laba / Unit',
    'Margin (%)',
    'Stok',
    'Min. Stok',
    'Nilai Stok Modal',
    'Nilai Stok Jual',
    'Potensi Laba Stok',
    'Status Stok',
    'Katalog Publik',
    'Label',
  ];

  const headerRow = styleBanner(
    ws,
    headers.length,
    storeName,
    'MANAJEMEN PRODUK, HPP & STOK',
    `Dicetak pada ${generatedAtText} · Total ${products.length} varian produk`,
  );

  styleTableHeader(ws, headerRow, headers);

  const firstDataRow = headerRow + 1;
  products.forEach((p, idx) => {
    const r = firstDataRow + idx;
    const zebra = idx % 2 === 1;
    const row = ws.getRow(r);
    row.height = 22;

    const unitMargin = p.price - p.cost_price;
    const marginRatio = p.price > 0 ? unitMargin / p.price : 0;
    const stockCostVal = p.cost_price * p.stock_qty;
    const stockSellVal = p.price * p.stock_qty;
    const stockProfitVal = stockSellVal - stockCostVal;
    const status = getStockStatus(p);

    row.getCell(1).value = idx + 1;
    styleDataCell(row.getCell(1), { align: 'center', zebra });

    row.getCell(2).value = p.sku || `WR-${String(p.id).padStart(3, '0')}`;
    styleDataCell(row.getCell(2), { align: 'center', zebra, color: COLORS.muted });

    row.getCell(3).value = p.name;
    styleDataCell(row.getCell(3), { align: 'left', bold: true, zebra });

    row.getCell(4).value = p.category_id ? (catMap.get(p.category_id) ?? 'Tanpa Kategori') : 'Tanpa Kategori';
    styleDataCell(row.getCell(4), { align: 'left', zebra });

    row.getCell(5).value = p.unit || 'pcs';
    styleDataCell(row.getCell(5), { align: 'center', zebra });

    row.getCell(6).value = p.cost_price;
    styleDataCell(row.getCell(6), { align: 'right', numFmt: IDR_FMT, zebra });

    row.getCell(7).value = p.price;
    styleDataCell(row.getCell(7), { align: 'right', numFmt: IDR_FMT, bold: true, zebra });

    row.getCell(8).value = { formula: `G${r}-F${r}`, result: unitMargin };
    styleDataCell(row.getCell(8), {
      align: 'right',
      numFmt: IDR_FMT,
      zebra,
      color: unitMargin < 0 ? COLORS.redText : COLORS.greenText,
      bold: true,
    });

    row.getCell(9).value = { formula: `IF(G${r}>0,(G${r}-F${r})/G${r},0)`, result: marginRatio };
    styleDataCell(row.getCell(9), { align: 'right', numFmt: PCT_FMT, zebra });

    row.getCell(10).value = p.stock_qty;
    styleDataCell(row.getCell(10), { align: 'right', numFmt: QTY_FMT, bold: true, zebra });

    row.getCell(11).value = p.min_stock;
    styleDataCell(row.getCell(11), { align: 'right', numFmt: QTY_FMT, zebra, color: COLORS.muted });

    row.getCell(12).value = { formula: `F${r}*J${r}`, result: stockCostVal };
    styleDataCell(row.getCell(12), { align: 'right', numFmt: IDR_FMT, zebra });

    row.getCell(13).value = { formula: `G${r}*J${r}`, result: stockSellVal };
    styleDataCell(row.getCell(13), { align: 'right', numFmt: IDR_FMT, zebra });

    row.getCell(14).value = { formula: `M${r}-L${r}`, result: stockProfitVal };
    styleDataCell(row.getCell(14), {
      align: 'right',
      numFmt: IDR_FMT,
      zebra,
      color: stockProfitVal < 0 ? COLORS.redText : COLORS.greenText,
    });

    row.getCell(15).value = status.label;
    styleDataCell(row.getCell(15), { align: 'center', bold: true, bg: status.bg, color: status.fg });

    row.getCell(16).value = p.is_active ? 'Tampil' : 'Sembunyi';
    styleDataCell(row.getCell(16), { align: 'center', zebra });

    row.getCell(17).value = p.badge ?? '-';
    styleDataCell(row.getCell(17), { align: 'center', zebra });
  });

  const lastDataRow = Math.max(firstDataRow, firstDataRow + products.length - 1);
  const totalRow = products.length > 0 ? lastDataRow + 1 : firstDataRow;
  const tRow = ws.getRow(totalRow);
  tRow.height = 26;

  const totalStock = products.reduce((s, p) => s + p.stock_qty, 0);
  const totalStockCost = products.reduce((s, p) => s + p.cost_price * p.stock_qty, 0);
  const totalStockSell = products.reduce((s, p) => s + p.price * p.stock_qty, 0);
  const totalStockProfit = totalStockSell - totalStockCost;
  const avgMargin = totalStockSell > 0 ? totalStockProfit / totalStockSell : 0;

  ws.mergeCells(`A${totalRow}:G${totalRow}`);
  tRow.getCell(1).value = `TOTAL (${products.length} VARIAN PRODUK)`;
  for (let c = 1; c <= headers.length; c++) {
    styleTotalCell(tRow.getCell(c), { align: c === 1 ? 'right' : 'right' });
  }

  if (products.length > 0) {
    tRow.getCell(9).value = {
      formula: `IF(M${totalRow}>0,(M${totalRow}-L${totalRow})/M${totalRow},0)`,
      result: avgMargin,
    };
    styleTotalCell(tRow.getCell(9), { align: 'right', numFmt: PCT_FMT });

    tRow.getCell(10).value = { formula: `SUM(J${firstDataRow}:J${lastDataRow})`, result: totalStock };
    styleTotalCell(tRow.getCell(10), { align: 'right', numFmt: QTY_FMT });

    tRow.getCell(12).value = {
      formula: `SUM(L${firstDataRow}:L${lastDataRow})`,
      result: totalStockCost,
    };
    styleTotalCell(tRow.getCell(12), { align: 'right', numFmt: IDR_FMT });

    tRow.getCell(13).value = {
      formula: `SUM(M${firstDataRow}:M${lastDataRow})`,
      result: totalStockSell,
    };
    styleTotalCell(tRow.getCell(13), { align: 'right', numFmt: IDR_FMT });

    tRow.getCell(14).value = {
      formula: `SUM(N${firstDataRow}:N${lastDataRow})`,
      result: totalStockProfit,
    };
    styleTotalCell(tRow.getCell(14), { align: 'right', numFmt: IDR_FMT });
  }

  ws.autoFilter = {
    from: { row: headerRow, column: 1 },
    to: { row: lastDataRow, column: headers.length },
  };

  configurePrintAndView(ws, headerRow, [
    7, 12, 26, 19, 11, 16, 16, 16, 14, 10, 13, 19, 19, 20, 15, 17, 12,
  ]);

  return { sheetName, totalRow };
}

function buildProductionSalesSheet(
  wb: Workbook,
  storeName: string,
  periodLabel: string,
  sales: ProductionSale[],
  generatedAtText: string,
): { sheetName: string; totalRow: number } {
  const sheetName = 'Riwayat Produksi';
  const ws = wb.addWorksheet(sheetName, { properties: { tabColor: { argb: COLORS.blueTab } } });

  const headers = [
    'No',
    'Tanggal',
    'Nama Produk',
    'Kategori',
    'Harga Satuan',
    'Produksi',
    'Sisa / Return',
    'Laku (Terjual)',
    'Omzet',
    '% Laku',
  ];

  const headerRow = styleBanner(
    ws,
    headers.length,
    storeName,
    'RIWAYAT PRODUKSI & PENJUALAN',
    `Periode: ${periodLabel} · Dicetak pada ${generatedAtText}`,
  );
  styleTableHeader(ws, headerRow, headers);

  const firstDataRow = headerRow + 1;

  sales.forEach((rowItem, idx) => {
    const r = firstDataRow + idx;
    const zebra = idx % 2 === 1;
    const row = ws.getRow(r);
    row.height = 22;

    const sold = Math.max(0, rowItem.produced_qty - rowItem.returned_qty);
    const rev = sold * rowItem.unit_price;
    const ratio = rowItem.produced_qty > 0 ? sold / rowItem.produced_qty : 0;

    row.getCell(1).value = idx + 1;
    styleDataCell(row.getCell(1), { align: 'center', zebra });

    row.getCell(2).value = formatShortDateId(rowItem.sale_date);
    styleDataCell(row.getCell(2), { align: 'center', zebra });

    row.getCell(3).value = rowItem.product_name;
    styleDataCell(row.getCell(3), { align: 'left', bold: true, zebra });

    row.getCell(4).value = rowItem.category_name || '-';
    styleDataCell(row.getCell(4), { align: 'left', zebra, color: COLORS.muted });

    row.getCell(5).value = rowItem.unit_price;
    styleDataCell(row.getCell(5), { align: 'right', numFmt: IDR_FMT, zebra });

    row.getCell(6).value = rowItem.produced_qty;
    styleDataCell(row.getCell(6), { align: 'right', numFmt: QTY_FMT, bold: true, zebra });

    row.getCell(7).value = rowItem.returned_qty;
    styleDataCell(row.getCell(7), {
      align: 'right',
      numFmt: QTY_FMT,
      zebra,
      color: rowItem.returned_qty > 0 ? COLORS.redText : COLORS.muted,
    });

    row.getCell(8).value = { formula: `F${r}-G${r}`, result: sold };
    styleDataCell(row.getCell(8), {
      align: 'right',
      numFmt: QTY_FMT,
      bold: true,
      zebra,
      color: COLORS.greenText,
    });

    row.getCell(9).value = { formula: `H${r}*E${r}`, result: rev };
    styleDataCell(row.getCell(9), {
      align: 'right',
      numFmt: IDR_FMT,
      bold: true,
      zebra,
      color: COLORS.leafDark,
    });

    row.getCell(10).value = { formula: `IF(F${r}>0,H${r}/F${r},0)`, result: ratio };
    styleDataCell(row.getCell(10), { align: 'right', numFmt: PCT_FMT, zebra });
  });

  const lastDataRow = Math.max(firstDataRow, firstDataRow + sales.length - 1);
  const totalRow = sales.length > 0 ? lastDataRow + 1 : firstDataRow;
  const tRow = ws.getRow(totalRow);
  tRow.height = 26;

  ws.mergeCells(`A${totalRow}:E${totalRow}`);
  tRow.getCell(1).value =
    sales.length > 0
      ? `TOTAL (${sales.length} CATATAN PRODUKSI)`
      : 'Belum ada data produksi pada periode ini';

  for (let c = 1; c <= headers.length; c++) {
    styleTotalCell(tRow.getCell(c), { align: 'right' });
  }

  if (sales.length > 0) {
    const sumProd = sales.reduce((s, x) => s + x.produced_qty, 0);
    const sumRet = sales.reduce((s, x) => s + x.returned_qty, 0);
    const sumSold = sales.reduce((s, x) => s + (x.produced_qty - x.returned_qty), 0);
    const sumRev = sales.reduce(
      (s, x) => s + (x.produced_qty - x.returned_qty) * x.unit_price,
      0,
    );
    const totalRatio = sumProd > 0 ? sumSold / sumProd : 0;

    tRow.getCell(6).value = { formula: `SUM(F${firstDataRow}:F${lastDataRow})`, result: sumProd };
    styleTotalCell(tRow.getCell(6), { align: 'right', numFmt: QTY_FMT });

    tRow.getCell(7).value = { formula: `SUM(G${firstDataRow}:G${lastDataRow})`, result: sumRet };
    styleTotalCell(tRow.getCell(7), {
      align: 'right',
      numFmt: QTY_FMT,
      color: sumRet > 0 ? COLORS.redText : COLORS.leafDark,
    });

    tRow.getCell(8).value = { formula: `SUM(H${firstDataRow}:H${lastDataRow})`, result: sumSold };
    styleTotalCell(tRow.getCell(8), { align: 'right', numFmt: QTY_FMT, color: COLORS.greenText });

    tRow.getCell(9).value = { formula: `SUM(I${firstDataRow}:I${lastDataRow})`, result: sumRev };
    styleTotalCell(tRow.getCell(9), { align: 'right', numFmt: IDR_FMT });

    tRow.getCell(10).value = {
      formula: `IF(F${totalRow}>0,H${totalRow}/F${totalRow},0)`,
      result: totalRatio,
    };
    styleTotalCell(tRow.getCell(10), { align: 'right', numFmt: PCT_FMT });
  }

  ws.autoFilter = {
    from: { row: headerRow, column: 1 },
    to: { row: lastDataRow, column: headers.length },
  };

  configurePrintAndView(ws, headerRow, [7, 15, 26, 19, 16, 13, 16, 16, 18, 12]);

  return { sheetName, totalRow };
}

function buildExpensesSheet(
  wb: Workbook,
  storeName: string,
  periodLabel: string,
  expenses: ExpenseRecord[],
  generatedAtText: string,
): { sheetName: string; totalRow: number } {
  const sheetName = 'Riwayat Pengeluaran';
  const ws = wb.addWorksheet(sheetName, { properties: { tabColor: { argb: COLORS.redTab } } });

  const headers = ['No', 'Tanggal', 'Nama Barang / Kebutuhan', 'Total Harga (Rp)', 'Catatan'];

  const headerRow = styleBanner(
    ws,
    headers.length,
    storeName,
    'RIWAYAT BELANJA & PENGELUARAN',
    `Periode: ${periodLabel} · Dicetak pada ${generatedAtText}`,
    COLORS.redTab,
  );
  styleTableHeader(ws, headerRow, headers, COLORS.redTab);

  const firstDataRow = headerRow + 1;

  expenses.forEach((exp, idx) => {
    const r = firstDataRow + idx;
    const zebra = idx % 2 === 1;
    const row = ws.getRow(r);
    row.height = 22;

    row.getCell(1).value = idx + 1;
    styleDataCell(row.getCell(1), { align: 'center', zebra });

    row.getCell(2).value = formatShortDateId(exp.expense_date);
    styleDataCell(row.getCell(2), { align: 'center', zebra });

    row.getCell(3).value = exp.item_name;
    styleDataCell(row.getCell(3), { align: 'left', bold: true, zebra });

    row.getCell(4).value = exp.amount;
    styleDataCell(row.getCell(4), {
      align: 'right',
      numFmt: IDR_FMT,
      bold: true,
      zebra,
      color: COLORS.redText,
    });

    row.getCell(5).value = exp.notes || '-';
    styleDataCell(row.getCell(5), { align: 'left', zebra, color: COLORS.muted });
  });

  const lastDataRow = Math.max(firstDataRow, firstDataRow + expenses.length - 1);
  const totalRow = expenses.length > 0 ? lastDataRow + 1 : firstDataRow;
  const tRow = ws.getRow(totalRow);
  tRow.height = 26;

  ws.mergeCells(`A${totalRow}:C${totalRow}`);
  tRow.getCell(1).value =
    expenses.length > 0
      ? `TOTAL PENGELUARAN (${expenses.length} BELANJA)`
      : 'Belum ada data pengeluaran pada periode ini';

  for (let c = 1; c <= headers.length; c++) {
    styleTotalCell(tRow.getCell(c), { align: 'right' });
  }

  if (expenses.length > 0) {
    const sumAmount = expenses.reduce((s, x) => s + x.amount, 0);
    tRow.getCell(4).value = {
      formula: `SUM(D${firstDataRow}:D${lastDataRow})`,
      result: sumAmount,
    };
    styleTotalCell(tRow.getCell(4), { align: 'right', numFmt: IDR_FMT, color: COLORS.redText });
  }

  ws.autoFilter = {
    from: { row: headerRow, column: 1 },
    to: { row: lastDataRow, column: headers.length },
  };

  configurePrintAndView(ws, headerRow, [7, 16, 34, 22, 30], 'portrait');

  return { sheetName, totalRow };
}

function populateSummarySheet(
  ws: Worksheet,
  storeName: string,
  periodLabel: string,
  products: AdminProduct[],
  sales: ProductionSale[],
  expenses: ExpenseRecord[],
  salesMeta: { sheetName: string; totalRow: number },
  expensesMeta: { sheetName: string; totalRow: number },
  productsMeta: { sheetName: string; totalRow: number },
  generatedAtText: string,
): void {
  let rowCursor = styleBanner(
    ws,
    6,
    storeName,
    'RINGKASAN PENJUALAN, PENGELUARAN & LABA',
    `Periode: ${periodLabel} · Dicetak pada ${generatedAtText}`,
  );

  // Section 1: Ringkasan Keuangan (Omzet - Pengeluaran = Laba Bersih)
  ws.mergeCells(`A${rowCursor}:F${rowCursor}`);
  const sec1 = ws.getCell(`A${rowCursor}`);
  sec1.value = '1. RINGKASAN KEUANGAN PERIODE TERPILIH';
  sec1.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.white } };
  sec1.fill = solidFill(COLORS.leaf);
  sec1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(rowCursor).height = 24;
  rowCursor += 1;

  const hasSales = sales.length > 0;
  const hasExpenses = expenses.length > 0;
  const sumProd = sales.reduce((s, x) => s + x.produced_qty, 0);
  const sumRet = sales.reduce((s, x) => s + x.returned_qty, 0);
  const sumSold = sales.reduce((s, x) => s + (x.produced_qty - x.returned_qty), 0);
  const sumRev = sales.reduce(
    (s, x) => s + (x.produced_qty - x.returned_qty) * x.unit_price,
    0,
  );
  const sumExp = expenses.reduce((s, x) => s + x.amount, 0);
  const netProfit = sumRev - sumExp;
  const margin = sumRev > 0 ? netProfit / sumRev : 0;
  const sellThrough = sumProd > 0 ? sumSold / sumProd : 0;

  const sRef = `'${salesMeta.sheetName}'`;
  const sr = salesMeta.totalRow;
  const eRef = `'${expensesMeta.sheetName}'`;
  const er = expensesMeta.totalRow;

  const revRowNum = rowCursor;
  const expRowNum = rowCursor + 1;
  const profitRowNum = rowCursor + 2;

  const kpiRows: Array<{
    label: string;
    value: number | { formula: string; result: number };
    numFmt: string;
    note: string;
    highlight?: boolean;
    color?: string;
  }> = [
    {
      label: 'Total Omzet Penjualan',
      value: hasSales ? { formula: `${sRef}!I${sr}`, result: sumRev } : 0,
      numFmt: IDR_FMT,
      note: `Dari ${sales.length} catatan produksi & penjualan`,
      highlight: true,
      color: COLORS.leafDark,
    },
    {
      label: 'Total Pengeluaran (Belanja)',
      value: hasExpenses ? { formula: `${eRef}!D${er}`, result: sumExp } : 0,
      numFmt: IDR_FMT,
      note: `Dari ${expenses.length} catatan belanja bahan & operasional`,
      color: COLORS.redText,
    },
    {
      label: 'Laba Bersih (Omzet − Pengeluaran)',
      value: { formula: `C${revRowNum}-C${expRowNum}`, result: netProfit },
      numFmt: IDR_FMT,
      note: 'Selisih omzet penjualan dikurangi total pengeluaran',
      highlight: true,
      color: netProfit < 0 ? COLORS.redText : COLORS.greenText,
    },
    {
      label: 'Margin Laba Bersih (%)',
      value: {
        formula: `IF(C${revRowNum}>0,C${profitRowNum}/C${revRowNum},0)`,
        result: margin,
      },
      numFmt: PCT_FMT,
      note: 'Persentase keuntungan bersih terhadap total omzet',
    },
    {
      label: 'Total Produksi (pcs)',
      value: hasSales ? { formula: `${sRef}!F${sr}`, result: sumProd } : 0,
      numFmt: QTY_FMT,
      note: 'Total roti yang diproduksi pada periode ini',
    },
    {
      label: 'Total Terjual / Laku (pcs)',
      value: hasSales ? { formula: `${sRef}!H${sr}`, result: sumSold } : 0,
      numFmt: QTY_FMT,
      note: 'Total roti yang berhasil terjual',
      color: COLORS.greenText,
    },
    {
      label: 'Total Sisa / Return (pcs)',
      value: hasSales ? { formula: `${sRef}!G${sr}`, result: sumRet } : 0,
      numFmt: QTY_FMT,
      note: 'Total roti sisa atau return',
      color: sumRet > 0 ? COLORS.redText : COLORS.muted,
    },
    {
      label: 'Persentase Laku (%)',
      value: hasSales ? { formula: `${sRef}!J${sr}`, result: sellThrough } : 0,
      numFmt: PCT_FMT,
      note: 'Rasio roti laku dibanding jumlah produksi',
    },
  ];

  kpiRows.forEach((kpi, idx) => {
    const r = rowCursor + idx;
    const row = ws.getRow(r);
    row.height = 22;

    ws.mergeCells(`A${r}:B${r}`);
    ws.mergeCells(`D${r}:F${r}`);

    row.getCell(1).value = kpi.label;
    row.getCell(3).value = kpi.value;
    row.getCell(4).value = kpi.note;

    const bg = kpi.highlight ? COLORS.honeySoft : idx % 2 === 1 ? COLORS.ground : COLORS.white;
    styleDataCell(row.getCell(1), { align: 'left', bold: Boolean(kpi.highlight), bg });
    styleDataCell(row.getCell(2), { align: 'left', bold: Boolean(kpi.highlight), bg });
    styleDataCell(row.getCell(3), {
      align: 'right',
      bold: true,
      numFmt: kpi.numFmt,
      bg,
      color: kpi.color ?? COLORS.ink,
    });
    for (let c = 4; c <= 6; c++) {
      styleDataCell(row.getCell(c), { align: 'left', bg, color: COLORS.muted });
    }
  });

  rowCursor += kpiRows.length + 2;

  // Section 2: Ringkasan Stok Produk
  ws.mergeCells(`A${rowCursor}:F${rowCursor}`);
  const sec2 = ws.getCell(`A${rowCursor}`);
  sec2.value = '2. RINGKASAN STOK & ASET PRODUK SAAT INI';
  sec2.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.white } };
  sec2.fill = solidFill(COLORS.leaf);
  sec2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(rowCursor).height = 24;
  rowCursor += 1;

  const pRef = `'${productsMeta.sheetName}'`;
  const pr = productsMeta.totalRow;
  const hasProducts = products.length > 0;
  const totalStockUnits = products.reduce((s, p) => s + p.stock_qty, 0);
  const totalStockModal = products.reduce((s, p) => s + p.cost_price * p.stock_qty, 0);
  const totalStockJual = products.reduce((s, p) => s + p.price * p.stock_qty, 0);

  const stockSummary = [
    {
      label: 'Total Varian Produk',
      value: products.length,
      numFmt: QTY_FMT,
      note: `${products.filter((p) => p.is_active).length} tampil di katalog publik`,
    },
    {
      label: 'Total Unit Stok Tersedia',
      value: hasProducts ? { formula: `${pRef}!J${pr}`, result: totalStockUnits } : 0,
      numFmt: QTY_FMT,
      note: 'Akumulasi stok aktif saat ini',
    },
    {
      label: 'Nilai Aset Modal Stok (HPP)',
      value: hasProducts ? { formula: `${pRef}!L${pr}`, result: totalStockModal } : 0,
      numFmt: IDR_FMT,
      note: 'Total modal tertanam pada stok saat ini',
    },
    {
      label: 'Potensi Nilai Jual Stok',
      value: hasProducts ? { formula: `${pRef}!M${pr}`, result: totalStockJual } : 0,
      numFmt: IDR_FMT,
      note: 'Estimasi omzet bila seluruh stok terjual',
    },
  ];

  stockSummary.forEach((item, idx) => {
    const r = rowCursor + idx;
    const row = ws.getRow(r);
    row.height = 22;
    ws.mergeCells(`A${r}:B${r}`);
    ws.mergeCells(`D${r}:F${r}`);

    row.getCell(1).value = item.label;
    row.getCell(3).value = item.value;
    row.getCell(4).value = item.note;

    const zebra = idx % 2 === 1;
    styleDataCell(row.getCell(1), { align: 'left', zebra });
    styleDataCell(row.getCell(2), { align: 'left', zebra });
    styleDataCell(row.getCell(3), { align: 'right', bold: true, numFmt: item.numFmt, zebra });
    for (let c = 4; c <= 6; c++) {
      styleDataCell(row.getCell(c), { align: 'left', zebra, color: COLORS.muted });
    }
  });

  rowCursor += stockSummary.length + 2;

  // Section 3: Peringkat Produk Terlaris
  ws.mergeCells(`A${rowCursor}:F${rowCursor}`);
  const sec3 = ws.getCell(`A${rowCursor}`);
  sec3.value = '3. PERINGKAT PRODUK TERLARIS (PERIODE TERPILIH)';
  sec3.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.white } };
  sec3.fill = solidFill(COLORS.leaf);
  sec3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(rowCursor).height = 24;
  rowCursor += 1;

  styleTableHeader(ws, rowCursor, [
    'Peringkat',
    'Nama Produk',
    'Total Prod',
    'Total Laku',
    'Total Sisa',
    'Total Omzet',
  ]);
  rowCursor += 1;

  const perfMap = new Map<
    string,
    { name: string; prod: number; sold: number; ret: number; rev: number }
  >();
  for (const s of sales) {
    const cur = perfMap.get(s.product_name) ?? {
      name: s.product_name,
      prod: 0,
      sold: 0,
      ret: 0,
      rev: 0,
    };
    const sold = Math.max(0, s.produced_qty - s.returned_qty);
    cur.prod += s.produced_qty;
    cur.sold += sold;
    cur.ret += s.returned_qty;
    cur.rev += sold * s.unit_price;
    perfMap.set(s.product_name, cur);
  }

  const ranked = Array.from(perfMap.values())
    .sort((a, b) => b.rev - a.rev)
    .slice(0, 15);

  if (ranked.length === 0) {
    ws.mergeCells(`A${rowCursor}:F${rowCursor}`);
    const emptyRow = ws.getRow(rowCursor);
    emptyRow.height = 22;
    emptyRow.getCell(1).value = 'Belum ada data produksi/penjualan pada periode ini.';
    for (let c = 1; c <= 6; c++) {
      styleDataCell(emptyRow.getCell(c), { align: 'center', color: COLORS.muted });
    }
  } else {
    ranked.forEach((item, idx) => {
      const r = rowCursor + idx;
      const zebra = idx % 2 === 1;
      const row = ws.getRow(r);
      row.height = 21;

      row.getCell(1).value = idx + 1;
      styleDataCell(row.getCell(1), { align: 'center', bold: true, zebra });

      row.getCell(2).value = item.name;
      styleDataCell(row.getCell(2), { align: 'left', bold: true, zebra });

      row.getCell(3).value = item.prod;
      styleDataCell(row.getCell(3), { align: 'right', numFmt: QTY_FMT, zebra });

      row.getCell(4).value = item.sold;
      styleDataCell(row.getCell(4), {
        align: 'right',
        numFmt: QTY_FMT,
        bold: true,
        zebra,
        color: COLORS.greenText,
      });

      row.getCell(5).value = item.ret;
      styleDataCell(row.getCell(5), {
        align: 'right',
        numFmt: QTY_FMT,
        zebra,
        color: item.ret > 0 ? COLORS.redText : COLORS.muted,
      });

      row.getCell(6).value = item.rev;
      styleDataCell(row.getCell(6), {
        align: 'right',
        numFmt: IDR_FMT,
        bold: true,
        zebra,
        color: COLORS.leafDark,
      });
    });
  }

  configurePrintAndView(ws, 3, [12, 30, 20, 18, 18, 22], 'portrait');
}

async function triggerWorkbookDownload(wb: Workbook, fileName: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatGeneratedTimestamp(): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

async function createWorkbookInstance(): Promise<Workbook> {
  const mod = (await import('exceljs')) as unknown as {
    Workbook?: new () => Workbook;
    default?: { Workbook?: new () => Workbook };
  };
  const globalExcel = (
    globalThis as unknown as { ExcelJS?: { Workbook?: new () => Workbook } }
  ).ExcelJS;
  const WorkbookCtor = mod.Workbook ?? mod.default?.Workbook ?? globalExcel?.Workbook;
  if (!WorkbookCtor) {
    throw new Error('Modul ExcelJS gagal dimuat.');
  }
  return new WorkbookCtor();
}

export async function exportProductsCatalogExcel(params: {
  storeName: string;
  products: AdminProduct[];
  categories: Category[];
}): Promise<string> {
  const wb = await createWorkbookInstance();
  wb.creator = params.storeName;
  wb.created = new Date();

  const generatedAt = formatGeneratedTimestamp();
  buildProductsSheet(wb, params.storeName, params.products, params.categories, generatedAt);

  const fileName = `Katalog-Stok-${params.storeName.replace(/\s+/g, '-')}-${getTodayIsoDate()}.xlsx`;
  await triggerWorkbookDownload(wb, fileName);
  return fileName;
}

export async function exportFullReportExcel(params: {
  storeName: string;
  periodLabel: string;
  products: AdminProduct[];
  categories: Category[];
  sales: ProductionSale[];
  expenses: ExpenseRecord[];
}): Promise<string> {
  const wb = await createWorkbookInstance();
  wb.creator = params.storeName;
  wb.created = new Date();

  const generatedAt = formatGeneratedTimestamp();

  const summaryWs = wb.addWorksheet('Ringkasan Keuangan', {
    properties: { tabColor: { argb: COLORS.leafDark } },
  });

  const salesMeta = buildProductionSalesSheet(
    wb,
    params.storeName,
    params.periodLabel,
    params.sales,
    generatedAt,
  );
  const expensesMeta = buildExpensesSheet(
    wb,
    params.storeName,
    params.periodLabel,
    params.expenses,
    generatedAt,
  );
  const productsMeta = buildProductsSheet(
    wb,
    params.storeName,
    params.products,
    params.categories,
    generatedAt,
  );

  populateSummarySheet(
    summaryWs,
    params.storeName,
    params.periodLabel,
    params.products,
    params.sales,
    params.expenses,
    salesMeta,
    expensesMeta,
    productsMeta,
    generatedAt,
  );

  const fileName = `Laporan-Keuangan-${params.storeName.replace(/\s+/g, '-')}-${getTodayIsoDate()}.xlsx`;
  await triggerWorkbookDownload(wb, fileName);
  return fileName;
}
