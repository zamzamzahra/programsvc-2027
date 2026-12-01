import { rpc } from './api.js';
import { hariIniISO, tambahHari } from './util.js';

/** Definisi sumber data untuk Laporan Kustom. Kolom ([key, label]) harus sama dengan hasil fungsi admin_laporan. */
export const SUMBER = {
  checkin: {
    judul: 'Check-in program harian (riwayat)', tanggal: true, dept: true, program: true, unik: 'nama',
    kolom: [['tanggal', 'Tanggal'], ['bulan', 'Bulan'], ['minggu_mulai', 'Minggu mulai (Senin)'], ['nama', 'Nama Lengkap'], ['departemen', 'Departemen'], ['tanggal_lahir', 'Tanggal Lahir'], ['program', 'Program Harmonisasi'], ['kategori', 'Kategori']],
    kelompok: ['departemen', 'program', 'kategori', 'tanggal', 'minggu_mulai', 'bulan', 'nama'],
  },
  pendaftaran: {
    judul: 'Pendaftaran event (siapa ikut event apa)', tanggal: true, dept: true, program: true, unik: 'nama',
    kolom: [['tanggal', 'Tanggal Event'], ['bulan', 'Bulan Event'], ['program', 'Program Harmonisasi'], ['kategori', 'Kategori'], ['keterangan', 'Keterangan Event'], ['nama', 'Nama Lengkap'], ['departemen', 'Departemen'], ['tanggal_lahir', 'Tanggal Lahir'], ['tanggal_daftar', 'Tanggal Mendaftar']],
    kelompok: ['program', 'departemen', 'kategori', 'tanggal', 'bulan', 'nama'],
  },
  karyawan: {
    judul: 'Data karyawan', tanggal: true, dept: true, program: false, unik: 'nama',
    kolom: [['nama', 'Nama Lengkap'], ['departemen', 'Departemen'], ['tanggal_lahir', 'Tanggal Lahir'], ['bulan_lahir', 'Bulan Lahir'], ['peran', 'Peran'], ['jumlah_event', 'Jumlah Event Diikuti'], ['jumlah_checkin', 'Jumlah Check-in (riwayat)'], ['jumlah_cerita', 'Jumlah Cerita']],
    kelompok: ['departemen', 'peran', 'bulan_lahir'],
    catatan: 'Rentang tanggal memengaruhi hitungan event dan check-in per orang.',
  },
  cerita: {
    judul: 'Galeri Cerita', tanggal: true, dept: true, program: true, unik: 'nama',
    kolom: [['tanggal', 'Tanggal Dibagikan'], ['bulan', 'Bulan'], ['nama', 'Nama Lengkap'], ['departemen', 'Departemen'], ['program', 'Program Harmonisasi'], ['kategori', 'Kategori'], ['isi', 'Isi Cerita'], ['jumlah_suka', 'Jumlah Suka'], ['jumlah_komentar', 'Jumlah Komentar']],
    kelompok: ['program', 'departemen', 'kategori', 'tanggal', 'bulan', 'nama'],
  },
  ide: {
    judul: 'Ide & Feedback', tanggal: true, dept: true, program: true, unik: null,
    kolom: [['tanggal', 'Tanggal'], ['bulan', 'Bulan'], ['program', 'Program Harmonisasi'], ['kategori', 'Kategori'], ['pengirim', 'Pengirim'], ['departemen', 'Departemen Pengirim'], ['status', 'Status'], ['kode', 'Kode'], ['isi', 'Isi']],
    kelompok: ['program', 'status', 'departemen', 'pengirim', 'tanggal', 'bulan', 'kategori'],
  },
  jadwal: {
    judul: 'Jadwal event', tanggal: true, dept: false, program: true, unik: null,
    kolom: [['tanggal', 'Tanggal Event'], ['bulan', 'Bulan'], ['program', 'Program Harmonisasi'], ['kategori', 'Kategori'], ['keterangan', 'Keterangan'], ['jumlah_peserta', 'Jumlah Peserta']],
    kelompok: ['program', 'kategori', 'bulan'],
  },
};

