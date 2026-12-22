import { lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import { usePathname } from './lib/router';
import { CatalogPage } from './pages/CatalogPage';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((mod) => ({ default: mod.AdminPage })),
);

export function App() {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  return (
    <>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            borderRadius: '18px',
            border: 'none',
            background: '#0a1317',
            color: '#ffb951',
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
            fontWeight: 600,
          },
        }}
      />

      {isAdminRoute ? (
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-ground text-sm font-semibold text-ink/70">
              Memuat Panel Admin...
            </div>
          }
        >
          <AdminPage />
        </Suspense>
      ) : (
        <CatalogPage />
      )}
    </>
  );
}
