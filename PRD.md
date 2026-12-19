# PRD — Booking Servis Mobil (1 Bengkel)

## 1. Overview
Pelanggan bengkel booking jam servis lewat web supaya tidak antre lama di tempat dan jadwal tidak bentrok.
Kapasitas per jam = jumlah bay/lift. Setiap booking memakan 1 slot selama 1 jam. Ada dua peran: pelanggan (tanpa login, hanya halaman utama) dan satu admin (pemilik bengkel).

## 2. Tech Stack
- ASUMSI: Next.js (App Router) + TypeScript untuk halaman pelanggan dan admin dalam satu aplikasi.
- Database: PostgreSQL di Supabase, diakses dengan `@supabase/supabase-js`. Akses dibatasi dengan Row Level Security (RLS).
- Login admin: Supabase Auth dengan email + password. Pendaftaran publik dimatikan, dan akun admin dibuat manual di dashboard Supabase.
- Hosting: Vercel.

## 3. Features
| # | Fitur | MVP |
|---|---|---|
| F1 | Form booking: nama, jenis mobil, no. telepon, tanggal, jam | MVP |
| F2 | Jam penuh (booking menunggu + terkonfirmasi ≥ jumlah bay) tidak bisa dipilih | MVP |
| F3 | Login admin (satu akun) | MVP |
| F4 | Admin atur jam operasional per hari dan jumlah bay | MVP |
| F5 | Admin lihat daftar booking (nama, telepon, mobil, waktu, status) | MVP |
| F6 | Admin ubah status: konfirmasi, batalkan, tandai selesai | MVP |

Status booking: `menunggu` → `dikonfirmasi` → `selesai`; `menunggu`/`dikonfirmasi` → `dibatalkan`.
Slot terpakai = booking berstatus `menunggu` atau `dikonfirmasi`. `dibatalkan` mengosongkan slot. ASUMSI: `selesai` juga mengosongkan slot.
ASUMSI: tanggal dan jam yang sudah lewat tidak bisa dipilih.

## 4. Data Model
Tidak ada data uang (pembayaran di tempat). Bila kelak ada harga, disimpan sebagai INTEGER rupiah.

**auth.users** (bawaan Supabase): satu akun admin, tidak ada tabel admin sendiri.

**settings**: pemilik = admin (`owner_id`)
- id BIGINT PK · owner_id UUID FK→auth.users.id · bay_count INTEGER (≥1)

**opening_hours**: pemilik = admin (`owner_id`), satu baris per hari
- id BIGINT PK · owner_id UUID FK→auth.users.id · weekday SMALLINT (0=Minggu..6) · is_open BOOLEAN · open_hour SMALLINT (0–23) · close_hour SMALLINT (1–24)
- Slot yang tersedia: setiap jam bulat dari open_hour sampai close_hour−1.

**bookings**: berisi data pribadi pelanggan, pemilik = bengkel/admin (`owner_id`)
- id BIGINT PK · owner_id UUID FK→auth.users.id · customer_name TEXT · car_type TEXT · phone TEXT · slot_start TIMESTAMPTZ (jam bulat, Asia/Jakarta) · status TEXT CHECK (menunggu|dikonfirmasi|selesai|dibatalkan) · created_at TIMESTAMPTZ · updated_at TIMESTAMPTZ
- Relasi: auth.users 1—N settings/opening_hours/bookings. Disimpan selamanya.
- RLS: hanya pemilik yang bisa membaca dan mengubah. Pelanggan (anon) tidak bisa membaca bookings. Booking dibuat lewat fungsi Postgres yang mengecek kapasitas slot secara atomik, dan jam penuh dibaca lewat fungsi yang hanya mengembalikan jumlah per slot, tanpa data pribadi.
- ASUMSI: pelanggan tidak punya akun, jadi pemilik data booking adalah admin bengkel.

## 5. Phases
1. **Phase 1**: project Supabase + migrasi skema dan RLS, akun admin dibuat di dashboard, seed bay_count dan jam operasional. Halaman booking (F1, F2) di-deploy ke Vercel dan jalan sendiri; data dicek di Table Editor Supabase.
2. **Phase 2**: login admin (F3) + daftar booking (F5).
3. **Phase 3**: aksi status booking (F6), slot kosong lagi saat dibatalkan.
4. **Phase 4**: halaman pengaturan jam operasional dan jumlah bay (F4).

## 6. Kriteria selesai
- F1: Dari HP, isi form lalu pilih jam 10.00. Muncul pesan bahwa booking diterima dan menunggu konfirmasi admin (ASUMSI: bunyi pesan), dan booking tersimpan dengan status `menunggu`. Form menolak isian yang kosong.
- F2: Dengan bay = 2, booking 2 kali di jam yang sama, lalu jam itu tidak bisa dipilih lagi. Jam di luar jam operasional dan hari tutup juga tidak muncul.
- F3: Tanpa login, membuka /admin dialihkan ke halaman login. Email selain email admin atau password salah ditolak.
- F4: Ubah bay jadi 2 atau tutup hari Minggu, lalu hasilnya langsung terlihat di pilihan jam halaman booking.
- F5: Booking dari F1 muncul di halaman admin dengan status `menunggu`.
- F6: Konfirmasi lalu tandai selesai mengubah status di daftar. Membatalkan booking membuat jam itu bisa dipilih lagi.

## 7. Yang tidak dibuat
- Pembayaran online (bayar di tempat).
- Notifikasi otomatis (WhatsApp/SMS/email). Admin menghubungi pelanggan manual.
- Akun/login pelanggan, cek status booking oleh pelanggan, daftar tunggu.
- Jenis servis dan durasi berbeda (semua booking 1 jam).
- Ubah jam booking dan hapus booking oleh admin.
- Multi-admin, multi-cabang, penghapusan data otomatis.
