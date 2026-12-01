import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { DEPARTEMEN, PROGRAM_HARIAN } from '../lib/programs.js';
import { buatCSV, unduhCSV } from '../lib/csv.js';
import { ddmm, tambahHari, tglPendek, tglSaja } from '../lib/util.js';
import { PROGRAMS } from '../lib/programs.js';
import AdminJadwal from '../components/AdminJadwal.jsx';
import AdminKaryawan from '../components/AdminKaryawan.jsx';
import AdminLaporan from '../components/AdminLaporan.jsx';

const DATASET = [
  {
    id: 'rekap_mingguan', judul: 'Rekap mingguan departemen (program harian)',
    kolom: [
      ['minggu_mulai', 'Minggu mulai (Senin)'], ['minggu_selesai', 'Minggu selesai (Minggu)'], ['departemen', 'Departemen'],
      ['status', 'Status'], ['jumlah_program', 'Jumlah program harian dijalankan'], ['program_dijalankan', 'Program yang dijalankan'],
      ['total_checkin', 'Total check-in'], ['karyawan_aktif', 'Karyawan aktif'],
    ],
  },
  {
    id: 'rincian_program', judul: 'Rincian check-in per program harian',
    kolom: [['minggu_mulai', 'Minggu mulai'], ['departemen', 'Departemen'], ['program', 'Program'], ['total_checkin', 'Total check-in'], ['karyawan_aktif', 'Karyawan aktif']],
  },
  {
    id: 'peserta_program', judul: 'Peserta terdaftar per program',
    kolom: [['program', 'Program'], ['kategori', 'Kategori'], ['jumlah_peserta', 'Jumlah peserta']],
  },
  {
    id: 'peserta_departemen', judul: 'Peserta per departemen',
    kolom: [['departemen', 'Departemen'], ['jumlah_karyawan', 'Jumlah karyawan'], ['jumlah_pendaftaran', 'Jumlah pendaftaran program']],
  },
  {
    id: 'peserta_nama', judul: 'Daftar nama peserta per event',
    kolom: [['program', 'Program'], ['kategori', 'Kategori'], ['tanggal', 'Tanggal event'], ['nama', 'Nama karyawan'], ['departemen', 'Departemen']],
  },
  {
    id: 'ide', judul: 'Ide & Feedback masuk',
    kolom: [['kode', 'Kode'], ['tanggal', 'Tanggal'], ['program', 'Program'], ['pengirim', 'Pengirim'], ['departemen', 'Departemen pengirim'], ['status', 'Status'], ['isi', 'Isi']],
  },
  {
    id: 'kpi', judul: 'Ringkasan (KPI)',
    kolom: [['indikator', 'Indikator'], ['nilai', 'Nilai']],
  },
];

