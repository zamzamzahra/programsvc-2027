import { useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { KATEGORI, PROGRAMS } from '../lib/programs.js';
import { selisihHari, tglPendek } from '../lib/util.js';

export default function Program() {
  const { token, me, refresh, sesiHabis } = useAuth();
  const toast = useToast();
  const [kat, setKat] = useState('Semua');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [jadwal, setJadwal] = useState({});

  useEffect(() => {
    rpc('jadwal_list', { p_token: token }).then((d) => {
      const m = {};
      (d || []).filter((j) => selisihHari(j.tanggal) >= 0).forEach((j) => { (m[j.program_id] = m[j.program_id] || []).push(j.tanggal); });
      setJadwal(m);
    }).catch(() => {});
  }, [token]);

  const ikut = new Set(me.program_ids);
  const cek = new Set(me.checkin_hari_ini);
  const daftar = PROGRAMS.filter((p) =>
    (kat === 'Semua' || p.kat === kat) &&
    (p.nama + ' ' + p.ext + ' ' + p.desk).toLowerCase().includes(q.trim().toLowerCase()));

  const jalan = async (kunci, fn, ok) => {
    setBusy(kunci);
    try { await fn(); await refresh(); if (ok) toast(ok); }
    catch (e) { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }
    finally { setBusy(''); }
  };

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-3xl font-bold uppercase">Program Harmonisasi</h2>
          <p className="text-sm text-redup">Kamu mengikuti {me.jumlah_program} dari {PROGRAMS.length} program.</p>
        </div>
        <input className="field max-w-xs" placeholder="Cari program" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari program" />
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter kategori">
        {['Semua', ...KATEGORI].map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={kat === k} onClick={() => setKat(k)}>{k}</button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {daftar.map((p) => {
          const sudah = ikut.has(p.id);
          return (
            <article key={p.id} className="kartu flex flex-col">
              <span className="mb-2 w-fit rounded bg-sekunder px-2 py-0.5 text-xs font-semibold text-utama">{p.kat}</span>
              <h3 className="text-2xl font-bold leading-tight">{p.nama}</h3>
              {p.ext && <p className="text-sm font-medium text-aksen">{p.ext}</p>}
              <p className="mt-1 text-sm font-medium">🕐 {p.waktu}</p>
              <p className="mt-2 flex-1 text-sm text-redup">{p.desk}</p>
              {p.kat !== 'Daily' && (
                <p className="mt-2 text-sm">📅 {jadwal[p.id]?.length ? <>Jadwal berikutnya: <b>{tglPendek(jadwal[p.id][0])}</b>{jadwal[p.id].length > 1 ? <span className="text-redup"> (+{jadwal[p.id].length - 1} tanggal lagi)</span> : ''}</> : <span className="text-redup">Tanggal belum dijadwalkan</span>}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={`btn flex-1 ${sudah ? 'btn-ok' : ''}`} aria-pressed={sudah} disabled={busy === p.id}
                  onClick={() => jalan(p.id, () => rpc('toggle_ikut', { p_token: token, p_program: p.id }), sudah ? `Pendaftaran ${p.nama} dibatalkan` : `Kamu terdaftar di ${p.nama}`)}>
                  {sudah ? 'Terdaftar ✓' : 'Ikuti'}
                </button>
                {p.kat === 'Daily' && (
                  <button type="button" className="btn btn-garis flex-1" disabled={cek.has(p.id) || busy === 'c' + p.id}
                    onClick={() => jalan('c' + p.id, () => rpc('checkin', { p_token: token, p_program: p.id }), `Check-in ${p.nama} tercatat`)}>
                    {cek.has(p.id) ? 'Sudah check-in ✓' : 'Check-in hari ini'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {!daftar.length && <p className="text-redup">Tidak ada program yang cocok.</p>}
      </div>
    </section>
  );
}
