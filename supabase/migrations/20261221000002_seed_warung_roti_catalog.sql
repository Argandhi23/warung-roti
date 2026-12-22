-- Seed default store settings (dummy contact info — editable in /admin)
insert into public.store_settings (
  id,
  store_name,
  tagline,
  whatsapp_number,
  whatsapp_greeting,
  address,
  opening_hours,
  announcement,
  logo_url,
  is_store_open,
  show_prices
)
values (
  1,
  'Warung Roti',
  'Roti rumahan empuk, wangi mentega, dan baru dipanggang setiap hari. Pilih favoritmu lalu pesan langsung via WhatsApp.',
  '6281234567890',
  'Halo Warung Roti, saya mau pesan:',
  'Jl. Contoh Warung Roti No. 12 (Silakan ubah alamat di Panel Admin)',
  'Setiap hari, 07.00 - 20.00 WIB',
  'Menerima pesanan snack box & acara keluarga — pesan H-1 via WhatsApp.',
  '/images/logo-warung-roti.jpg',
  true,
  true
)
on conflict (id) do nothing;

-- Seed categories
insert into public.categories (name, slug, sort_order)
values
  ('Roti Manis', 'roti-manis', 1),
  ('Roti Gurih', 'roti-gurih', 2)
on conflict (slug) do nothing;

-- Seed 14 initial catalog products
with cat as (
  select slug, id from public.categories
)
insert into public.products (
  category_id,
  name,
  slug,
  description,
  price,
  image_url,
  badge,
  is_available,
  is_active,
  sort_order
)
values
  ((select id from cat where slug = 'roti-manis'), 'Roti Susu Keju', 'roti-susu-keju', 'Roti empuk dengan olesan susu manis dan taburan keju parut panggang yang gurih.', 6000, '/images/catalog/roti-susu-keju.jpg', 'Favorit', true, true, 1),
  ((select id from cat where slug = 'roti-manis'), 'Konde Coklat', 'konde-coklat', 'Roti konde gulung lembut dengan pusaran coklat manis yang lumer di tiap gigitan.', 6000, '/images/catalog/konde-coklat.jpg', null, true, true, 2),
  ((select id from cat where slug = 'roti-manis'), 'Roti Toping Pisang Coklat', 'roti-toping-pisang-coklat', 'Perpaduan pisang manis, lelehan coklat melimpah, dan parutan keju di bagian atas.', 7000, '/images/catalog/roti-toping-pisang-coklat.jpg', 'Favorit', true, true, 3),
  ((select id from cat where slug = 'roti-manis'), 'Roti Pisang Coklat', 'roti-pisang-coklat', 'Roti lipat klasik bertekstur lembut dengan isian pisang matang, coklat, dan sentuhan keju.', 6500, '/images/catalog/roti-pisang-coklat.jpg', null, true, true, 4),
  ((select id from cat where slug = 'roti-manis'), 'Roti Konde Susu', 'roti-konde-susu', 'Roti konde tiga kelopak empuk dengan krim susu wangi dan taburan keju parut.', 6000, '/images/catalog/roti-konde-susu.jpg', null, true, true, 5),
  ((select id from cat where slug = 'roti-manis'), 'Roti Moca', 'roti-moca', 'Roti kopi moka berkerak tipis renyah dengan aroma harum khas coffee bun dan dalam yang lembut.', 6500, '/images/catalog/roti-moca.jpg', null, true, true, 6),
  ((select id from cat where slug = 'roti-gurih'), 'Roti Pizza Mini', 'roti-pizza-mini', 'Roti pizza mini empuk berbalut saus tomat gurih, potongan sosis, dan parutan keju.', 7500, '/images/catalog/roti-pizza-mini.jpg', 'Favorit', true, true, 7),
  ((select id from cat where slug = 'roti-manis'), 'Roti Selai', 'roti-selai', 'Roti manis lembut dengan pilihan isian selai buah segar — tersedia varian blueberry dan pandan.', 5000, '/images/catalog/roti-selai.jpg', null, true, true, 8),
  ((select id from cat where slug = 'roti-manis'), 'Roti Vanilla', 'roti-vanilla', 'Roti klasik beraroma vanilla wangi yang lembut dan pas dinikmati bersama teh atau kopi.', 5000, '/images/catalog/roti-vanilla.jpg', null, true, true, 9),
  ((select id from cat where slug = 'roti-gurih'), 'Sosis Cup', 'sosis-cup', 'Roti sosis gurih dalam cup praktis dengan saus, mayones creamy, dan taburan keju parut.', 7500, '/images/catalog/sosis-cup.jpg', null, true, true, 10),
  ((select id from cat where slug = 'roti-manis'), 'Roti Mesis', 'roti-mesis', 'Roti empuk dengan topping melimpah: mesis coklat, mesis pelangi, atau duet mesis keju.', 5500, '/images/catalog/roti-mesis.jpg', null, true, true, 11),
  ((select id from cat where slug = 'roti-gurih'), 'Roti Pizza Cup', 'roti-pizza-cup', 'Roti pizza ukuran cup yang praktis dibawa, lengkap dengan sosis, saus tomat, dan keju.', 7500, '/images/catalog/roti-pizza-cup.jpg', null, true, true, 12),
  ((select id from cat where slug = 'roti-manis'), 'Roti Oreo', 'roti-oreo', 'Roti lembut isi krim vanilla manis dengan biskuit Oreo dan taburan choco chips.', 7000, '/images/catalog/roti-oreo.jpg', null, true, true, 13),
  ((select id from cat where slug = 'roti-manis'), 'Roti Tiga Rasa', 'roti-tiga-rasa', 'Tiga potong roti dengan tiga rasa berbeda dalam satu kemasan — praktis untuk dinikmati bersama.', 8000, '/images/catalog/roti-tiga-rasa.jpg', null, true, true, 14)
on conflict (slug) do nothing;
