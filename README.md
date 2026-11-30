# Service Program (React + Vite + Tailwind + Supabase)

Portal Divisi Service PT United Tractors Tbk. "Connected People, Stronger Service".

## 1. Siapkan Supabase
1. Buat project di supabase.com.
2. Buka **SQL Editor > New query**, jalankan `supabase/01_schema.sql`, lalu `supabase/02_data_contoh.sql`.
   File kedua berisi data dummy (15 karyawan, program, check-in 4 minggu, ucapan contoh).
3. Realtime: tidak perlu mengaktifkan replikasi tabel. Aplikasi memakai Realtime **Broadcast** (aktif secara default).

## 2. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
1. Salin `.env.example` menjadi `.env` di folder utama proyek (sejajar `package.json`).
2. Ambil nilainya di Supabase: **Project Settings > API**.
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = kunci `anon` `public` (bukan `service_role`)
3. Jangan pernah memasukkan kunci `service_role` ke aplikasi ini.
4. Di Vercel/Netlify, isi dua variabel yang sama di Environment Variables.

## 3. Jalankan
```
npm install
npm run dev       # pengembangan
npm run build     # produksi, hasil di dist/
```

## Akun uji (Nama + Tanggal Lahir)
| Peran | Nama | Tanggal lahir |
|---|---|---|
| Admin | Admin Harmonisasi | 01/01/1990 |
| Karyawan | Budi Santoso | 15/03/1992 |
| Karyawan | Siti Rahmawati | 22/07/1995 |
| Karyawan | Andi Pratama | 10/11/1990 |

Buka dua browser berbeda (mis. Budi dan Siti), kirim ucapan dari Siti ke Budi, dan lihat Kotak Ucapan Budi.

## Cara kerja keamanan
- Semua tabel memakai RLS tanpa policy, jadi kunci anon tidak bisa membaca tabel langsung.
- Akses hanya lewat fungsi RPC `security definer` yang memeriksa token sesi (berlaku 12 jam). Login dibatasi 5 percobaan gagal per nama per 10 menit.
- Dashboard admin hanya terbuka untuk `karyawan.is_admin = true`.
- Verifikasi nama + tanggal lahir adalah **verifikasi ringan untuk prototipe**. Tanggal lahir mudah ditebak rekan kerja. Untuk produksi, ganti dengan SSO/login UT.

## Struktur
- `supabase/01_schema.sql` tabel, RLS, fungsi RPC. `supabase/02_data_contoh.sql` data dummy.
- `src/pages` Login, Program, Ucapan, Profil, Admin. `src/context` Auth dan Inbox (realtime + auto-refresh 15 detik).
- `src/lib/programs.js` katalog 19 program dan daftar departemen. Warna ada di `src/index.css` (`--warna-utama`, `--warna-sekunder`, `--warna-aksen`).
