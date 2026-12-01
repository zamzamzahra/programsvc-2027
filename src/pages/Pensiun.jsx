import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { DEPARTEMEN } from '../lib/programs.js';
import { inisial, tglSaja } from '../lib/util.js';

function Kenangan({ n, token, admin, onUbah, onError }) {
  const [isi, setIsi] = useState('');
  const [yakin, setYakin] = useState(false);
  const [busy, setBusy] = useState(false);
  const kirim = async (e) => {
    e.preventDefault();
    if (!isi.trim()) return;
    setBusy(true);
    try { await rpc('pesan_pensiun_tambah', { p_token: token, p_pensiunan: n.id, p_isi: isi }); setIsi(''); await onUbah(); }
    catch (x) { onError(x); } finally { setBusy(false); }
  };
  const sudah = new Date(n.tanggal_pensiun) <= new Date();
  return (
    <article className="kartu">
      <div className="flex flex-wrap items-center gap-4 border-b border-garis pb-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-utama bg-sekunder judul text-3xl font-bold text-utama">{inisial(n.nama)}</div>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-3xl font-bold leading-tight">{n.nama}</h3>
          <p className="text-sm font-medium">{[n.jabatan, n.departemen].filter(Boolean).join(' · ')}</p>
          <p className="text-sm text-redup">{n.masa_kerja ? `Masa kerja ${n.masa_kerja} · ` : ''}{sudah ? 'Pensiun' : 'Akan pensiun'} {tglSaja(n.tanggal_pensiun)}</p>
        </div>
      </div>
      {admin && (
        <p className={`mt-3 rounded-md p-2 text-xs ${n.tampil ? 'bg-utama/40' : 'bg-black/5 text-redup'}`}>
          {n.tampil ? 'Sedang tampil ke karyawan.' : 'Belum/tidak tampil ke karyawan.'} Jendela tampil: {tglSaja(n.tampil_mulai)} sampai {tglSaja(n.tampil_selesai)} (H-30 sampai H+30).{' '}
          {yakin
            ? <button type="button" className="font-semibold text-red-700 underline" onClick={async () => { try { await rpc('admin_pensiun_hapus', { p_token: token, p_id: n.id }); await onUbah(); } catch (x) { onError(x); } }}>Yakin hapus data ini?</button>
            : <button type="button" className="underline" onClick={() => { setYakin(true); setTimeout(() => setYakin(false), 4000); }}>Hapus</button>}
        </p>
      )}
      <p className="mt-3 text-base">{n.profil}</p>
      <h4 className="mb-2 mt-4 text-xl font-bold uppercase">Pesan &amp; Kesan Rekan Kerja ({n.pesan.length})</h4>
      <ul className="space-y-2">
        {n.pesan.map((m) => (
          <li key={m.id} className="rounded-md border-l-4 border-l-utama bg-black/5 px-3 py-2 text-sm">
            <p className="whitespace-pre-wrap break-words">“{m.isi}”</p>
            <p className="mt-1 text-xs text-redup">{m.nama} · {m.departemen} · {tglSaja(m.created_at)}</p>
          </li>
        ))}
        {!n.pesan.length && <li className="text-sm text-redup">Belum ada pesan. Tulis pesan pertama untuk beliau.</li>}
      </ul>
      <form onSubmit={kirim} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <textarea className="field min-h-[60px]" maxLength={500} value={isi} onChange={(e) => setIsi(e.target.value)} placeholder="Tulis pesan dan kesanmu" aria-label={`Pesan untuk ${n.nama}`} />
        <button className="btn sm:self-end" disabled={busy}>Kirim</button>
      </form>
    </article>
  );
}

function FormTambah({ token, onUbah, onError }) {
  const [f, setF] = useState({ nama: '', dept: '', jabatan: '', masa: '', tgl: '', profil: '' });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const kirim = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await rpc('admin_pensiun_tambah', { p_token: token, p_nama: f.nama, p_dept: f.dept, p_jabatan: f.jabatan, p_masa: f.masa, p_tgl: f.tgl || null, p_profil: f.profil });
      setF({ nama: '', dept: '', jabatan: '', masa: '', tgl: '', profil: '' });
      toast('Profil pensiunan ditambahkan');
      await onUbah();
    } catch (x) { onError(x); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={kirim} className="kartu mb-4 grid gap-3 sm:grid-cols-2" noValidate>
      <h3 className="text-2xl font-bold uppercase sm:col-span-2">Tambah profil pensiunan (Admin)</h3>
      <div><label className="label" htmlFor="pn">Nama</label><input id="pn" className="field" value={f.nama} onChange={set('nama')} maxLength={100} /></div>
      <div><label className="label" htmlFor="pd">Departemen</label>
        <select id="pd" className="field" value={f.dept} onChange={set('dept')}><option value="">Pilih</option>{DEPARTEMEN.map((d) => <option key={d}>{d}</option>)}</select></div>
      <div><label className="label" htmlFor="pj">Jabatan</label><input id="pj" className="field" value={f.jabatan} onChange={set('jabatan')} maxLength={100} /></div>
      <div><label className="label" htmlFor="pm">Masa kerja</label><input id="pm" className="field" placeholder="mis. 30 tahun" value={f.masa} onChange={set('masa')} maxLength={40} /></div>
      <div><label className="label" htmlFor="pt">Tanggal pensiun</label><input id="pt" type="date" className="field" value={f.tgl} onChange={set('tgl')} /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="pp">Profil singkat</label><textarea id="pp" className="field min-h-[80px]" value={f.profil} onChange={set('profil')} maxLength={1000} /></div>
      <button className="btn sm:col-span-2" disabled={busy}>Simpan</button>
    </form>
  );
}

export default function Pensiun() {
  const { token, me, sesiHabis } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const galat = useCallback((e) => { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }, [sesiHabis, toast]);
  const muat = useCallback(() => rpc('pensiun_list', { p_token: token }).then((d) => setList(d || [])).catch(galat), [token, galat]);
  useEffect(() => { muat(); }, [muat]);

  return (
    <section className="mx-auto max-w-3xl">
      <h2 className="text-3xl font-bold uppercase">Perpisahan Karyawan Pensiun</h2>
      <p className="mb-4 text-sm text-redup">Kenang-kenangan untuk rekan yang memasuki masa pensiun: profil singkat, serta pesan dan kesan dari rekan kerja. Ditampilkan mulai 30 hari sebelum sampai 30 hari sesudah tanggal pensiun.</p>
      {me.is_admin && <FormTambah token={token} onUbah={muat} onError={galat} />}
      <div className="space-y-4">
        {list === null && <p className="text-redup">Memuat...</p>}
        {list?.map((n) => <Kenangan key={n.id} n={n} token={token} admin={me.is_admin} onUbah={muat} onError={galat} />)}
        {list?.length === 0 && <p className="kartu text-redup">Belum ada karyawan yang memasuki masa pensiun dalam periode ini. Halaman kenang-kenangan dibuka mulai 30 hari sebelum sampai 30 hari sesudah tanggal pensiun.</p>}
      </div>
    </section>
  );
}
