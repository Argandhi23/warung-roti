import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, LogOut, ShieldAlert } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { navigate } from '../../lib/router';

interface AdminLoginProps {
  unauthorizedEmail?: string | null;
  onSignOut?: () => Promise<void>;
}

export function AdminLogin({ unauthorizedEmail, onSignOut }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        if (error.message.toLowerCase().includes('invalid login')) {
          setErrorMessage('Email atau password tidak sesuai.');
        } else {
          setErrorMessage(error.message);
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk ke panel admin.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 gap-[var(--gap)] bg-ground p-[var(--edge)] lg:grid-cols-12">
      {/* Left Brand Panel */}
      <aside className="hidden flex-col justify-between rounded-[var(--r-tile)] bg-leaf p-10 text-paper lg:col-span-5 lg:flex">
        <div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="cbtn cbtn--paper h-10 px-4 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Katalog</span>
          </button>
        </div>

        <div>
          <p className="cr-hand text-xl text-paper">Dapur Admin</p>
          <h1 className="cr-display mt-3 text-4xl leading-[0.94] text-honey xl:text-5xl">
            Kelola
            <br />
            Warung Roti
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/85">
            Atur varian roti, ubah harga, tandai stok habis dalam sekali klik, unggah foto baru, dan kelola nomor WhatsApp toko.
          </p>
        </div>

        <p className="text-xs font-medium text-paper/65">
          Dilindungi Supabase Auth &amp; Row Level Security
        </p>
      </aside>

      {/* Right Login Card */}
      <main className="flex flex-col items-center justify-center rounded-[var(--r-tile)] bg-paper px-6 py-12 sm:px-12 lg:col-span-7">
        <div className="w-full max-w-sm">
          <div className="mb-6 lg:hidden">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/70 hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke Katalog</span>
            </button>
          </div>

          <div className="mb-8">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-[40%] bg-honey p-2">
              <img
                src="/images/logo-warung-roti.jpg"
                alt="Warung Roti"
                className="h-full w-full object-contain mix-blend-multiply"
              />
            </span>
            <h2 className="cr-display mt-4 text-3xl text-ink">Panel Admin</h2>
            <p className="mt-1.5 text-sm text-[var(--ink-soft)]">
              Masuk dengan akun admin terdaftar untuk mengelola katalog.
            </p>
          </div>

          {unauthorizedEmail ? (
            <div className="space-y-5">
              <div className="rounded-[20px] bg-honey/35 p-4 text-sm text-ink">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-bold">Akun belum memiliki akses admin</p>
                    <p className="text-xs leading-relaxed">
                      Email <strong>{unauthorizedEmail}</strong> belum terdaftar di tabel{' '}
                      <code className="rounded bg-paper px-1 py-0.5 font-mono">public.admin_users</code>.
                    </p>
                  </div>
                </div>
              </div>

              {onSignOut && (
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="cbtn h-11 w-full text-sm"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Keluar &amp; Ganti Akun</span>
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-[16px] bg-red-50 px-4 py-3 text-xs font-semibold text-red-800"
                >
                  {errorMessage}
                </div>
              )}

              <div>
                <label htmlFor="admin-email" className="block text-xs font-bold text-ink">
                  Email Admin
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@warungroti.com"
                  className="mt-1.5 h-12 w-full rounded-[16px] bg-ground px-4 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-bold text-ink">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-12 w-full rounded-[16px] bg-ground pr-12 pl-4 text-sm font-medium text-ink placeholder:text-ink/45 focus:outline-none focus:ring-2 focus:ring-leaf"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 hover:bg-paper hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="cbtn cbtn--leaf mt-2 h-12 w-full text-sm disabled:opacity-60"
              >
                {submitting ? 'Memverifikasi...' : 'Masuk ke Panel Admin'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