export default function Admin() {
  const { token, sesiHabis } = useAuth();
  const [n, setN] = useState(8);
  const [d, setD] = useState(null);
  const [peserta, setPeserta] = useState([]);
  const [ide, setIde] = useState([]);
  const [sub, setSub] = useState('partisipasi');
  const [progPilih, setProgPilih] = useState('seger');
  const [cariNama, setCariNama] = useState('');
  const [statusF, setStatusF] = useState('');
  const [err, setErr] = useState('');
  const [metrik, setMetrik] = useState('program');
  const [mingguDetail, setMingguDetail] = useState('');
  const [pilih, setPilih] = useState(() => Object.fromEntries(DATASET.map((s) => [s.id, { on: s.id === 'rekap_mingguan', kolom: new Set(s.kolom.map((k) => k[0])) }])));

  const muat = useCallback(async () => {
    setErr('');
    try {
      const [r, ps, id] = await Promise.all([
        rpc('admin_data', { p_token: token, p_minggu: n }),
        rpc('admin_peserta', { p_token: token }),
        rpc('admin_ide_list', { p_token: token }),
      ]);
      setPeserta(ps || []);
      setIde(id || []);
      setD(r);
      setMingguDetail((m) => (r.minggu.includes(m) ? m : r.minggu[r.minggu.length - 1]));
    } catch (e) { if (isSesiHabis(e)) sesiHabis(); else setErr(e.message); }
  }, [token, n, sesiHabis]);
  useEffect(() => { muat(); }, [muat]);

  /* ---- Turunan data ---- */
  const T = useMemo(() => {
    if (!d) return null;
    const rm = new Map(d.rekap_mingguan.map((r) => [r.minggu + '|' + r.departemen, r]));
    const rp = new Map(d.rincian_program.map((r) => [r.minggu + '|' + r.departemen + '|' + r.program_id, r]));
    const progNama = (w, dep) => d.rincian_program.filter((r) => r.minggu === w && r.departemen === dep).map((r) => r.program).join('; ');
    const sel = (w, dep) => rm.get(w + '|' + dep) || { jumlah_program: 0, total_checkin: 0, karyawan_aktif: 0 };
    let maks = 1;
    d.rekap_mingguan.forEach((r) => { maks = Math.max(maks, metrik === 'program' ? r.jumlah_program : r.total_checkin); });
    return { rm, rp, sel, progNama, maks };
  }, [d, metrik]);

  const barisData = useMemo(() => {
    if (!d || !T) return {};
    const rekap = [];
    d.minggu.forEach((w) => DEPARTEMEN.forEach((dep) => {
      const r = T.sel(w, dep);
      rekap.push({
        minggu_mulai: w, minggu_selesai: tambahHari(w, 6), departemen: dep,
        status: r.jumlah_program > 0 ? 'Menjalankan' : 'Belum ada kegiatan',
        jumlah_program: r.jumlah_program, program_dijalankan: T.progNama(w, dep),
        total_checkin: r.total_checkin, karyawan_aktif: r.karyawan_aktif,
      });
    }));
    return {
      rekap_mingguan: rekap,
      rincian_program: d.rincian_program.map((r) => ({ minggu_mulai: r.minggu, departemen: r.departemen, program: r.program, total_checkin: r.total_checkin, karyawan_aktif: r.karyawan_aktif }))
        .sort((a, b) => a.minggu_mulai.localeCompare(b.minggu_mulai) || a.departemen.localeCompare(b.departemen)),
      peserta_program: d.peserta_program,
      peserta_nama: peserta.map((x) => ({ program: x.program, kategori: x.kategori, tanggal: String(x.tanggal).slice(0, 10), nama: x.nama, departemen: x.departemen })),
      ide: ide.map((x) => ({ kode: x.kode, tanggal: String(x.created_at).slice(0, 10), program: x.program || 'Tanpa program', pengirim: x.pengirim_nama || 'Anonim', departemen: x.pengirim_dept || '-', status: x.status, isi: x.isi })),
      peserta_departemen: DEPARTEMEN.map((dep) => d.peserta_departemen.find((x) => x.departemen === dep) || { departemen: dep, jumlah_karyawan: 0, jumlah_pendaftaran: 0 }),
      kpi: [
        { indikator: 'Total karyawan terdaftar', nilai: d.kpi.total_karyawan },
        { indikator: 'Total pendaftaran program', nilai: d.kpi.total_pendaftaran },
        { indikator: 'Check-in program harian minggu ini', nilai: d.kpi.checkin_minggu_ini },
        { indikator: 'Departemen aktif minggu ini', nilai: `${d.kpi.dept_aktif_minggu_ini} dari ${DEPARTEMEN.length}` },
        { indikator: 'Total ucapan ulang tahun', nilai: d.kpi.total_ucapan },
      ],
    };
  }, [d, T, peserta, ide]);

  const ubahStatus = async (kode, status) => {
    setIde((a) => a.map((x) => (x.kode === kode ? { ...x, status } : x)));
    try { await rpc('admin_ide_status', { p_token: token, p_kode: kode, p_status: status }); }
    catch (e) { if (isSesiHabis(e)) sesiHabis(); else { setErr(e.message); muat(); } }
  };

  /* ---- Ekspor CSV ---- */
  const aktif = DATASET.filter((s) => pilih[s.id].on && pilih[s.id].kolom.size > 0);
  const toggleSet = (id, on) => setPilih((p) => ({ ...p, [id]: { ...p[id], on } }));
  const toggleKolom = (id, key) => setPilih((p) => {
    const k = new Set(p[id].kolom);
    if (k.has(key)) k.delete(key); else k.add(key);
    return { ...p, [id]: { ...p[id], kolom: k } };
  });
  const semua = (on) => setPilih((p) => Object.fromEntries(DATASET.map((s) => [s.id, { ...p[s.id], on }])));
  const unduh = () => {
    const bagian = aktif.map((s) => ({
      judul: s.judul,
      kolom: s.kolom.filter((k) => pilih[s.id].kolom.has(k[0])).map((k) => ({ key: k[0], label: k[1] })),
      baris: barisData[s.id] || [],
    }));
    unduhCSV(buatCSV(bagian), `service-program-${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })}.csv`);
  };

  if (err) return <div className="kartu text-red-800" role="alert">{err} <button className="btn btn-garis ml-2" onClick={muat}>Coba lagi</button></div>;
  if (!d) return <p className="text-redup">Memuat dashboard...</p>;

  const warna = (v) => (v ? `color-mix(in srgb, var(--warna-utama) ${Math.round(25 + 75 * (v / T.maks))}%, white)` : 'transparent');
  const totalMinggu = (w) => DEPARTEMEN.reduce((a, dep) => a + (metrik === 'program' ? (T.sel(w, dep).jumlah_program > 0 ? 1 : 0) : T.sel(w, dep).total_checkin), 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-3xl font-bold uppercase">Dashboard Admin</h2>
        <button type="button" className="btn btn-garis" onClick={muat}>Muat ulang data</button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ['Karyawan terdaftar', d.kpi.total_karyawan],
          ['Pendaftaran program', d.kpi.total_pendaftaran],
          ['Check-in minggu ini', d.kpi.checkin_minggu_ini],
          ['Departemen aktif minggu ini', `${d.kpi.dept_aktif_minggu_ini}/${DEPARTEMEN.length}`],
          ['Ucapan ulang tahun', d.kpi.total_ucapan],
        ].map(([l, v]) => <div key={l} className="kartu"><p className="judul text-4xl font-bold">{v}</p><p className="text-xs text-redup">{l}</p></div>)}
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Bagian dashboard">
        {[['partisipasi', 'Partisipasi Daily'], ['peserta', 'Nama Peserta'], ['ide', `Ide & Feedback (${ide.length})`], ['jadwal', 'Jadwal Event'], ['karyawan', 'Data Karyawan'], ['laporan', 'Laporan Kustom'], ['unduh', 'Unduh CSV']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={sub === k} className="chip" aria-pressed={sub === k} onClick={() => setSub(k)}>{l}</button>
        ))}
      </div>

      {sub === 'partisipasi' && (<>
      {/* Rekap mingguan */}
      <div className="kartu">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-2xl font-bold uppercase">Departemen yang menjalankan program harian</h3>
            <p className="text-sm text-redup">Rekap per minggu (Senin sampai Minggu). Program harian: {PROGRAM_HARIAN.map((p) => p.nama).join(', ')}.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex gap-1" role="group" aria-label="Metrik">
              <button className="chip" aria-pressed={metrik === 'program'} onClick={() => setMetrik('program')}>Jumlah program</button>
              <button className="chip" aria-pressed={metrik === 'checkin'} onClick={() => setMetrik('checkin')}>Total check-in</button>
            </div>
            <select className="field w-auto py-1 text-sm" value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="Rentang minggu">
              {[4, 8, 12, 26].map((x) => <option key={x} value={x}>{x} minggu terakhir</option>)}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 bg-kartu p-2 text-left">Departemen</th>
                {d.minggu.map((w) => (
                  <th key={w} className="p-2 text-center font-semibold">
                    <button type="button" className={`rounded px-1 ${mingguDetail === w ? 'bg-sekunder text-utama' : 'underline decoration-dotted'}`} onClick={() => setMingguDetail(w)} title="Lihat rincian per program">
                      {ddmm(w)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DEPARTEMEN.map((dep) => (
                <tr key={dep} className="border-t border-garis">
                  <th scope="row" className="sticky left-0 bg-kartu p-2 text-left font-semibold">{dep}</th>
                  {d.minggu.map((w) => {
                    const r = T.sel(w, dep);
                    const v = metrik === 'program' ? r.jumlah_program : r.total_checkin;
                    return (
                      <td key={w} className="p-2 text-center tabular-nums" style={{ background: warna(v) }}
                        title={`${dep}, minggu ${ddmm(w)}: ${r.jumlah_program} program, ${r.total_checkin} check-in, ${r.karyawan_aktif} karyawan`}>
                        {metrik === 'program' ? (v ? `${v}/${PROGRAM_HARIAN.length}` : '·') : (v || '·')}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="border-t-2 border-sekunder font-semibold">
                <th scope="row" className="sticky left-0 bg-kartu p-2 text-left">{metrik === 'program' ? 'Departemen aktif' : 'Total check-in'}</th>
                {d.minggu.map((w) => <td key={w} className="p-2 text-center tabular-nums">{totalMinggu(w)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-redup">Sel menunjukkan {metrik === 'program' ? 'berapa dari 5 program harian yang punya check-in' : 'jumlah check-in'} di departemen itu pada minggu tersebut. Klik tanggal minggu untuk melihat rincian per program.</p>
      </div>

      {/* Rincian per program minggu terpilih */}
      <div className="kartu">
        <h3 className="mb-2 text-2xl font-bold uppercase">Rincian per program, minggu {ddmm(mingguDetail)}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead><tr><th className="p-2 text-left">Departemen</th>{PROGRAM_HARIAN.map((p) => <th key={p.id} className="p-2 text-center">{p.nama}</th>)}</tr></thead>
            <tbody>
              {DEPARTEMEN.map((dep) => (
                <tr key={dep} className="border-t border-garis">
                  <th scope="row" className="p-2 text-left font-semibold">{dep}</th>
                  {PROGRAM_HARIAN.map((p) => {
                    const r = T.rp.get(mingguDetail + '|' + dep + '|' + p.id);
                    return <td key={p.id} className="p-2 text-center tabular-nums" style={{ background: r ? 'color-mix(in srgb, var(--warna-utama) 45%, white)' : 'transparent' }}>{r ? r.total_checkin : '·'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="kartu">
        <h3 className="mb-1 text-2xl font-bold uppercase">Partisipasi minggu ini</h3>
        <p className="mb-2 text-sm text-redup">Karyawan aktif = yang check-in minimal satu program harian pada minggu {ddmm(d.minggu[d.minggu.length - 1])}.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <thead><tr><th className="p-2 text-left">Departemen</th><th className="p-2 text-right">Karyawan</th><th className="p-2 text-right">Aktif</th><th className="p-2 text-left">Partisipasi</th></tr></thead>
            <tbody>
              {DEPARTEMEN.map((dep) => {
                const tot = (d.peserta_departemen.find((x) => x.departemen === dep) || {}).jumlah_karyawan || 0;
                const akt = T.sel(d.minggu[d.minggu.length - 1], dep).karyawan_aktif;
                const pct = tot ? Math.round((akt / tot) * 100) : 0;
                return (
                  <tr key={dep} className="border-t border-garis">
                    <th scope="row" className="p-2 text-left font-semibold">{dep}</th>
                    <td className="p-2 text-right tabular-nums">{tot}</td>
                    <td className="p-2 text-right tabular-nums">{akt}</td>
                    <td className="p-2"><span className="inline-block h-3 rounded bg-utama" style={{ width: `${Math.max(pct, 2)}%`, maxWidth: '70%' }} /> <span className="tabular-nums">{pct}%</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </>)}

      {sub === 'jadwal' && <AdminJadwal />}
      {sub === 'karyawan' && <AdminKaryawan />}
      {sub === 'laporan' && <AdminLaporan />}

      {sub === 'peserta' && (() => {
        const prog = PROGRAMS.find((x) => x.id === progPilih);
        const baris = peserta.filter((x) => x.program_id === progPilih && (x.nama + ' ' + x.departemen).toLowerCase().includes(cariNama.trim().toLowerCase()));
        const total = peserta.filter((x) => x.program_id === progPilih).length;
        return (
          <div className="kartu">
            <h3 className="mb-2 text-2xl font-bold uppercase">Nama karyawan yang mengikuti event</h3>
            <div className="mb-3 flex flex-wrap gap-2">
              <select className="field w-auto" value={progPilih} onChange={(e) => setProgPilih(e.target.value)} aria-label="Pilih program">
                {PROGRAMS.map((x) => <option key={x.id} value={x.id}>{x.nama} ({d.peserta_program.find((y) => y.program_id === x.id)?.jumlah_peserta ?? 0})</option>)}
              </select>
              <input className="field max-w-xs" placeholder="Cari nama atau departemen" value={cariNama} onChange={(e) => setCariNama(e.target.value)} aria-label="Cari" />
            </div>
            <p className="mb-2 text-sm text-redup">{prog?.nama}: {total} peserta terdaftar{baris.length !== total ? `, ${baris.length} cocok dengan pencarian` : ''}.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[320px] border-collapse text-sm">
                <thead><tr><th className="p-2 text-left">#</th><th className="p-2 text-left">Tanggal event</th><th className="p-2 text-left">Nama</th><th className="p-2 text-left">Departemen</th></tr></thead>
                <tbody>
                  {baris.map((x, i) => <tr key={x.nama + i} className="border-t border-garis"><td className="p-2 tabular-nums">{i + 1}</td><td className="p-2 whitespace-nowrap">{tglPendek(String(x.tanggal).slice(0, 10))}</td><td className="p-2 font-semibold">{x.nama}</td><td className="p-2">{x.departemen}</td></tr>)}
                  {!baris.length && <tr><td colSpan="4" className="p-3 text-redup">Belum ada peserta.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {sub === 'ide' && (
        <div className="kartu">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-2xl font-bold uppercase">Ide &amp; Feedback masuk</h3>
            <select className="field w-auto py-1 text-sm" value={statusF} onChange={(e) => setStatusF(e.target.value)} aria-label="Filter status">
              <option value="">Semua status</option>
              {['Baru', 'Dibaca', 'Ditindaklanjuti', 'Selesai'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <ul className="space-y-2">
            {ide.filter((x) => !statusF || x.status === statusF).map((x) => (
              <li key={x.kode} className="rounded-md border-2 border-garis p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span><b className="tracking-wider">{x.kode}</b> <span className="text-xs text-redup">· {tglSaja(x.created_at)} · {x.program || 'Tanpa program'} · {x.pengirim_nama ? `${x.pengirim_nama}${x.pengirim_dept ? `, ${x.pengirim_dept}` : ''}` : 'Anonim'}</span></span>
                  <select className="field w-auto py-1 text-sm" value={x.status} onChange={(e) => ubahStatus(x.kode, e.target.value)} aria-label={`Status ${x.kode}`}>
                    {['Baru', 'Dibaca', 'Ditindaklanjuti', 'Selesai'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words">{x.isi}</p>
              </li>
            ))}
            {!ide.length && <li className="text-redup">Belum ada ide masuk.</li>}
          </ul>
        </div>
      )}

      {sub === 'unduh' && (
      <div className="kartu">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-2xl font-bold uppercase">Unduh laporan (CSV)</h3>
            <p className="text-sm text-redup">Pilih data dan kolom yang ingin disertakan. Rentang waktu mengikuti pilihan {n} minggu terakhir di atas.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-garis" onClick={() => semua(true)}>Pilih semua</button>
            <button type="button" className="btn btn-garis" onClick={() => semua(false)}>Kosongkan</button>
          </div>
        </div>
        <div className="space-y-3">
          {DATASET.map((s) => (
            <fieldset key={s.id} className={`rounded-md border-2 p-3 ${pilih[s.id].on ? 'border-sekunder' : 'border-garis'}`}>
              <legend className="px-1">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" className="h-4 w-4 accent-black" checked={pilih[s.id].on} onChange={(e) => toggleSet(s.id, e.target.checked)} />
                  {s.judul} <span className="text-xs font-normal text-redup">({(barisData[s.id] || []).length} baris)</span>
                </label>
              </legend>
              {pilih[s.id].on && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {s.kolom.map(([key, label]) => (
                    <label key={key} className="flex items-center gap-1.5">
                      <input type="checkbox" className="h-4 w-4 accent-black" checked={pilih[s.id].kolom.has(key)} onChange={() => toggleKolom(s.id, key)} />
                      {label}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          ))}
        </div>
        <button type="button" className="btn mt-4" disabled={!aktif.length} onClick={unduh}>
          Unduh CSV ({aktif.length} data dipilih)
        </button>
      </div>
      )}
    </section>
  );
}
