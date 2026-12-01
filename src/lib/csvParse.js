import { DEPARTEMEN } from './programs.js';

/** Baca teks CSV (koma, titik koma, atau tab; kutip ganda didukung) menjadi array baris. */
export function parseCSV(teks) {
  const s = String(teks).replace(/^﻿/, '');
  const baris1 = s.split(/\r?\n/, 1)[0] || '';
  const hitung = (c) => baris1.split(c).length - 1;
  const pemisah = hitung(';') > hitung(',') ? ';' : hitung('\t') > hitung(',') ? '\t' : ',';
  const rows = [];
  let row = [], sel = '', kutip = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (kutip) {
      if (c === '"' && s[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') kutip = false;
      else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === pemisah) { row.push(sel); sel = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(sel); sel = '';
      rows.push(row); row = [];
    } else sel += c;
  }
  if (sel !== '' || row.length) { row.push(sel); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
}

const norm = (v) => String(v || '').trim().toLowerCase().replace(/[\s_\-]+/g, '');
const KOLOM = {
  nama: ['nama', 'namalengkap', 'name'],
  departemen: ['departemen', 'dept', 'department', 'departement'],
  tanggal_lahir: ['tanggallahir', 'tgllahir', 'tanggal', 'dob', 'birthdate', 'ttl'],
  is_admin: ['isadmin', 'admin', 'peran', 'role'],
};
const DEPT = new Map(DEPARTEMEN.map((d) => [d.replace(/\s+/g, '').toUpperCase(), d]));

/** Terima YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, atau DD.MM.YYYY. Hasil: YYYY-MM-DD atau null. */
export function normalTanggal(v) {
  const t = String(v || '').trim();
  let y, m, d;
  let x = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(t);
  if (x) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(t))) { d = +x[1]; m = +x[2]; y = +x[3]; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1900 || dt.getTime() > Date.now()) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Ubah isi CSV karyawan menjadi baris terverifikasi: { no, nama, departemen, tanggal_lahir, is_admin, error }. */
export function parseKaryawan(teks) {
  const rows = parseCSV(teks);
  if (!rows.length) return { error: 'File kosong.', baris: [] };
  const head = rows[0].map(norm);
  const idx = {};
  for (const [k, alias] of Object.entries(KOLOM)) idx[k] = head.findIndex((h) => alias.includes(h));
  const hilang = ['nama', 'departemen', 'tanggal_lahir'].filter((k) => idx[k] < 0);
  if (hilang.length) return { error: `Kolom wajib tidak ditemukan: ${hilang.join(', ')}. Gunakan template CSV.`, baris: [] };

  const lihat = new Set();
  const baris = rows.slice(1).map((r, i) => {
    const no = i + 2;
    const nama = String(r[idx.nama] || '').trim().replace(/\s+/g, ' ');
    const deptRaw = String(r[idx.departemen] || '').trim();
    const dept = DEPT.get(deptRaw.replace(/\s+/g, '').toUpperCase());
    const tgl = normalTanggal(r[idx.tanggal_lahir]);
    let isAdmin = false, error = '';
    if (idx.is_admin >= 0) {
      const a = norm(r[idx.is_admin]);
      if (['true', '1', 'ya', 'y', 'yes', 'admin'].includes(a)) isAdmin = true;
      else if (!['', 'false', '0', 'tidak', 'no', 'n', 'karyawan'].includes(a)) error = 'Kolom is_admin harus true/false';
    }
    if (!nama) error = 'Nama kosong';
    else if (nama.length > 100) error = 'Nama terlalu panjang';
    else if (!dept) error = `Departemen "${deptRaw}" tidak dikenal`;
    else if (!tgl) error = 'Tanggal lahir tidak valid (pakai YYYY-MM-DD atau DD/MM/YYYY)';
    if (!error) {
      const kunci = nama.toLowerCase() + '|' + tgl;
      if (lihat.has(kunci)) error = 'Duplikat di dalam file';
      lihat.add(kunci);
    }
    return { no, nama, departemen: dept || deptRaw, tanggal_lahir: tgl || '', is_admin: isAdmin, error };
  });
  return { error: baris.length ? '' : 'Tidak ada baris data di bawah judul kolom.', baris };
}
