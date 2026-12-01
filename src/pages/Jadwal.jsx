import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { NAMA_BULAN, NAMA_HARI, PROGRAM_HARI } from '../lib/hari.js';
import { BY_ID } from '../lib/programs.js';
import { labelHitung, selisihHari, tglHari } from '../lib/util.js';

export default function Jadwal() {
  const { token, refresh, sesiHabis } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [semua, setSemua] = useState(false);
  const [busy, setBusy] = useState('');

  const galat = useCallback((e) => { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }, [sesiHabis, toast]);
  const muat = useCallback(() => rpc('jadwal_list', { p_token: token }).then((d) => setList(d || [])).catch(galat), [token, galat]);
  useEffect(() => { muat(); }, [muat]);

  const ikuti = async (j) => {
    setBusy(j.id);
    try {
      const r = await rpc('toggle_ikut_event', { p_token: token, p_jadwal: j.id });
      toast(r.joined ? `Kamu terdaftar di ${j.program}. Sampai jumpa!` : `Pendaftaran ${j.program} dibatalkan`);
      await Promise.all([muat(), refresh()]);
    } catch (x) { galat(x); } finally { setBusy(''); }
  };

  const grup = useMemo(() => {
    const m = new Map();
    (list || []).filter((j) => semua || selisihHari(j.tanggal) >= 0).forEach((j) => {
      const k = String(j.tanggal).slice(0, 7);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(j);
    });
    return [...m.entries()];
  }, [list, semua]);

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-3xl font-bold uppercase">Jadwal Event</h2>
          <p className="text-sm text-redup">Tekan "Ikuti" pada event yang akan datang untuk mendaftar.</p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Tampilan">
          <button type="button" className="chip" aria-pressed={!semua} onClick={() => setSemua(false)}>Mendatang</button>
          <button type="button" className="chip" aria-pressed={semua} onClick={() => setSemua(true)}>Semua</button>
        </div>
      </div>

      <div className="kartu mb-4 border-l-8 border-l-utama">
        <p className="font-semibold">Program harian, Senin sampai Jumat</p>
        <p className="text-sm text-redup">{[1, 2, 3, 4, 5].map((h) => `${NAMA_HARI[h]}: ${BY_ID[PROGRAM_HARI[h]].nama}`).join(' · ')}</p>
      </div>

      {list === null && <p className="text-redup">Memuat...</p>}
      <div className="space-y-5">
        {grup.map(([bulan, items]) => (
          <div key={bulan}>
            <h3 className="mb-2 text-2xl font-bold uppercase">{NAMA_BULAN[Number(bulan.slice(5)) - 1]} {bulan.slice(0, 4)}</h3>
            <ul className="space-y-2">
              {items.map((j) => {
                const lewat = selisihHari(j.tanggal) < 0;
                return (
                  <li key={j.id} className={`kartu flex flex-wrap items-center gap-3 ${lewat ? 'opacity-60' : ''}`}>
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-md bg-sekunder text-utama">
                      <span className="judul text-2xl font-bold leading-none">{Number(String(j.tanggal).slice(8, 10))}</span>
                      <span className="text-[10px] uppercase">{NAMA_BULAN[Number(bulan.slice(5)) - 1].slice(0, 3)}</span>
                    </div>
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="font-semibold">{j.program}{BY_ID[j.program_id]?.ext ? <span className="font-normal text-aksen"> · {BY_ID[j.program_id].ext}</span> : ''}</p>
                      <p className="text-sm text-redup">{tglHari(j.tanggal)}{j.keterangan ? ` · ${j.keterangan.replace(/^\[Contoh\]\s*/, '')}` : ''}</p>
                      <p className="text-xs text-redup">{j.jumlah_peserta} peserta terdaftar</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="rounded bg-utama px-2 py-0.5 text-xs font-semibold">{labelHitung(j.tanggal)}</span>
                      {!lewat && (
                        <button type="button" className={`btn px-3 py-1 ${j.saya_ikut ? 'btn-ok' : ''}`} aria-pressed={j.saya_ikut} disabled={busy === j.id} onClick={() => ikuti(j)}>
                          {j.saya_ikut ? 'Terdaftar ✓' : 'Ikuti'}
                        </button>
                      )}
                      {lewat && j.saya_ikut && <span className="text-xs">Kamu ikut ✓</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {list && !grup.length && <p className="kartu text-redup">{semua ? 'Belum ada jadwal.' : 'Belum ada jadwal mendatang.'}</p>}
      </div>
    </section>
  );
}
