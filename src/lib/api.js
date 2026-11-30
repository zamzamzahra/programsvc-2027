import { supabase } from './supabase.js';

const KEY = 'sp_token';
export const tokenStore = {
  get() { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } },
  set(v) { try { localStorage.setItem(KEY, v); } catch { /* diabaikan */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* diabaikan */ } },
};

/** Panggil fungsi RPC Supabase; lempar Error berisi pesan yang ramah dibaca. */
export async function rpc(fn, args = {}) {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi. Isi file .env terlebih dahulu.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const e = new Error(error.message || 'Terjadi gangguan. Coba lagi.');
    e.code = error.code;
    throw e;
  }
  return data;
}

export const isSesiHabis = (e) => e && (e.code === '28000' || /Sesi berakhir/i.test(e.message || ''));
