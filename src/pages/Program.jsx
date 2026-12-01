import { useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { rpc } from '../lib/api.js';
import { KATEGORI, PROGRAMS } from '../lib/programs.js';
import { selisihHari, tglPendek } from '../lib/util.js';

export default function Program() {
  const { token } = useAuth();
  const [kat, setKat] = useState('Semua');
  const [q, setQ] = useState('');
  const [jadwal, setJadwal] = useState({});

  useEffect(() => {
    rpc('jadwal_list', { p_token: token }).then((d) => {
      const m = {};
      (d || []).filter((j) => selisihHari(j.tanggal) >= 0).forEach((j) => { (m[j.program_id] = m[j.program_id] || []).push(j.tanggal); });
      setJadwal(m);
    }).catch(() => {});
  }, [token]);

  const daftar = PROGRAMS.filter((p) =>
    (kat === 'Semua' || p.kat === kat) &&
    (p.nama + ' ' + p.ext + ' ' + p.desk).toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-3xl font-bold uppercase">Program Harmonisasi</h2>
          <p className="text-sm text-redup">{PROGRAMS.length} program. Untuk mengikuti event, buka <a href="#jadwal" className="font-semibold underline">Jadwal Event</a>.</p>
        </div>
        <input className="field max-w-xs" placeholder="Cari program" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari program" />
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter kategori">
        {['Semua', ...KATEGORI].map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={kat === k} onClick={() => setKat(k)}>{k}</button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {daftar.map((p) => (
          <article key={p.id} className="kartu flex flex-col">
            <span className="mb-2 w-fit rounded bg-sekunder px-2 py-0.5 text-xs font-semibold text-utama">{p.kat}</span>
            <h3 className="text-2xl font-bold leading-tight">{p.nama}</h3>
            {p.ext && <p className="text-sm font-medium text-aksen">{p.ext}</p>}
            <p className="mt-1 text-sm font-medium">🕐 {p.waktu}</p>
            <p className="mt-2 flex-1 text-sm text-redup">{p.desk}</p>
            {p.kat !== 'Daily' && (
              <p className="mt-2 text-sm">📅 {jadwal[p.id]?.length
                ? <>Jadwal berikutnya: <b>{tglPendek(jadwal[p.id][0])}</b>{jadwal[p.id].length > 1 ? <span className="text-redup"> (+{jadwal[p.id].length - 1} tanggal lagi)</span> : ''} · <a href="#jadwal" className="font-semibold underline">Ikuti</a></>
                : <span className="text-redup">Tanggal belum dijadwalkan</span>}</p>
            )}
          </article>
        ))}
        {!daftar.length && <p className="text-redup">Tidak ada program yang cocok.</p>}
      </div>
    </section>
  );
}
