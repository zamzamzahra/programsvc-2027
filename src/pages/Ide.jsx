import { useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { KATEGORI, PROGRAMS } from '../lib/programs.js';

export default function Ide() {
  const { token, me, sesiHabis } = useAuth();
  const toast = useToast();
  const [isi, setIsi] = useState('');
  const [prog, setProg] = useState('');
  const [anonim, setAnonim] = useState(true);
  const [busy, setBusy] = useState(false);
  const [terkirim, setTerkirim] = useState(false);
  const dept = me.departemen && me.departemen !== '-' ? me.departemen : '';

  const kirim = async (e) => {
    e.preventDefault();
    if (isi.trim().length < 5) return toast('Tulis minimal 5 karakter ya.');
    setBusy(true);
    try {
      await rpc('ide_kirim', { p_token: token, p_isi: isi, p_program: prog || null, p_anonim: anonim });
      setTerkirim(true); setIsi(''); setProg('');
    } catch (x) { if (isSesiHabis(x)) sesiHabis(); else toast(x.message); } finally { setBusy(false); }
  };

  return (
    <section className="mx-auto max-w-2xl">
      <h2 className="text-3xl font-bold uppercase">Ide &amp; Feedback</h2>
      <p className="mb-4 text-sm text-redup">Sampaikan ide atau masukan untuk tim harmonisasi. Kamu bebas memilih tetap anonim atau menyertakan nama.</p>

      {terkirim ? (
        <div className="kartu border-l-8 border-l-utama">
          <h3 className="text-2xl font-bold uppercase">Terima kasih!</h3>
          <p className="mt-1">Masukanmu sudah diterima tim harmonisasi.</p>
          <button type="button" className="btn btn-garis mt-3" onClick={() => setTerkirim(false)}>Kirim lagi</button>
        </div>
      ) : (
        <form onSubmit={kirim} className="kartu" noValidate>
          <label className="label" htmlFor="ip">Program terkait <span className="font-normal text-redup">(opsional)</span></label>
          <select id="ip" className="field mb-3" value={prog} onChange={(e) => setProg(e.target.value)}>
            <option value="">Tidak terkait program tertentu</option>
            {KATEGORI.map((k) => (
              <optgroup key={k} label={k}>
                {PROGRAMS.filter((p) => p.kat === k).map((p) => <option key={p.id} value={p.id}>{p.nama}{p.ext ? ` (${p.ext})` : ''}</option>)}
              </optgroup>
            ))}
          </select>

          <label className="label" htmlFor="ide">Ide atau feedback</label>
          <textarea id="ide" className="field min-h-[140px]" maxLength={1000} value={isi} onChange={(e) => setIsi(e.target.value)} placeholder="Apa yang bisa kita perbaiki atau tambahkan?" />
          <p className="mb-3 text-right text-xs text-redup">{isi.length}/1000</p>

          <fieldset className="mb-3 space-y-2">
            <legend className="label">Identitas pengirim <span className="font-normal text-redup">(opsional)</span></legend>
            <label className={`flex cursor-pointer items-start gap-2 rounded-md border-2 p-3 text-sm ${anonim ? 'border-sekunder bg-utama/30' : 'border-garis'}`}>
              <input type="radio" name="idn" className="mt-1 accent-black" checked={anonim} onChange={() => setAnonim(true)} />
              <span><b>Kirim anonim</b><br /><span className="text-redup">Nama dan departemenmu tidak disimpan bersama masukan ini.</span></span>
            </label>
            <label className={`flex cursor-pointer items-start gap-2 rounded-md border-2 p-3 text-sm ${!anonim ? 'border-sekunder bg-utama/30' : 'border-garis'}`}>
              <input type="radio" name="idn" className="mt-1 accent-black" checked={!anonim} onChange={() => setAnonim(false)} />
              <span><b>Sertakan nama saya</b><br /><span className="text-redup">Tim harmonisasi melihat: {me.nama}{dept ? `, ${dept}` : ''}.</span></span>
            </label>
          </fieldset>
          {anonim && <p className="mb-3 text-xs text-redup">Jangan menulis data pribadi yang bisa mengungkap identitasmu.</p>}
          <button className="btn w-full" disabled={busy}>{busy ? 'Mengirim...' : anonim ? 'Kirim Anonim' : 'Kirim dengan Nama'}</button>
        </form>
      )}
    </section>
  );
}
