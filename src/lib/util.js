/** Ketik angka saja; "/" ditambahkan otomatis menjadi DD/MM/YYYY. */
export function maskTanggal(nilai, sedangHapus = false) {
  const d = String(nilai).replace(/\D/g, '').slice(0, 8);
  let out = d.slice(0, 2);
  if (d.length > 2) out += '/' + d.slice(2, 4);
  if (d.length > 4) out += '/' + d.slice(4, 8);
  if (!sedangHapus && (d.length === 2 || d.length === 4)) out += '/';
  return out;
}

/** "15/03/1992" -> "1992-03-15" (null bila tidak valid). */
export function tanggalKeISO(teks) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(teks.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1900 || dt.getTime() > Date.now()) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
export function tanggalID(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}
export function ddmm(iso) {
  const [, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}`;
}
export function tambahHari(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function waktuRelatif(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

export const inisial = (nama = '') =>
  nama.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('');

/** Tanggal + jam dalam WIB, mis. "1 Desember 2026, 09.15". */
export function tglWaktuID(iso) {
  const d = new Date(iso);
  const t = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  const j = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta', hour12: false });
  return `${t}, ${j.replace(':', '.')} WIB`;
}
export function tglSaja(iso) {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
}

/** Tanggal hari ini (WIB) dalam format YYYY-MM-DD. */
export const hariIniISO = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

/** "2026-12-15" -> "Selasa, 15 Desember 2026" (tanggal saja, tanpa pergeseran zona waktu). */
export function tglHari(iso) {
  return new Date(String(iso).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
export function tglPendek(iso) {
  return new Date(String(iso).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
/** Selisih hari dari hari ini (WIB): 0 = hari ini, negatif = sudah lewat. */
export function selisihHari(iso) {
  return Math.round((Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z') - Date.parse(hariIniISO() + 'T00:00:00Z')) / 86400000);
}
export function labelHitung(iso) {
  const s = selisihHari(iso);
  if (s === 0) return 'Hari ini';
  if (s === 1) return 'Besok';
  if (s > 1) return `${s} hari lagi`;
  return 'Sudah lewat';
}
