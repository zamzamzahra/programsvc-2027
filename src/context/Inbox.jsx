import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { rpc, isSesiHabis } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { useAuth } from './Auth.jsx';
import { useToast } from '../components/Toast.jsx';

const Ctx = createContext(null);
export const useInbox = () => useContext(Ctx);

/**
 * Kotak masuk ucapan pribadi.
 * - Supabase Realtime (Broadcast, kanal "inbox:<id penerima>") memberi sinyal saat ada ucapan baru;
 *   isi pesan tetap diambil lewat RPC yang diperiksa token sesi.
 * - Cadangan: auto-refresh tiap 15 detik jika Realtime terputus.
 */
export function InboxProvider({ children }) {
  const { token, me, sesiHabis } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [live, setLive] = useState(false);
  const [memuat, setMemuat] = useState(true);
  const dikenal = useRef(null);

  const muat = useCallback(async () => {
    if (!token) return;
    try {
      const data = (await rpc('inbox', { p_token: token })) || [];
      if (dikenal.current) {
        const baru = data.filter((x) => !dikenal.current.has(x.id));
        if (baru.length) toast(`🎂 Ucapan baru dari ${baru[0].pengirim_nama}${baru.length > 1 ? ` dan ${baru.length - 1} lainnya` : ''}`);
      }
      dikenal.current = new Set(data.map((x) => x.id));
      setItems(data);
    } catch (e) {
      if (isSesiHabis(e)) sesiHabis();
    } finally {
      setMemuat(false);
    }
  }, [token, toast, sesiHabis]);

  useEffect(() => {
    if (!token || !me?.id) { setItems([]); dikenal.current = null; return undefined; }
    setMemuat(true);
    dikenal.current = null;
    muat(false);
    let ch;
    if (supabase) {
      ch = supabase
        .channel('inbox:' + me.id)
        .on('broadcast', { event: 'baru' }, () => muat(true))
        .subscribe((s) => setLive(s === 'SUBSCRIBED'));
    }
    const t = setInterval(() => { if (!document.hidden) muat(true); }, 15000);
    const onVis = () => { if (!document.hidden) muat(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      if (ch) supabase.removeChannel(ch);
      setLive(false);
    };
  }, [token, me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const tandaiDibaca = useCallback(async () => {
    if (!token) return;
    setItems((a) => a.map((x) => ({ ...x, dibaca: true })));
    try { await rpc('tandai_dibaca', { p_token: token }); } catch { /* dicoba lagi saat refresh */ }
  }, [token]);

  const belumDibaca = items.filter((x) => !x.dibaca).length;
  return <Ctx.Provider value={{ items, belumDibaca, live, memuat, muat, tandaiDibaca }}>{children}</Ctx.Provider>;
}
