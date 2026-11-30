import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useInbox } from '../context/Inbox.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { supabase } from '../lib/supabase.js';
import { waktuRelatif } from '../lib/util.js';

export default function Ucapan() {
  const { token, sesiHabis } = useAuth();
  const { items, belumDibaca, live, memuat, tandaiDibaca } = useInbox();
  const toast = useToast();
  const [rekan, setRekan] = useState([]);
  const [cari, setCari] = useState('');
  const [tujuan, setTujuan] = useState(null);
  const [pesan, setPesan] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    rpc('daftar_rekan', { p_token: token }).then((d) => setRekan(d || [])).catch((e) => { if (isSesiHabis(e)) sesiHabis(); });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tandai sudah dibaca saat meninggalkan halaman ini.
  useEffect(() => () => { tandaiDibaca(); }, [tandaiDibaca]);

  const urut = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return rekan
      .filter((r) => !k || (r.nama + ' ' + r.departemen).toLowerCase().includes(k))
      .sort((a, b) => (b.hari_ini - a.hari_ini) || (b.bulan_ini - a.bulan_ini) || a.nama.localeCompare(b.nama));
  }, [rekan, cari]);

  const kirim = async (e) => {
    e.preventDefault();
    if (!tujuan) return toast('Pilih rekan penerima dulu.');
    if (!pesan.trim()) return toast('Tulis ucapannya dulu.');
    setBusy(true);
    try {
      await rpc('kirim_ucapan', { p_token: token, p_penerima: tujuan.id, p_pesan: pesan });
      // Sinyal realtime ke penerima (tanpa isi pesan); server juga mengirim sinyal yang sama.
      try {
        const ch = supabase.channel('inbox:' + tujuan.id);
        await ch.send({ type: 'broadcast', event: 'baru', payload: {} });
        supabase.removeChannel(ch);
      } catch { /* cadangan: auto-refresh penerima */ }
      toast(`Ucapan untuk ${tujuan.nama} terkirim 🎉`);
      setPesan('');
      setTujuan(null);
    } catch (x) {
      if (isSesiHabis(x)) sesiHabis(); else toast(x.message);
    } finally { setBusy(false); }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-3xl font-bold uppercase">Kotak Masuk Ucapan</h2>
          {belumDibaca > 0 && <button type="button" className="btn btn-garis" onClick={tandaiDibaca}>Tandai dibaca ({belumDibaca})</button>}
        </div>
        <p className="mb-3 text-xs text-redup">{live ? '● Terhubung langsung: ucapan baru muncul otomatis.' : '○ Auto-refresh tiap 15 detik.'}</p>
        <ul className="space-y-3">
          {items.map((u) => (
            <li key={u.id} className={`kartu ${u.dibaca ? '' : 'border-l-8 border-l-utama'}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{u.pengirim_nama} <span className="text-sm font-normal text-redup">· {u.pengirim_dept}</span></p>
                {!u.dibaca && <span className="rounded bg-utama px-2 py-0.5 text-xs font-bold">Baru</span>}
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words">{u.pesan}</p>
              <p className="mt-2 text-xs text-redup">{waktuRelatif(u.created_at)}</p>
            </li>
          ))}
          {!items.length && <li className="kartu text-redup">{memuat ? 'Memuat...' : 'Belum ada ucapan. Ucapan dari rekan kerja akan muncul di sini.'}</li>}
        </ul>
      </div>

      <form onSubmit={kirim} className="kartu h-fit" noValidate>
        <h2 className="mb-1 text-3xl font-bold uppercase">Kirim Ucapan</h2>
        <p className="mb-3 text-sm text-redup">Pilih rekan kerja. Yang berulang tahun hari ini tampil paling atas.</p>
        <input className="field mb-2" placeholder="Cari nama atau departemen" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari rekan" />
        <ul className="mb-3 max-h-56 overflow-y-auto rounded-md border-2 border-garis" role="listbox" aria-label="Pilih penerima">
          {urut.map((r) => (
            <li key={r.id}>
              <button type="button" role="option" aria-selected={tujuan?.id === r.id}
                onClick={() => setTujuan(r)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm ${tujuan?.id === r.id ? 'bg-utama font-semibold' : 'hover:bg-black/5'}`}>
                <span>{r.nama} <span className="text-redup">· {r.departemen}</span></span>
                <span className="shrink-0 text-xs">{r.hari_ini ? '🎂 Hari ini!' : r.bulan_ini ? `🎈 ${r.ultah}` : ''}</span>
              </button>
            </li>
          ))}
          {!urut.length && <li className="px-3 py-2 text-sm text-redup">Tidak ada rekan ditemukan.</li>}
        </ul>
        <label className="label" htmlFor="pesan">Ucapan{tujuan ? ` untuk ${tujuan.nama}` : ''}</label>
        <textarea id="pesan" className="field min-h-[110px]" maxLength={500} value={pesan} onChange={(e) => setPesan(e.target.value)} placeholder="Selamat ulang tahun! Semoga..." />
        <p className="mb-3 text-right text-xs text-redup">{pesan.length}/500</p>
        <button type="submit" className="btn w-full" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim Ucapan'}</button>
      </form>
    </section>
  );
}
