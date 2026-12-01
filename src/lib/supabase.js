import { createClient } from '@supabase/supabase-js';

/**
 * Rapikan URL dari .env: buang spasi, tanda kutip, garis miring di akhir, dan path tambahan
 * (mis. salah tempel "https://xxxx.supabase.co/rest/v1/"). Yang dipakai hanya https://xxxx.supabase.co
 */
function rapikanUrl(v) {
  const s = String(v || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    return u.origin;
  } catch {
    return '';
  }
}

const url = rapikanUrl(import.meta.env.VITE_SUPABASE_URL);
const key = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim().replace(/^["']|["']$/g, '');

export const configured = Boolean(url && key);

// Sesi login dikelola sendiri (token dari fungsi login_karyawan), bukan Supabase Auth.
export const supabase = configured
  ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;
