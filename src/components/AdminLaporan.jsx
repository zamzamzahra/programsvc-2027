import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from './Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { buatCSV, unduhCSV } from '../lib/csv.js';
import { ambilData, cfgAwal, hitungRentang, labelKolom, olah, RENTANG, SUMBER } from '../lib/laporan.js';
import { DEPARTEMEN, PROGRAMS } from '../lib/programs.js';
import { tglPendek } from '../lib/util.js';

const namaFile = (judul) => `${(judul || 'laporan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'laporan'}-${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })}.csv`;
const tampilSel = (k, v) => (v === null || v === undefined || v === '' ? '' : /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && k.includes('tanggal') ? v : String(v));

function Tabel({ hasil, mode, maks }) {
  const { kolom, baris } = hasil;
  const puncak = Math.max(1, ...baris.map((b) => b.jumlah || 0));
  const tampil = baris.slice(0, maks);
  return (
    <div>
      <div className="max-h-80 overflow-auto rounded-md border border-garis">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead className="sticky top-0 bg-kartu"><tr>{kolom.map((k) => <th key={k.key} className="whitespace-nowrap p-2 text-left">{k.label}</th>)}</tr></thead>
          <tbody>
            {tampil.map((b, i) => (
              <tr key={i} className="border-t border-garis">
                {kolom.map((k) => (
                  <td key={k.key} className={`p-2 ${k.key === 'isi' ? 'max-w-xs truncate' : ''}`}>
                    {mode === 'ringkasan' && k.key === 'jumlah'
                      ? <span className="flex items-center gap-2"><span className="inline-block h-3 rounded bg-utama" style={{ width: `${Math.max(4, (b.jumlah / puncak) * 80)}px` }} /><b className="tabular-nums">{b.jumlah}</b></span>
                      : tampilSel(k.key, b[k.key])}
                  </td>
                ))}
              </tr>
            ))}
            {!tampil.length && <tr><td colSpan={kolom.length} className="p-3 text-redup">Tidak ada data pada filter ini.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-redup">{baris.length} baris{baris.length > maks ? `, ditampilkan ${maks} pertama (CSV memuat semuanya)` : ''}.</p>
    </div>
  );
}

function Widget({ w, token, onHapus, onData }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [yakin, setYakin] = useState(false);
  const cfg = w.konfigurasi;
  useEffect(() => {
    let batal = false;
    ambilData(token, cfg).then((d) => { if (!batal) { const h = olah(cfg, d.baris); setData({ ...d, hasil: h }); onData(w.id, { judul: w.judul, ...h }); } })
      .catch((e) => { if (!batal) setErr(e.message); });
    return () => { batal = true; };
  }, [token, w.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = hitungRentang(cfg);
  return (
    <section className="kartu">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-xl font-bold">{w.judul}</h4>
          <p className="text-xs text-redup">{SUMBER[cfg.sumber].judul} · {cfg.mode === 'ringkasan' ? 'Ringkasan per ' + (cfg.kelompok || []).filter(Boolean).map((k) => labelKolom(cfg.sumber, k)).join(' dan ') : 'Rincian'}
            {r.dari || r.sampai ? ` · ${r.dari ? tglPendek(r.dari) : '...'} sampai ${r.sampai ? tglPendek(r.sampai) : 'sekarang'}` : ' · semua waktu'}
            {cfg.dept ? ` · ${cfg.dept}` : ''}{cfg.program ? ` · ${PROGRAMS.find((p) => p.id === cfg.program)?.nama}` : ''}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-garis px-3 py-1" disabled={!data} onClick={() => unduhCSV(buatCSV([{ judul: w.judul, kolom: data.hasil.kolom, baris: data.hasil.baris }]), namaFile(w.judul))}>Unduh CSV</button>
          {yakin
            ? <button type="button" className="px-2 text-sm font-semibold text-red-700 underline" onClick={() => onHapus(w.id)}>Yakin hapus?</button>
            : <button type="button" className="px-2 text-sm underline" onClick={() => { setYakin(true); setTimeout(() => setYakin(false), 4000); }}>Hapus</button>}
        </div>
      </div>
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {!data && !err && <p className="text-sm text-redup">Memuat...</p>}
      {data && <Tabel hasil={data.hasil} mode={cfg.mode} maks={cfg.mode === 'ringkasan' ? 30 : 15} />}
      {data?.terpotong && <p className="mt-1 text-xs text-red-700">Data dipotong di 50.000 baris. Persempit rentang tanggal.</p>}
    </section>
  );
}

export default function AdminLaporan() {
  const { token, sesiHabis } = useAuth();
  const toast = useToast();
  const [cfg, setCfg] = useState(cfgAwal);
  const [pratinjau, setPratinjau] = useState(null);
  const [busy, setBusy] = useState(false);
  const [simpan, setSimpan] = useState([]);
  const [muatList, setMuatList] = useState(true);
  const [hasilWidget, setHasilWidget] = useState({});
  const s = SUMBER[cfg.sumber];

  const galat = useCallback((e) => { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }, [sesiHabis, toast]);
  const muat = useCallback(() => rpc('admin_laporan_list', { p_token: token }).then((d) => setSimpan(d || [])).catch(galat).finally(() => setMuatList(false)), [token, galat]);
  useEffect(() => { muat(); }, [muat]);

  const ubah = (patch) => { setCfg((c) => ({ ...c, ...patch })); setPratinjau(null); };
  const ganti = (sumber) => {
    const kol = SUMBER[sumber];
    ubah({ sumber, kolom: kol.kolom.map((k) => k[0]), kelompok: [kol.kelompok[0], ''], dept: '', program: '' });
  };
  const toggleKolom = (k) => ubah({ kolom: cfg.kolom.includes(k) ? cfg.kolom.filter((x) => x !== k) : [...cfg.kolom, k] });

  const valid = () => {
    if (cfg.mode === 'rincian' && !cfg.kolom.length) { toast('Pilih minimal satu kolom.'); return false; }
    if (cfg.mode === 'ringkasan' && !(cfg.kelompok || []).filter(Boolean).length) { toast('Pilih minimal satu pengelompokan.'); return false; }
    if (cfg.rentang === 'custom' && cfg.dari && cfg.sampai && cfg.dari > cfg.sampai) { toast('Tanggal awal tidak boleh setelah tanggal akhir.'); return false; }
    return true;
  };
  const tampilkan = async () => {
    if (!valid()) return;
    setBusy(true);
    try { const d = await ambilData(token, cfg); setPratinjau({ ...d, hasil: olah(cfg, d.baris), cfg }); } catch (x) { galat(x); } finally { setBusy(false); }
  };
  const simpanWidget = async () => {
    if (!valid()) return;
    if (!cfg.judul.trim()) return toast('Beri judul laporan dulu untuk menyimpannya ke dashboard.');
    try {
      const { judul, ...konfigurasi } = cfg;
      await rpc('admin_laporan_simpan', { p_token: token, p_judul: judul, p_konfigurasi: konfigurasi });
      toast('Laporan ditambahkan ke Dashboard Saya');
      await muat();
    } catch (x) { galat(x); }
  };
  const hapus = async (id) => {
    try { await rpc('admin_laporan_hapus', { p_token: token, p_id: id }); setHasilWidget((h) => { const n = { ...h }; delete n[id]; return n; }); await muat(); } catch (x) { galat(x); }
  };
  const unduhSemua = () => {
    const bagian = simpan.map((w) => hasilWidget[w.id]).filter(Boolean);
    if (!bagian.length) return toast('Dashboard belum selesai dimuat.');
    unduhCSV(buatCSV(bagian), namaFile('dashboard'));
  };
  const onData = useCallback((id, h) => setHasilWidget((x) => ({ ...x, [id]: h })), []);

  return (
    <div className="space-y-4">
      <div className="kartu">
        <h3 className="text-2xl font-bold uppercase">Buat laporan sendiri</h3>
        <p className="mb-3 text-sm text-redup">Pilih data, kolom, dan filter. Hasilnya bisa diunduh sebagai CSV, atau disimpan sebagai kotak di Dashboard Saya.</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="lj">Judul laporan <span className="font-normal text-redup">(wajib untuk disimpan ke dashboard)</span></label>
            <input id="lj" className="field" value={cfg.judul} maxLength={100} onChange={(e) => setCfg({ ...cfg, judul: e.target.value })} placeholder="mis. Peserta Service Day per departemen" />
          </div>
          <div>
            <label className="label" htmlFor="ls">Data yang dipakai</label>
            <select id="ls" className="field" value={cfg.sumber} onChange={(e) => ganti(e.target.value)}>
              {Object.entries(SUMBER).map(([k, v]) => <option key={k} value={k}>{v.judul}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="lr">Rentang tanggal</label>
            <select id="lr" className="field" value={cfg.rentang} onChange={(e) => ubah({ rentang: e.target.value })}>
              {RENTANG.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          {cfg.rentang === 'custom' && (
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <label className="text-sm font-semibold">Dari <input type="date" className="field ml-1 inline-block w-auto py-1" value={cfg.dari} onChange={(e) => ubah({ dari: e.target.value })} /></label>
              <label className="text-sm font-semibold">Sampai <input type="date" className="field ml-1 inline-block w-auto py-1" value={cfg.sampai} onChange={(e) => ubah({ sampai: e.target.value })} /></label>
            </div>
          )}
          {s.dept && (
            <div>
              <label className="label" htmlFor="ld">Departemen</label>
              <select id="ld" className="field" value={cfg.dept} onChange={(e) => ubah({ dept: e.target.value })}>
                <option value="">Semua departemen</option>
                {DEPARTEMEN.map((d) => <option key={d}>{d}</option>)}<option value="-">(Belum diisi)</option>
              </select>
            </div>
          )}
          {s.program && (
            <div>
              <label className="label" htmlFor="lp">Program Harmonisasi</label>
              <select id="lp" className="field" value={cfg.program} onChange={(e) => ubah({ program: e.target.value })}>
                <option value="">Semua program</option>
                {PROGRAMS.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
              </select>
            </div>
          )}
        </div>
        {s.catatan && <p className="mt-2 text-xs text-redup">{s.catatan}</p>}

        <fieldset className="mt-4">
          <legend className="label">Bentuk laporan</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" className="accent-black" checked={cfg.mode === 'ringkasan'} onChange={() => ubah({ mode: 'ringkasan' })} /> Ringkasan (hitung per kelompok)</label>
            <label className="flex items-center gap-2"><input type="radio" className="accent-black" checked={cfg.mode === 'rincian'} onChange={() => ubah({ mode: 'rincian' })} /> Rincian (daftar baris)</label>
          </div>
        </fieldset>

        {cfg.mode === 'ringkasan' ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i}>
                <label className="label" htmlFor={`lk${i}`}>{i === 0 ? 'Kelompokkan berdasarkan' : 'Lalu berdasarkan (opsional)'}</label>
                <select id={`lk${i}`} className="field" value={cfg.kelompok[i] || ''} onChange={(e) => { const k = [...cfg.kelompok]; k[i] = e.target.value; ubah({ kelompok: k }); }}>
                  {i === 1 && <option value="">Tidak ada</option>}
                  {s.kelompok.map((k) => <option key={k} value={k}>{labelKolom(cfg.sumber, k)}</option>)}
                </select>
              </div>
            ))}
          </div>
        ) : (
          <fieldset className="mt-3">
            <legend className="label">Kolom yang ditampilkan</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {s.kolom.map(([k, l]) => (
                <label key={k} className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-black" checked={cfg.kolom.includes(k)} onChange={() => toggleKolom(k)} /> {l}</label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={busy} onClick={tampilkan}>{busy ? 'Memuat...' : 'Tampilkan pratinjau'}</button>
          <button type="button" className="btn btn-garis" disabled={!pratinjau} onClick={() => unduhCSV(buatCSV([{ judul: cfg.judul || s.judul, kolom: pratinjau.hasil.kolom, baris: pratinjau.hasil.baris }]), namaFile(cfg.judul || s.judul))}>Unduh CSV</button>
          <button type="button" className="btn btn-garis" onClick={simpanWidget}>Simpan ke Dashboard Saya</button>
        </div>

        {pratinjau && (
          <div className="mt-4" aria-live="polite">
            <Tabel hasil={pratinjau.hasil} mode={pratinjau.cfg.mode} maks={50} />
            {pratinjau.terpotong && <p className="mt-1 text-xs text-red-700">Data dipotong di 50.000 baris. Persempit rentang tanggal atau filter.</p>}
          </div>
        )}
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl font-bold uppercase">Dashboard Saya ({simpan.length})</h3>
          <button type="button" className="btn btn-garis" disabled={!simpan.length} onClick={unduhSemua}>Unduh seluruh dashboard (CSV)</button>
        </div>
        <div className="space-y-3">
          {simpan.map((w) => <Widget key={w.id} w={w} token={token} onHapus={hapus} onData={onData} />)}
          {!simpan.length && <p className="kartu text-sm text-redup">{muatList ? 'Memuat...' : 'Belum ada kotak di dashboard. Buat laporan di atas, lalu tekan "Simpan ke Dashboard Saya".'}</p>}
        </div>
      </div>
    </div>
  );
}
