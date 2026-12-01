import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { perkecilFoto } from '../lib/foto.js';
import { KATEGORI, PROGRAMS } from '../lib/programs.js';
import { tglWaktuID } from '../lib/util.js';

const OpsiProgram = () => KATEGORI.map((k) => (
  <optgroup key={k} label={k}>
    {PROGRAMS.filter((p) => p.kat === k).map((p) => <option key={p.id} value={p.id}>{p.nama}{p.ext ? ` (${p.ext})` : ''}</option>)}
  </optgroup>
));

function Kartu({ c, token, me, onUbah, onError }) {
  const [k, setK] = useState('');
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [yakin, setYakin] = useState('');
  const jalan = async (fn) => {
    setBusy(true);
    try { await fn(); await onUbah(); } catch (e) { onError(e); } finally { setBusy(false); }
  };
  return (
    <article className="kartu">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{c.nama} <span className="text-sm font-normal text-redup">· {c.departemen}</span></p>
          <p className="text-xs text-redup">Dibagikan {tglWaktuID(c.created_at)}</p>
        </div>
        <span className="shrink-0 rounded bg-sekunder px-2 py-0.5 text-xs font-semibold text-utama">{c.program}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words">{c.isi}</p>
      {c.foto && <img src={c.foto} alt={`Foto cerita ${c.nama}`} className="mt-2 max-h-80 w-full rounded-md border border-garis object-cover" loading="lazy" />}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={`btn px-3 py-1 ${c.saya_suka ? 'btn-ok' : 'btn-garis'}`} aria-pressed={c.saya_suka} disabled={busy}
          onClick={() => jalan(() => rpc('cerita_toggle_suka', { p_token: token, p_cerita: c.id }))}>
          {c.saya_suka ? '❤' : '🤍'} {c.suka}
        </button>
        <button type="button" className="btn btn-garis px-3 py-1" onClick={() => setBuka(!buka)}>💬 {c.komentar.length}</button>
        {(c.milik_saya || me.is_admin) && (
          yakin === c.id
            ? <button type="button" className="ml-auto text-sm font-semibold text-red-700 underline" disabled={busy}
                onClick={() => jalan(() => rpc('cerita_hapus', { p_token: token, p_cerita: c.id }))}>Yakin hapus cerita?</button>
            : <button type="button" className="ml-auto text-sm text-redup underline" onClick={() => { setYakin(c.id); setTimeout(() => setYakin((v) => (v === c.id ? '' : v)), 4000); }}>{me.is_admin && !c.milik_saya ? 'Hapus (admin)' : 'Hapus'}</button>
        )}
      </div>
      {buka && (
        <div className="mt-3 space-y-2 border-t border-garis pt-3">
          {c.komentar.map((m) => (
            <p key={m.id} className="rounded-md bg-black/5 px-3 py-2 text-sm">
              <b>{m.nama}</b> <span className="text-xs text-redup">· {tglWaktuID(m.created_at)}</span>
              {(m.milik_saya || me.is_admin) && (
                yakin === m.id
                  ? <button type="button" className="float-right text-xs font-semibold text-red-700 underline" disabled={busy} onClick={() => jalan(() => rpc('komentar_hapus', { p_token: token, p_komentar: m.id }))}>Yakin hapus?</button>
                  : <button type="button" className="float-right text-xs text-redup underline" onClick={() => { setYakin(m.id); setTimeout(() => setYakin((v) => (v === m.id ? '' : v)), 4000); }}>Hapus</button>
              )}
              <br />{m.isi}
            </p>
          ))}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!k.trim()) return; jalan(async () => { await rpc('cerita_komentar_tambah', { p_token: token, p_cerita: c.id, p_isi: k }); setK(''); }); }}>
            <input className="field py-1.5 text-sm" placeholder="Tulis komentar" maxLength={300} value={k} onChange={(e) => setK(e.target.value)} aria-label="Komentar" />
            <button className="btn px-3 py-1.5" disabled={busy}>Kirim</button>
          </form>
        </div>
      )}
    </article>
  );
}

export default function Cerita() {
  const { token, me, sesiHabis } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState('');
  const [prog, setProg] = useState('');
  const [isi, setIsi] = useState('');
  const [foto, setFoto] = useState('');
  const [busy, setBusy] = useState(false);

  const galat = useCallback((e) => { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }, [sesiHabis, toast]);
  const muat = useCallback(() => rpc('cerita_list', { p_token: token, p_program: filter || null }).then((d) => setList(d || [])).catch(galat), [token, filter, galat]);
  useEffect(() => { muat(); }, [muat]);

  const pilihFoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setFoto(await perkecilFoto(f)); } catch (x) { toast(x.message); }
  };
  const bagikan = async (e) => {
    e.preventDefault();
    if (!prog) return toast('Pilih program dulu ya.');
    if (!isi.trim()) return toast('Tulis ceritamu dulu.');
    setBusy(true);
    try {
      await rpc('cerita_tambah', { p_token: token, p_program: prog, p_isi: isi, p_foto: foto || null });
      setIsi(''); setFoto('');
      toast('Ceritamu sudah dibagikan 🎉');
      await muat();
    } catch (x) { galat(x); } finally { setBusy(false); }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form onSubmit={bagikan} className="kartu h-fit" noValidate>
        <h2 className="mb-1 text-3xl font-bold uppercase">Tulis Ceritamu</h2>
        <p className="mb-3 text-sm text-redup">Bagikan cerita atau foto singkat dari program yang kamu ikuti.</p>
        <label className="label" htmlFor="cp">Program</label>
        <select id="cp" className="field mb-3" value={prog} onChange={(e) => setProg(e.target.value)}>
          <option value="">Pilih program</option>
          <OpsiProgram />
        </select>
        <label className="label" htmlFor="ci">Ceritamu</label>
        <textarea id="ci" className="field min-h-[110px]" maxLength={600} value={isi} onChange={(e) => setIsi(e.target.value)} placeholder="Apa yang seru dari kegiatan ini?" />
        <p className="mb-3 text-right text-xs text-redup">{isi.length}/600</p>
        {foto ? (
          <div className="mb-3">
            <img src={foto} alt="Pratinjau foto" className="max-h-48 rounded-md border border-garis" />
            <button type="button" className="mt-1 text-sm underline" onClick={() => setFoto('')}>Hapus foto</button>
          </div>
        ) : (
          <label className="btn btn-garis mb-3 w-full cursor-pointer">📷 Tambah foto (opsional)<input type="file" accept="image/*" className="sr-only" onChange={pilihFoto} /></label>
        )}
        <button className="btn w-full" disabled={busy}>{busy ? 'Membagikan...' : 'Bagikan Cerita'}</button>
        <p className="mt-2 text-xs text-redup">Nama dan departemenmu tampil di ceritamu, beserta tanggal dibagikan.</p>
      </form>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-3xl font-bold uppercase">Galeri Cerita</h2>
          <select className="field w-auto py-1 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter program">
            <option value="">Semua program</option>
            <OpsiProgram />
          </select>
        </div>
        <div className="space-y-3">
          {list === null && <p className="text-redup">Memuat...</p>}
          {list?.map((c) => <Kartu key={c.id} c={c} token={token} me={me} onUbah={muat} onError={galat} />)}
          {list?.length === 0 && <p className="kartu text-redup">Belum ada cerita. Jadilah yang pertama!</p>}
        </div>
      </div>
    </section>
  );
}