export const RENTANG = [['semua', 'Semua waktu'], ['7', '7 hari terakhir'], ['30', '30 hari terakhir'], ['bulan', 'Bulan ini'], ['tahun', 'Tahun ini'], ['custom', 'Pilih tanggal sendiri']];

export const labelKolom = (sumber, key) => (SUMBER[sumber].kolom.find((k) => k[0] === key) || [key, key])[1];

/** Ubah pilihan rentang menjadi { dari, sampai } (YYYY-MM-DD atau null). Dihitung saat tampil agar dashboard selalu terbaru. */
export function hitungRentang(cfg) {
  const h = hariIniISO();
  switch (cfg.rentang) {
    case '7': return { dari: tambahHari(h, -6), sampai: h };
    case '30': return { dari: tambahHari(h, -29), sampai: h };
    case 'bulan': return { dari: h.slice(0, 8) + '01', sampai: null };
    case 'tahun': return { dari: h.slice(0, 5) + '01-01', sampai: null };
    case 'custom': return { dari: cfg.dari || null, sampai: cfg.sampai || null };
    default: return { dari: null, sampai: null };
  }
}

export const cfgAwal = () => ({
  judul: '', sumber: 'checkin', rentang: '30', dari: '', sampai: '', dept: '', program: '',
  mode: 'ringkasan', kolom: SUMBER.checkin.kolom.map((k) => k[0]), kelompok: ['departemen', ''],
});

export async function ambilData(token, cfg) {
  const { dari, sampai } = hitungRentang(cfg);
  const s = SUMBER[cfg.sumber];
  const r = await rpc('admin_laporan', {
    p_token: token, p_sumber: cfg.sumber, p_dari: dari, p_sampai: sampai,
    p_dept: s.dept && cfg.dept ? cfg.dept : null,
    p_program: s.program && cfg.program ? cfg.program : null,
  });
  return { baris: r.baris || [], terpotong: !!r.terpotong };
}

/** Hasilkan tabel siap tampil dan siap diunduh: { kolom: [{key,label}], baris: [obj] }. */
const bersih = (v) => (v === '-' ? '(kosong)' : v);

export function olah(cfg, mentah) {
  const s = SUMBER[cfg.sumber];
  if (cfg.mode === 'rincian') {
    const keys = s.kolom.map((k) => k[0]).filter((k) => cfg.kolom.includes(k));
    return { kolom: keys.map((k) => ({ key: k, label: labelKolom(cfg.sumber, k) })), baris: mentah.map((r) => Object.fromEntries(keys.map((k) => [k, bersih(r[k])]))) };
  }
  const kel = (cfg.kelompok || []).filter(Boolean).filter((k, i, a) => a.indexOf(k) === i);
  const peta = new Map();
  mentah.forEach((r) => {
    const kunci = kel.map((k) => bersih(r[k] ?? '')).join('\u0001');
    let g = peta.get(kunci);
    if (!g) { g = { baris: Object.fromEntries(kel.map((k) => [k, bersih(r[k] ?? '')])), jumlah: 0, unik: new Set() }; peta.set(kunci, g); }
    g.jumlah += 1;
    if (s.unik) g.unik.add(r[s.unik]);
  });
  const kolom = [...kel.map((k) => ({ key: k, label: labelKolom(cfg.sumber, k) })), { key: 'jumlah', label: 'Jumlah Baris' }];
  if (s.unik) kolom.push({ key: 'karyawan_unik', label: 'Jumlah Karyawan Unik' });
  const baris = [...peta.values()].map((g) => ({ ...g.baris, jumlah: g.jumlah, ...(s.unik ? { karyawan_unik: g.unik.size } : {}) }));
  const waktu = ['tanggal', 'minggu_mulai', 'bulan'].includes(kel[0]);
  baris.sort((a, b) => (waktu ? String(a[kel[0]]).localeCompare(String(b[kel[0]])) : b.jumlah - a.jumlah));
  return { kolom, baris };
}
