import { BY_ID } from './programs.js';

export const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const PROGRAM_HARI = { 1: 'seger', 2: 'wisla', 3: 'shabugi', 4: 'sergab', 5: 'cermat' };
/** Bulan pelaksanaan Sambung Rasa (sesuai jadwal program). */
export const BULAN_SAMBUNG_RASA = [3, 7, 9, 12];

/** Waktu sekarang di zona WIB (Asia/Jakarta), terlepas dari zona perangkat. */
export function sekarangWIB() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  return { hari: d.getDay(), jam: d.getHours(), tanggal: d.getDate(), bulan: d.getMonth() + 1, tahun: d.getFullYear() };
}

export function sapaan(jam) {
  if (jam < 11) return 'Selamat pagi';
  if (jam < 15) return 'Selamat siang';
  if (jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function programHariIni(hari) {
  const id = PROGRAM_HARI[hari];
  return id ? BY_ID[id] : null;
}
/** Program harian berikutnya (untuk Sabtu/Minggu: Senin). */
export function programBerikutnya(hari) {
  const h = hari === 6 ? 1 : hari === 0 ? 1 : hari;
  return { hari: NAMA_HARI[h], program: BY_ID[PROGRAM_HARI[h]] };
}
