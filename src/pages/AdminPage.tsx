import { useCallback, useEffect, useRef, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { ArrowLeft, Calculator, LogOut, Package, RefreshCw } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { navigate } from '../lib/router';
import { useCatalogData } from '../hooks/useCatalogData';
import { useFinanceRecords } from '../hooks/useFinanceRecords';
import { AdminLogin } from '../components/admin/AdminLogin';
import { ProductsManager } from '../components/admin/ProductsManager';
import { SalesCalculatorManager } from '../components/admin/SalesCalculatorManager';
import { CategoriesManager } from '../components/admin/CategoriesManager';
import { StoreSettingsForm } from '../components/admin/StoreSettingsForm';

export function AdminPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const checkedUserRef = useRef<string | null>(null);

  const checkAdminAccess = useCallback(async (activeSession: Session | null) => {
    setSession(activeSession);
    const uid = activeSession?.user?.id ?? null;

    if (!uid) {
      checkedUserRef.current = null;
      setIsAdmin(false);
      setAuthLoading(false);
      return;
    }

    // Deduplicate concurrent/repeated checks for the same verified user ID
    if (checkedUserRef.current === uid) {
      setAuthLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', uid)
      .maybeSingle();

    const verified = !error && Boolean(data);
    checkedUserRef.current = verified ? uid : null;
    setIsAdmin(verified);
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) void checkAdminAccess(nextSession);
    });

    // Fallback in case INITIAL_SESSION fires slowly
    void supabase.auth.getSession().then(({ data }) => {
      if (active && checkedUserRef.current === null) {
        void checkAdminAccess(data.session);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [checkAdminAccess]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    checkedUserRef.current = null;
    setIsAdmin(false);
    setSession(null);
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ground text-sm font-semibold text-ink/70">
        Memeriksa sesi admin...
      </div>
    );
  }

  if (!session) {
    return <AdminLogin />;
  }

  if (!isAdmin) {
    return (
      <AdminLogin
        unauthorizedEmail={session.user.email ?? session.user.id}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <AdminWorkspace
      userId={session.user.id}
      userEmail={session.user.email ?? 'Admin'}
      onSignOut={handleSignOut}
    />
  );
}

interface AdminWorkspaceProps {
  userId: string;
  userEmail: string;
  onSignOut: () => Promise<void>;
}

function AdminWorkspace({ userId, userEmail, onSignOut }: AdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState('products');
  const [financeVisited, setFinanceVisited] = useState(false);

  const { categories, adminProducts, settings, loading, error, reload } = useCatalogData(true);
  // Lazy-load sales & expenses ONLY after admin opens the tab (saves 2 DB queries per admin visit)
  const finance = useFinanceRecords(financeVisited);

  function handleTabChange(nextTab: string) {
    setActiveTab(nextTab);
    if (nextTab === 'sales' && !financeVisited) {
      setFinanceVisited(true);
    }
  }

  async function handleReloadAll() {
    if (financeVisited) {
      await Promise.all([reload(), finance.reload()]);
    } else {
      await reload();
    }
  }

  const financeBadgeCount = finance.sales.length + finance.expenses.length;

  return (
    <div className="min-h-screen bg-ground text-ink">
      <header className="sticky top-0 z-30 px-[var(--edge)] pt-[var(--gap)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 rounded-full bg-paper px-3 shadow-[0_8px_28px_var(--shade)] sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ground px-3.5 text-xs font-bold text-ink transition-colors hover:bg-honey"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Katalog</span>
            </button>
            <div className="min-w-0">
              <p className="cr-display truncate text-base text-ink sm:text-lg">
                {settings.store_name}
              </p>
              <p className="hidden truncate text-[11px] font-medium text-[var(--ink-soft)] sm:block">
                {userEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleReloadAll()}
              aria-label="Muat ulang data"
              className="cr-ibtn h-10 w-10 bg-ground text-ink hover:bg-sky"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading || finance.loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-bold text-paper transition-colors hover:bg-leaf hover:text-honey"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-[var(--edge)] py-7">
        <Tabs.Root value={activeTab} onValueChange={handleTabChange}>
          <Tabs.List
            aria-label="Navigasi Panel Admin"
            className="no-scrollbar mb-6 flex items-center gap-2 overflow-x-auto pb-1"
          >
            <Tabs.Trigger
              value="products"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-paper px-5 text-sm font-bold text-ink transition-colors data-[state=active]:bg-ink data-[state=active]:text-paper"
            >
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>Produk &amp; Stok</span>
              <span className="rounded-full bg-honey px-2 py-0.5 text-xs font-bold tabular-nums text-ink">
                {adminProducts.length}
              </span>
            </Tabs.Trigger>

            <Tabs.Trigger
              value="sales"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-paper px-5 text-sm font-bold text-ink transition-colors data-[state=active]:bg-ink data-[state=active]:text-paper"
            >
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Penjualan &amp; Pengeluaran</span>
              {financeVisited && (
                <span className="rounded-full bg-leaf px-2 py-0.5 text-xs font-bold tabular-nums text-honey">
                  {financeBadgeCount}
                </span>
              )}
            </Tabs.Trigger>

            <Tabs.Trigger
              value="categories"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-paper px-5 text-sm font-bold text-ink transition-colors data-[state=active]:bg-ink data-[state=active]:text-paper"
            >
              <span>Kategori</span>
              <span className="rounded-full bg-sky px-2 py-0.5 text-xs font-bold tabular-nums text-ink">
                {categories.length}
              </span>
            </Tabs.Trigger>

            <Tabs.Trigger
              value="settings"
              className="inline-flex h-11 shrink-0 items-center rounded-full bg-paper px-5 text-sm font-bold text-ink transition-colors data-[state=active]:bg-ink data-[state=active]:text-paper"
            >
              Pengaturan Toko
            </Tabs.Trigger>
          </Tabs.List>

          {error ? (
            <div className="rounded-[24px] bg-paper p-6 text-sm font-semibold text-red-800">
              {error}
            </div>
          ) : loading && adminProducts.length === 0 ? (
            <div className="rounded-[24px] bg-paper p-12 text-center text-sm font-semibold text-[var(--ink-soft)]">
              Memuat data panel admin...
            </div>
          ) : (
            <>
              <Tabs.Content value="products" className="focus:outline-none">
                <ProductsManager
                  storeName={settings.store_name}
                  products={adminProducts}
                  categories={categories}
                  onReload={reload}
                />
              </Tabs.Content>

              <Tabs.Content value="sales" className="focus:outline-none">
                <SalesCalculatorManager
                  storeName={settings.store_name}
                  userId={userId}
                  products={adminProducts}
                  categories={categories}
                  sales={finance.sales}
                  expenses={finance.expenses}
                  loading={finance.loading}
                  error={finance.error}
                  onSaveSale={finance.saveProductionSale}
                  onDeleteSale={finance.deleteProductionSale}
                  onSaveExpense={finance.saveExpense}
                  onDeleteExpense={finance.deleteExpense}
                  onReloadFinance={finance.reload}
                  onProductsReload={reload}
                />
              </Tabs.Content>

              <Tabs.Content value="categories" className="focus:outline-none">
                <CategoriesManager categories={categories} onReload={reload} />
              </Tabs.Content>

              <Tabs.Content value="settings" className="focus:outline-none">
                <StoreSettingsForm settings={settings} onReload={reload} />
              </Tabs.Content>
            </>
          )}
        </Tabs.Root>
      </main>
    </div>
  );
}
