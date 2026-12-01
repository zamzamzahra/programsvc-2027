import { supabase } from './supabase.js';

/** Beri sinyal realtime (tanpa isi pesan) ke penerima ucapan. Server juga mengirim sinyal sama. */
export async function kirimSinyalUcapan(penerimaId) {
  if (!supabase) return;
  try {
    const ch = supabase.channel('inbox:' + penerimaId);
    await ch.send({ type: 'broadcast', event: 'baru', payload: {} });
    supabase.removeChannel(ch);
  } catch { /* cadangan: auto-refresh penerima */ }
}
