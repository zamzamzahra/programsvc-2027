import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { tglSaja } from '../lib/util.js';

const KUNCI = 'sp_ide_kode';
const baca = () => { try { return JSON.parse(localStorage.getItem(KUNCI) || '[]'); } catch { return []; } };
const simpan = (v) => { try { localStorage.setItem(KUNCI, JSON.stringify(v.slice(0, 50))); } catch { /* diabaikan */ } };

export default function Ide() {
  const { token, sesiHabis } = useAuth();
  const toast = useToast();
  const [isi, setIsi] = useState('');
  const [busy, setBusy] = useState(false);
  const [kodeBaru, setKodeBaru] = useState('');
  const [saya, setSaya] = useState([]);

  const muat = useCallback(() => {
    const k = baca();
    if (!k.length) return setSaya([]);
    rpc('ide_status', { p_token: token, p_kode: k }).then((d) => setSaya(d || [])).catch((e) => { if (isSesiHabis(e)) sesiHabis(); });
  }, [token, sesiHabis]);
  useEffect(() => { muat(); }, [muat]);

  const kirim = async (e) => {
    e.preventDefault();
    if (isi.trim().length < 5) return toast('Tulis minimal 5 karakter ya.');
    setBusy(true);
    try {
      const r = await rpc('ide_kirim', { p_token: token, p_isi: isi });
      simpan([r.kode, ...baca()]);
      setKodeBaru(r.kode); setIsi('');
      muat();
    } catch (x) { if (isSesiHabis(x)) sesiHabis(); else toast(x.message); } finally { setBusy(false); }
  };

  return (
    <section className="mx-auto max-w-2xl">
      <h2 className="text-3xl font-bold uppercase">Ide &amp; Feedback</h2>
      <p className="mb-4 text-sm text-redup">Sampaikan ide atau masukan untuk tim harmonisasi. Pengirim tidak disimpan di data ide: nama dan departemenmu tidak ikut tercatat.</p>

      {kodeBaru ? (
        <div className="kartu border-l-8 border-l-utama">
          <h3 className="text-2xl font-bold uppercase">Terima kasih!</h3>
          <p className="mt-1">Masukanmu sudah diterima. Simpan kode ini untuk memantau statusnya:</p>
          <p className="my-2 inline-block rounded-md bg-sekunder px-3 py-1.5 text-xl font-bold tracking-wider text-utama">{kodeBaru}</p>
          <div><button type="button" className="btn btn-garis" onClick={() => setKodeBaru('')}>Kirim lagi</button></div>
        </div>
      ) : (
        <form onSubmit={kirim} className="kartu" noValidate>
          <label className="label" htmlFor="ide">Ide atau feedback</label>
          <textarea id="ide" className="field min-h-[140px]" maxLength={1000} value={isi} onChange={(e) => setIsi(e.target.value)} placeholder="Apa yang bisa kita perbaiki atau tambahkan?" />
          <p className="mb-3 text-right text-xs text-redup">{isi.length}/1000</p>
          <p className="mb-3 text-xs text-redup">Jangan menulis data pribadi yang bisa mengungkap identitasmu.</p>
          <button className="btn w-full" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim Anonim'}</button>
        </form>
      )}

      <div className="mt-6">
        <h3 className="mb-2 text-2xl font-bold uppercase">Pantau masukanmu</h3>
        <ul className="space-y-2">
          {saya.map((i) => (
            <li key={i.kode} className="kartu">
              <div className="flex items-center justify-between gap-2">
                <b className="tracking-wider">{i.kode}</b>
                <span className="rounded bg-utama px-2 py-0.5 text-xs font-bold">{i.status}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm">{i.isi}</p>
              <p className="mt-1 text-xs text-redup">Dikirim {tglSaja(i.created_at)}</p>
            </li>
          ))}
          {!saya.length && <li className="text-sm text-redup">Kode masukan yang kamu kirim dari perangkat ini akan tampil di sini.</li>}
        </ul>
      </div>
    </section>
  );
}
