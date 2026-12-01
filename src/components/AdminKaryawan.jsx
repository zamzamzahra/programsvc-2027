import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from './Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { buatCSV, unduhCSV } from '../lib/csv.js';
import { parseKaryawan } from '../lib/csvParse.js';
import { DEPARTEMEN } from '../lib/programs.js';
import { tglPendek } from '../lib/util.js';

const UKURAN = 300;

export default function AdminKaryawan() {
  const { token, me, sesiHabis } = useAuth();
  const toast = useToast();
  const [hasil, setHasil] = useState(null);       // hasil baca file
  const [namaFile, setNamaFile] = useState('');
  const [perbarui, setPerbarui] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ringkas, setRingkas] = useState(null);   // hasil impor dari server
  const [list, setList] = useState(null);
  const [cari, setCari] = useState('');
  const [yakin, setYakin] = useState('');

  const galat = useCallback((e) => { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }, [sesiHabis, toast]);
  const muat = useCallback(() => rpc('admin_karyawan_list', { p_token: token }).then((d) => setList(d || [])).catch(galat), [token, galat]);
  useEffect(() => { muat(); }, [muat]);

  const pilihFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast('File terlalu besar (maks 2 MB).');
    const r = new FileReader();
    r.onload = () => { setHasil(parseKaryawan(String(r.result))); setNamaFile(f.name); setRingkas(null); };
    r.onerror = () => toast('File tidak bisa dibaca.');
    r.readAsText(f, 'utf-8');
  };

  const unduhTemplate = () => unduhCSV(buatCSV([{
    judul: 'template',
    kolom: [{ key: 'nama', label: 'nama' }, { key: 'departemen', label: 'departemen' }, { key: 'tanggal_lahir', label: 'tanggal_lahir' }, { key: 'is_admin', label: 'is_admin' }],
    baris: [
      { nama: 'Budi Santoso', departemen: 'PSD1', tanggal_lahir: '1992-03-15', is_admin: 'false' },
      { nama: 'Siti Rahmawati', departemen: 'CSSD', tanggal_lahir: '1995-07-22', is_admin: 'false' },
    ],
  }]), 'template-karyawan.csv');

  const valid = useMemo(() => (hasil?.baris || []).filter((b) => !b.error), [hasil]);
  const salah = useMemo(() => (hasil?.baris || []).filter((b) => b.error), [hasil]);

  const impor = async () => {
    setBusy(true);
    const tot = { ditambah: 0, diperbarui: 0, dilewati: 0, gagal: [] };
    try {
      for (let i = 0; i < valid.length; i += UKURAN) {
        const potong = valid.slice(i, i + UKURAN);
        const r = await rpc('admin_karyawan_impor', {
          p_token: token, p_perbarui: perbarui,
          p_baris: potong.map((b) => ({ nama: b.nama, departemen: b.departemen, tanggal_lahir: b.tanggal_lahir, is_admin: b.is_admin })),
        });
        tot.ditambah += r.ditambah; tot.diperbarui += r.diperbarui; tot.dilewati += r.dilewati;
        r.gagal.forEach((g) => tot.gagal.push({ no: potong[g.baris - 1]?.no, alasan: g.alasan }));
      }
      setRingkas(tot); setHasil(null); setNamaFile('');
      await muat();
    } catch (x) { galat(x); } finally { setBusy(false); }
  };

  const hapus = async (id) => {
    try { await rpc('admin_karyawan_hapus', { p_token: token, p_id: id }); setYakin(''); await muat(); toast('Karyawan dihapus'); } catch (x) { galat(x); }
  };
  const hapusContoh = async () => {
    try {
      const r = await rpc('admin_hapus_contoh', { p_token: token });
      setYakin(''); await muat();
      toast(`Data contoh dihapus (${r.karyawan} karyawan, ${r.jadwal} jadwal)`);
    } catch (x) { galat(x); }
  };

  const adaContoh = (list || []).some((k) => k.contoh && k.id !== me.id);
  const tampil = (list || []).filter((k) => (k.nama + ' ' + k.departemen).toLowerCase().includes(cari.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="kartu">
        <h3 className="text-2xl font-bold uppercase">Unggah data karyawan (CSV)</h3>
        <p className="mb-3 text-sm text-redup">Karyawan yang diunggah langsung bisa masuk dengan nama dan tanggal lahirnya. Kolom: <b>nama, departemen, tanggal_lahir, is_admin</b>. Tanggal boleh YYYY-MM-DD atau DD/MM/YYYY. Pemisah koma atau titik koma (Excel Indonesia) sama-sama didukung.</p>
        <div className="flex flex-wrap gap-2">
          <label className="btn cursor-pointer">Pilih file CSV<input type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={pilihFile} /></label>
          <button type="button" className="btn btn-garis" onClick={unduhTemplate}>Unduh template CSV</button>
        </div>
        <p className="mt-2 text-xs text-redup">Departemen yang dikenal: {DEPARTEMEN.join(', ')}. Dua orang dengan nama sama hanya bisa dibedakan bila tanggal lahirnya berbeda.</p>

        {hasil?.error && <p role="alert" className="mt-3 rounded-md border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800">{hasil.error}</p>}

        {hasil && !hasil.error && (
          <div className="mt-4">
            <p className="font-semibold">{namaFile}: {hasil.baris.length} baris, <span className="text-green-800">{valid.length} siap diimpor</span>{salah.length ? <span className="text-red-700">, {salah.length} bermasalah</span> : ''}</p>
            <div className="mt-2 max-h-72 overflow-auto rounded-md border border-garis">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead className="sticky top-0 bg-kartu"><tr><th className="p-2 text-left">Baris</th><th className="p-2 text-left">Nama</th><th className="p-2 text-left">Dept</th><th className="p-2 text-left">Tgl lahir</th><th className="p-2 text-left">Admin</th><th className="p-2 text-left">Status</th></tr></thead>
                <tbody>
                  {[...salah, ...valid].slice(0, 200).map((b) => (
                    <tr key={b.no} className={`border-t border-garis ${b.error ? 'bg-red-50' : ''}`}>
                      <td className="p-2 tabular-nums">{b.no}</td><td className="p-2">{b.nama}</td><td className="p-2">{b.departemen}</td>
                      <td className="p-2">{b.tanggal_lahir}</td><td className="p-2">{b.is_admin ? 'Ya' : ''}</td>
                      <td className={`p-2 ${b.error ? 'font-semibold text-red-700' : 'text-green-800'}`}>{b.error || 'OK'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasil.baris.length > 200 && <p className="mt-1 text-xs text-redup">Pratinjau menampilkan 200 baris pertama (yang bermasalah ditampilkan lebih dulu).</p>}
            <fieldset className="mt-3 space-y-1 text-sm">
              <legend className="label">Jika karyawan sudah ada (nama dan tanggal lahir sama)</legend>
              <label className="flex items-center gap-2"><input type="radio" className="accent-black" checked={!perbarui} onChange={() => setPerbarui(false)} /> Lewati (data lama tidak diubah)</label>
              <label className="flex items-center gap-2"><input type="radio" className="accent-black" checked={perbarui} onChange={() => setPerbarui(true)} /> Perbarui departemen dan peran admin</label>
            </fieldset>
            <button type="button" className="btn mt-3" disabled={busy || !valid.length} onClick={impor}>{busy ? 'Mengimpor...' : `Impor ${valid.length} karyawan`}</button>
          </div>
        )}

        {ringkas && (
          <div className="mt-4 rounded-md border-2 border-sekunder bg-utama/30 p-3 text-sm" role="status">
            <p className="font-semibold">Impor selesai: {ringkas.ditambah} ditambahkan, {ringkas.diperbarui} diperbarui, {ringkas.dilewati} dilewati{ringkas.gagal.length ? `, ${ringkas.gagal.length} gagal` : ''}.</p>
            {ringkas.gagal.length > 0 && <ul className="mt-1 list-disc pl-5">{ringkas.gagal.slice(0, 20).map((g, i) => <li key={i}>Baris {g.no}: {g.alasan}</li>)}</ul>}
          </div>
        )}
      </div>

      <div className="kartu">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl font-bold uppercase">Daftar karyawan {list ? `(${list.length})` : ''}</h3>
          <input className="field max-w-xs py-1.5 text-sm" placeholder="Cari nama atau departemen" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari karyawan" />
        </div>
        {adaContoh && (
          <div className="mb-3 rounded-md border-2 border-garis p-3 text-sm">
            Masih ada data contoh (karyawan dummy, pensiunan, ide, dan jadwal contoh).{' '}
            {yakin === 'contoh'
              ? <button type="button" className="font-semibold text-red-700 underline" onClick={hapusContoh}>Yakin? Hapus semua data contoh</button>
              : <button type="button" className="underline" onClick={() => setYakin('contoh')}>Hapus semua data contoh</button>}
            <span className="block text-xs text-redup">Akunmu sendiri tidak ikut terhapus. Cerita, ucapan, dan check-in milik akun contoh ikut terhapus.</span>
          </div>
        )}
        <div className="max-h-96 overflow-auto rounded-md border border-garis">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead className="sticky top-0 bg-kartu"><tr><th className="p-2 text-left">Nama</th><th className="p-2 text-left">Departemen</th><th className="p-2 text-left">Tanggal lahir</th><th className="p-2 text-left">Peran</th><th className="p-2" /></tr></thead>
            <tbody>
              {list === null && <tr><td colSpan="5" className="p-3 text-redup">Memuat...</td></tr>}
              {tampil.slice(0, 100).map((k) => (
                <tr key={k.id} className="border-t border-garis">
                  <td className="p-2 font-semibold">{k.nama}{k.contoh ? <span className="ml-1 rounded bg-black/10 px-1 text-xs font-normal">contoh</span> : ''}</td>
                  <td className="p-2">{k.departemen}</td><td className="p-2">{tglPendek(k.tanggal_lahir)}</td>
                  <td className="p-2">{k.is_admin ? 'Admin' : 'Karyawan'}</td>
                  <td className="p-2 text-right">
                    {k.id === me.id ? <span className="text-xs text-redup">akunmu</span>
                      : yakin === k.id ? <button type="button" className="font-semibold text-red-700 underline" onClick={() => hapus(k.id)}>Yakin hapus?</button>
                        : <button type="button" className="underline" onClick={() => { setYakin(k.id); setTimeout(() => setYakin((v) => (v === k.id ? '' : v)), 4000); }}>Hapus</button>}
                  </td>
                </tr>
              ))}
              {list && !tampil.length && <tr><td colSpan="5" className="p-3 text-redup">Tidak ada karyawan yang cocok.</td></tr>}
            </tbody>
          </table>
        </div>
        {tampil.length > 100 && <p className="mt-1 text-xs text-redup">Menampilkan 100 dari {tampil.length}. Gunakan pencarian untuk mempersempit.</p>}
        <p className="mt-2 text-xs text-redup">Tanggal lahir adalah data pribadi. Batasi siapa yang memegang akses admin.</p>
      </div>
    </div>
  );
}
