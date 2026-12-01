# Service Program (React + Vite + Tailwind + Supabase)

Portal Divisi Service PT United Tractors Tbk. "Connected People, Stronger Service".

## 1. Siapkan Supabase
1. Buat project di supabase.com.
2. Buka **SQL Editor > New query**, jalankan berurutan (satu per satu):
   `supabase/01_schema.sql`, `02_data_contoh.sql`, `03_fitur_lanjutan.sql`, `04_data_contoh_lanjutan.sql`, `05_jadwal_dan_impor.sql`, `06_data_contoh_jadwal.sql`.
   File 02 dan 04 berisi data dummy (karyawan, check-in, cerita, pensiunan, ide). Semua aman dijalankan ulang.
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

## Fitur
- **Beranda:** sapaan, program harian otomatis sesuai hari (Senin SEGER, Selasa WISLA, Rabu SHABUGI, Kamis SERGAB, Jumat CERMAT), highlight bulan ini, ulang tahun bulan ini, jalan pintas ke Ide & Feedback.
- **Galeri Cerita:** semua program bisa dipilih, foto opsional (diperkecil di browser), like dan komentar, tampil tanggal dibagikan.
- **Ulang Tahun:** daftar otomatis bulan ini, 4 template kartu bertema kuning-hitam-abu, pratinjau, kirim ke kotak masuk penerima.
- **Perpisahan Pensiun:** profil singkat dan pesan/kesan rekan kerja. Admin dapat menambah profil pensiunan.
- **Ide & Feedback Anonim:** identitas pengirim tidak disimpan; pengirim memantau status lewat kode.
- **Dashboard Admin:** partisipasi departemen program daily per minggu, nama peserta per program, ide masuk (ubah status), unduh CSV pilihan.

Foto cerita disimpan sebagai teks kecil di database (cukup untuk prototipe). Untuk produksi, pindahkan ke Supabase Storage.

## Jadwal Event dan Data Karyawan (Dashboard Admin)
- **Jadwal Event:** tiap program non-Daily dapat memiliki banyak tanggal. Tambah, ubah, hapus dari Dashboard Admin > Jadwal Event. Tanggal tampil di Beranda (event berikutnya, event bulan ini), kartu Program, dan halaman Jadwal. Program Daily otomatis Senin sampai Jumat.
- **Data Karyawan:** unggah CSV (kolom `nama, departemen, tanggal_lahir, is_admin`; tanggal YYYY-MM-DD atau DD/MM/YYYY; pemisah koma atau titik koma). Ada pratinjau dan validasi, mode lewati/perbarui, daftar karyawan, hapus, dan tombol "Hapus semua data contoh".
- Urutan aman saat go-live: impor karyawan asli (termasuk admin asli), keluar, masuk sebagai admin asli, lalu hapus data contoh.

## Tahap 4: Daftar, Ide anonim opsional, Laporan Kustom
- Jalankan `supabase/07_ide_laporan_daftar.sql` di SQL Editor (setelah 01 sampai 06).
- Login/Daftar: karyawan yang belum punya akun mendaftar dengan nama lengkap + tanggal lahir; departemen diisi sekali setelah masuk.
- Ide & Feedback: program opsional; anonim atau "Sertakan nama saya" (nama dan departemen diambil dari akun).
- Check-in dan "Ikuti" di program dihapus; tombol Ikuti hanya ada di event mendatang pada Jadwal Event.
- Perpisahan Pensiun tampil untuk karyawan hanya pada H-30 sampai H+30; admin melihat semua dan dapat menghapus.
- Admin dapat menghapus cerita dan komentar.
- Dashboard Admin > Laporan Kustom: pilih data, rentang, filter, kolom atau pengelompokan, unduh CSV, simpan sebagai kotak di Dashboard Saya.
