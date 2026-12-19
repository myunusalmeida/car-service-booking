# Car Service Booking

Sistem booking servis mobil untuk satu bengkel. Pelanggan memilih jam yang masih kosong tanpa perlu antre di tempat, dan admin mengelola booking, jam buka, serta jumlah bay.

## Fitur

**Pelanggan** (`/`, tanpa login)
- Booking dengan nama, jenis mobil, nomor telepon, tanggal, dan jam.
- Jam yang penuh, sudah lewat, atau di luar jam buka tidak bisa dipilih.

**Admin** (`/admin`, login dengan email dan password)
- Melihat daftar booking per tanggal.
- Mengonfirmasi, membatalkan, dan menandai booking selesai.
- Mengatur jumlah bay dan jam buka tiap hari di `/admin/pengaturan`.

## Cara kerja slot

- Satu booking memakai satu bay selama 1 jam. Kapasitas tiap jam sama dengan jumlah bay.
- Booking berstatus `menunggu` dan `dikonfirmasi` menghabiskan slot. Status `selesai` dan `dibatalkan` mengosongkannya.
- Kapasitas dicek di dalam database saat booking disimpan, jadi booking yang masuk bersamaan tidak bisa melebihi jumlah bay.
- Semua jam memakai zona waktu Asia/Jakarta (WIB).

## Teknologi

Next.js (App Router), TypeScript, dan Supabase (PostgreSQL, Auth, Row Level Security).

## Menjalankan di komputer sendiri

Butuh Node.js dan Docker yang sedang aktif.

1. Pasang dependensi:

   ```bash
   npm install
   ```

2. Nyalakan Supabase lokal. Tabel, akun admin lokal, dan jam buka contoh dibuat otomatis saat pertama kali:

   ```bash
   npx supabase start
   ```

3. Salin file environment, lalu isi dengan Project URL (`http://127.0.0.1:54321`) dan Publishable key yang ditampilkan `npx supabase status`:

   ```bash
   cp .env.example .env.local
   ```

4. Jalankan aplikasi, lalu buka http://localhost:3000:

   ```bash
   npm run dev
   ```

Login admin lokal tertulis di [`supabase/seed.sql`](supabase/seed.sql).

## Memasang online

1. Buat proyek di [Supabase](https://supabase.com/dashboard).
2. Di bagian Authentication, matikan pendaftaran pengguna baru, lalu buat **satu** akun admin dengan password yang kuat.
3. Di SQL Editor, jalankan [`supabase/migrations/20261219000000_booking.sql`](supabase/migrations/20261219000000_booking.sql), lalu [`supabase/setup-bengkel.sql`](supabase/setup-bengkel.sql).
4. Impor repo ini di [Vercel](https://vercel.com/new) dan isi environment variable berikut sebelum deploy:

   | Nama | Nilai |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |

5. Masuk ke `/admin/pengaturan`, lalu isi jumlah bay dan jam buka yang sebenarnya.

> [!WARNING]
> Jangan jalankan `supabase/seed.sql` di Supabase online, karena password admin di dalamnya terbaca publik. Jangan memakai secret key atau `service_role` key di aplikasi ini.

## Pengujian

Uji database mencakup kapasitas slot, validasi, dan hak akses. Jalankan hanya pada database lokal (butuh `psql`). Semua perubahan dari uji ini dibatalkan di akhir.

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -v ON_ERROR_STOP=1 -f supabase/tests/booking.sql
```

Periksa kode dan build:

```bash
npm run lint && npm run build
```

## Batasan

- Form booking belum punya perlindungan spam, dan tanggal booking belum dibatasi.
- Tidak ada notifikasi otomatis. Admin menghubungi pelanggan sendiri.
- Tidak ada pembayaran online. Pelanggan membayar di bengkel.

Kebutuhan dan keputusan produk selengkapnya ada di [PRD.md](PRD.md).
