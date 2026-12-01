import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from './Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { PROGRAMS } from '../lib/programs.js';
import { labelHitung, tglHari } from '../lib/util.js';

const NON_DAILY = PROGRAMS.filter((p) => p.kat !== 'Daily');

function BarisTanggal({ j, onSimpan, onHapus }) {
  const [edit, setEdit] = useState(false);
  const [tgl, setTgl] = useState(String(j.tanggal).slice(0, 10));
  const [ket, setKet] = useState(j.keterangan || '');
  const [yakin, setYakin] = useState(false);
  if (edit) {
    return (
      <li className="flex flex-wrap items-center gap-2 rounded-md border-2 border-sekunder p-2">
        <input type="date" className="field w-auto py-1 text-sm" value={tgl} onChange={(e) => setTgl(e.target.value)} aria-label="Tanggal" />
        <input className="field min-w-[8rem] flex-1 py-1 text-sm" value={ket} maxLength={200} onChange={(e) => setKet(e.target.value)} placeholder="Keterangan (opsional)" aria-label="Keterangan" />
        <button type="button" className="btn px-3 py-1" onClick={async () => { if (await onSimpan(j.id, tgl, ket)) setEdit(false); }}>Simpan</button>
        <button type="button" className="btn btn-garis px-3 py-1" onClick={() => setEdit(false)}>Batal</button>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-md border border-garis px-3 py-2 text-sm">
      <span className="font-semibold">{tglHari(j.tanggal)}</span>
      <span className="rounded bg-black/5 px-2 py-0.5 text-xs">{labelHitung(j.tanggal)}</span>
      {j.keterangan && <span className="text-redup">{j.keterangan}</span>}
      <span className="ml-auto flex gap-2">
        <button type="button" className="underline" onClick={() => setEdit(true)}>Ubah</button>
        {yakin
          ? <button type="button" className="font-semibold text-red-700 underline" onClick={() => onHapus(j.id)}>Yakin hapus?</button>
          : <button type="button" className="underline" onClick={() => { setYakin(true); setTimeout(() => setYakin(false), 4000); }}>Hapus</button>}
      </span>
    </li>
  );
}

export default function AdminJadwal() {
  const { token, sesiHabis } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [prog, setProg] = useState('');
  const [tanggal, setTanggal] = useState(['']);
  const [ket, setKet] = useState('');
  const [busy, setBusy] = useState(false);
  const [lihat, setLihat] = useState('');

  const galat = useCallback((e) => { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }, [sesiHabis, toast]);
  const muat = useCallback(() => rpc('jadwal_list', { p_token: token }).then((d) => setList(d || [])).catch(galat), [token, galat]);
  useEffect(() => { muat(); }, [muat]);

  const tambah = async (e) => {
    e.preventDefault();
    const isi = [...new Set(tanggal.filter(Boolean))];
    if (!prog) return toast('Pilih program dulu.');
    if (!isi.length) return toast('Isi minimal satu tanggal.');
    setBusy(true);
    try {
      const r = await rpc('admin_jadwal_tambah', { p_token: token, p_program: prog, p_tanggal: isi, p_ket: ket || null });
      toast(`${r.ditambah} tanggal ditambahkan${r.dilewati ? `, ${r.dilewati} sudah ada` : ''}`);
      setTanggal(['']); setKet('');
      await muat();
    } catch (x) { galat(x); } finally { setBusy(false); }
  };
  const simpan = async (id, tgl, k) => {
    try { await rpc('admin_jadwal_ubah', { p_token: token, p_id: id, p_tanggal: tgl, p_ket: k || null }); await muat(); toast('Jadwal diperbarui'); return true; }
    catch (x) { galat(x); return false; }
  };
  const hapus = async (id) => {
    try { await rpc('admin_jadwal_hapus', { p_token: token, p_id: id }); await muat(); toast('Tanggal dihapus'); } catch (x) { galat(x); }
  };

  const perProgram = useMemo(() => {
    const m = new Map();
    (list || []).forEach((j) => { if (!m.has(j.program_id)) m.set(j.program_id, []); m.get(j.program_id).push(j); });
    return NON_DAILY.map((p) => ({ p, tanggal: m.get(p.id) || [] })).filter((x) => !lihat || x.p.id === lihat);
  }, [list, lihat]);

  return (
    <div className="space-y-4">
      <form onSubmit={tambah} className="kartu" noValidate>
        <h3 className="text-2xl font-bold uppercase">Tambah tanggal event</h3>
        <p className="mb-3 text-sm text-redup">Satu program bisa punya beberapa tanggal dalam setahun. Program Daily (SEGER sampai CERMAT) otomatis mengikuti agenda Senin sampai Jumat.</p>
        <label className="label" htmlFor="jp">Program</label>
        <select id="jp" className="field mb-3" value={prog} onChange={(e) => setProg(e.target.value)}>
          <option value="">Pilih program</option>
          {NON_DAILY.map((p) => <option key={p.id} value={p.id}>{p.nama}{p.ext ? ` (${p.ext})` : ''} · {p.kat}</option>)}
        </select>
        <p className="label">Tanggal</p>
        <div className="mb-2 flex flex-wrap gap-2">
          {tanggal.map((t, i) => (
            <span key={i} className="flex items-center gap-1">
              <input type="date" className="field w-auto py-1.5" value={t} aria-label={`Tanggal ${i + 1}`} onChange={(e) => setTanggal(tanggal.map((x, k) => (k === i ? e.target.value : x)))} />
              {tanggal.length > 1 && <button type="button" className="px-1 text-lg" aria-label="Hapus baris tanggal" onClick={() => setTanggal(tanggal.filter((_, k) => k !== i))}>×</button>}
            </span>
          ))}
          <button type="button" className="btn btn-garis px-3 py-1.5" onClick={() => setTanggal([...tanggal, ''])}>+ Tambah tanggal</button>
        </div>
        <label className="label" htmlFor="jk">Keterangan (opsional, berlaku untuk semua tanggal di atas)</label>
        <input id="jk" className="field mb-3" maxLength={200} value={ket} onChange={(e) => setKet(e.target.value)} placeholder="mis. Sambung Rasa triwulan II" />
        <button className="btn w-full sm:w-auto" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan tanggal'}</button>
      </form>

      <div className="kartu">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl font-bold uppercase">Jadwal per program</h3>
          <select className="field w-auto py-1 text-sm" value={lihat} onChange={(e) => setLihat(e.target.value)} aria-label="Filter program">
            <option value="">Semua program</option>
            {NON_DAILY.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
          </select>
        </div>
        {list === null && <p className="text-redup">Memuat...</p>}
        <div className="space-y-4">
          {perProgram.map(({ p, tanggal: tg }) => (
            <section key={p.id}>
              <h4 className="mb-1 text-lg font-bold">{p.nama} <span className="text-sm font-normal text-redup">· {p.kat} · {tg.length} tanggal</span></h4>
              {tg.length ? (
                <ul className="space-y-1.5">{tg.map((j) => <BarisTanggal key={j.id} j={j} onSimpan={simpan} onHapus={hapus} />)}</ul>
              ) : <p className="text-sm text-redup">Belum ada tanggal.</p>}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
