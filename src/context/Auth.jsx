import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSesiHabis, rpc, tokenStore } from '../lib/api.js';
import { configured } from '../lib/supabase.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(tokenStore.get());
  const [me, setMe] = useState(null);
  const [status, setStatus] = useState(configured && tokenStore.get() ? 'loading' : 'out');

  const keluarLokal = useCallback(() => {
    tokenStore.clear();
    setToken('');
    setMe(null);
    setStatus('out');
  }, []);

  const muatProfil = useCallback(async (t) => {
    try {
      const p = await rpc('profil', { p_token: t });
      setMe(p);
      setStatus('in');
      return p;
    } catch (e) {
      if (isSesiHabis(e)) keluarLokal();
      throw e;
    }
  }, [keluarLokal]);

  useEffect(() => {
    if (token && status === 'loading') muatProfil(token).catch(() => keluarLokal());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const masuk = async (nama, tglISO) => {
    const r = await rpc('login_karyawan', { p_nama: nama, p_tgl: tglISO });
    if (!r?.ok) throw new Error(r?.pesan || 'Nama atau tanggal lahir tidak cocok.');
    tokenStore.set(r.token);
    setToken(r.token);
    await muatProfil(r.token);
  };

  const daftar = async (nama, tglISO) => {
    const r = await rpc('daftar_karyawan', { p_nama: nama, p_tgl: tglISO });
    if (!r?.ok) throw new Error(r?.pesan || 'Pendaftaran gagal. Coba lagi.');
    tokenStore.set(r.token);
    setToken(r.token);
    await muatProfil(r.token);
  };

  const keluar = async () => {
    const t = token;
    keluarLokal();
    try { await rpc('logout', { p_token: t }); } catch { /* sesi akan kedaluwarsa sendiri */ }
  };

  const refresh = useCallback(() => (token ? muatProfil(token) : Promise.resolve()), [token, muatProfil]);

  return (
    <Ctx.Provider value={{ token, me, status, masuk, daftar, keluar, refresh, sesiHabis: keluarLokal }}>
      {children}
    </Ctx.Provider>
  );
}
