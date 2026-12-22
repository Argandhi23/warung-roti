# Warung Roti — Website Katalog & Pemesanan WhatsApp

Website katalog roti yang ringan, cepat, dan mudah dikelola dari panel admin (`/admin`) dengan backend Supabase (Database, Auth, RLS, dan Storage).

## Fitur Utama

- **Katalog Publik (`/`):** Filter kategori, pencarian instan, modal preview foto penuh, keranjang ringan tanpa login (tersimpan di browser), dan tombol **Pesan via WhatsApp** yang otomatis menyusun rekap pesanan + estimasi total.
- **Panel Admin (`/admin`, lazy-loaded):** Dilindungi **Supabase Auth + allowlist `public.admin_users` + RLS ketat**. Mendukung tambah/edit/hapus produk, toggle cepat *Tersedia / Habis* dan *Tampil / Sembunyi*, kelola kategori, pengaturan toko (nomor WA, jam buka, alamat, pengumuman, status buka, tampilkan harga), serta upload foto produk & logo yang otomatis dikompresi ke WebP sebelum masuk ke Supabase Storage (`product-images`).
- **Hemat & Gratis:** Stack statis Vite + React TypeScript + Tailwind CSS (gratis di Vercel / Cloudflare Pages / Netlify) dengan Supabase Free Tier.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:5173` untuk katalog, dan `http://localhost:5173/admin` untuk panel admin.

## Setup Akun Admin Pertama Kali

Demi keamanan, pendaftaran admin tidak dibuka untuk publik. Untuk mengaktifkan akun admin:

1. Buka **Supabase Dashboard → Authentication → Users → Add user → Create new user**.
2. Masukkan email & password admin, lalu centang **Auto Confirm User**.
3. Jalankan 1 query berikut di **SQL Editor**:

```sql
insert into public.admin_users (user_id, email)
select id, email
from auth.users
where email = 'EMAIL_ADMIN_KAMU';
```

4. Login di `/admin` menggunakan email & password tersebut, lalu perbarui **Nomor WhatsApp**, **Alamat**, **Jam Buka**, dan harga produk di tab **Pengaturan Toko** dan **Produk**.

## Deploy Gratis (Vercel / Cloudflare Pages)

Tambahkan 2 environment variable dari `.env.example` di dashboard hosting:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

File `vercel.json` dan `public/_redirects` sudah disertakan agar rute `/admin` tidak mengalami 404 saat halaman di-refresh.
