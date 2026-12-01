import { useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useInbox } from '../context/Inbox.jsx';
import { useToast } from '../components/Toast.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { labelHitung, selisihHari, tglHari } from '../lib/util.js';
import { NAMA_BULAN, NAMA_HARI, programBerikutnya, programHariIni, sapaan, sekarangWIB } from '../lib/hari.js';

export default function Beranda() {
  const { token, me, refresh, sesiHabis } = useAuth();
  const { belumDibaca } = useInbox();
  const toast = useToast();
  const [ultah, setUltah] = useState([]);
  const [info, setInfo] = useState(null);
  const [jadwal, setJadwal] = useState([]);
  const [busy, setBusy] = useState('');
  const now = sekarangWIB();
  const hariIni = programHariIni(now.hari);
  const berikut = programBerikutnya(now.hari);
  const ikut = me.program_ids.includes(hariIni?.id);
  const sudah = me.checkin_hari_ini.includes(hariIni?.id);

  useEffect(() => {
    Promise.all([rpc('ulang_tahun_bulan', { p_token: token }), rpc('beranda_data', { p_token: token }), rpc('jadwal_list', { p_token: token })])
      .then(([u, b, j]) => { setUltah(u || []); setInfo(b); setJadwal(j || []); })
      .catch((e) => { if (isSesiHabis(e)) sesiHabis(); });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const jalan = async (kunci, fn, ok) => {
    setBusy(kunci);
    try { await fn(); await refresh(); if (ok) toast(ok); }
    catch (e) { if (isSesiHabis(e)) sesiHabis(); else toast(e.message); }
    finally { setBusy(''); }
  };

  const mendatang = jadwal.filter((j) => selisihHari(j.tanggal) >= 0).slice(0, 3);
  const bulanIni = jadwal.filter((j) => Number(String(j.tanggal).slice(5, 7)) === now.bulan && Number(String(j.tanggal).slice(0, 4)) === now.tahun);
  const yangHariIni = ultah.filter((u) => u.hari_ini);

  return (
    <section className="space-y-5">
      <div className="rounded-lg bg-sekunder p-5 text-white">
        <p className="text-sm text-utama">{NAMA_HARI[now.hari]}, {now.tanggal} {NAMA_BULAN[now.bulan - 1]} {now.tahun}</p>
        <h2 className="mt-1 break-words text-4xl font-bold leading-tight">{sapaan(now.jam)}, {me.nama.split(' ')[0]}!</h2>
        <p className="mt-1 text-white/80">{me.departemen} · Connected People, Stronger Service</p>
        {belumDibaca > 0 && <a href="#ucapan" className="mt-3 inline-block rounded-md bg-utama px-3 py-1.5 text-sm font-semibold text-sekunder">🎂 {belumDibaca} ucapan baru untukmu</a>}
      </div>

      {yangHariIni.length > 0 && (
        <p className="rounded-md bg-utama p-3 font-semibold">🎂 Hari ini berulang tahun: {yangHariIni.map((u) => u.saya ? 'kamu' : u.nama).join(', ')}. <a className="underline" href="#ulangtahun">Kirim ucapan</a></p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <article className="kartu border-l-8 border-l-utama lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-redup">Program hari ini · {NAMA_HARI[now.hari]}</p>
          {hariIni ? (
            <>
              <h3 className="text-3xl font-bold">{hariIni.nama} <span className="text-lg font-medium text-aksen">{hariIni.ext}</span></h3>
              <p className="text-sm font-medium">🕐 {hariIni.waktu}</p>
              <p className="mt-2 text-sm text-redup">{hariIni.desk}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={`btn ${ikut ? 'btn-ok' : ''}`} disabled={busy === 'i'} onClick={() => jalan('i', () => rpc('toggle_ikut', { p_token: token, p_program: hariIni.id }), ikut ? 'Pendaftaran dibatalkan' : `Kamu terdaftar di ${hariIni.nama}`)}>{ikut ? 'Terdaftar ✓' : 'Ikuti'}</button>
                <button type="button" className="btn btn-garis" disabled={sudah || busy === 'c'} onClick={() => jalan('c', () => rpc('checkin', { p_token: token, p_program: hariIni.id }), `Check-in ${hariIni.nama} tercatat`)}>{sudah ? 'Sudah check-in ✓' : 'Check-in hari ini'}</button>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-3xl font-bold">Akhir pekan, istirahat dulu</h3>
              <p className="mt-1 text-sm text-redup">Program harian libur. Berikutnya hari {berikut.hari}: <b>{berikut.program.nama}</b> ({berikut.program.ext}).</p>
            </>
          )}
        </article>

        <article className="kartu">
          <p className="text-xs font-semibold uppercase tracking-wide text-redup">Jalan pintas</p>
          <div className="mt-2 grid gap-2">
            <a href="#ide" className="btn py-3 text-base">💡 Ide &amp; Feedback</a>
            <a href="#cerita" className="btn btn-garis">✍️ Tulis ceritamu</a>
            <a href="#ulangtahun" className="btn btn-garis">🎂 Kirim ucapan</a>
          </div>
        </article>
      </div>

      <div className="kartu">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-2xl font-bold uppercase">Event berikutnya</h3>
          <a href="#jadwal" className="text-sm font-semibold underline">Lihat jadwal</a>
        </div>
        {mendatang.length ? (
          <ul className="space-y-2">
            {mendatang.map((j) => (
              <li key={j.id} className="flex items-center justify-between gap-2 rounded-md border-2 border-garis px-3 py-2 text-sm">
                <span className="min-w-0"><b>{j.program}</b><br /><span className="text-redup">{tglHari(j.tanggal)}</span></span>
                <span className="shrink-0 rounded bg-utama px-2 py-0.5 text-xs font-semibold">{labelHitung(j.tanggal)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-redup">Belum ada event mendatang. Tim harmonisasi akan memperbarui jadwalnya.</p>}
      </div>

      <div>
        <h3 className="mb-2 text-2xl font-bold uppercase">Highlight {NAMA_BULAN[now.bulan - 1]}</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={`kartu ${bulanIni.length ? 'border-2 border-sekunder bg-utama' : ''}`}>
            <p className="font-semibold">Event bulan ini</p>
            {bulanIni.length ? (
              <ul className="mt-1 space-y-0.5 text-sm">{bulanIni.slice(0, 3).map((j) => <li key={j.id}><b>{j.program}</b> · {Number(String(j.tanggal).slice(8, 10))} {NAMA_BULAN[now.bulan - 1]}</li>)}</ul>
            ) : <p className="text-sm">Belum ada event terjadwal bulan ini.</p>}
          </div>
          <div className="kartu"><p className="judul text-4xl font-bold">{ultah.length}</p><p className="text-sm text-redup">Rekan berulang tahun bulan ini</p></div>
          <div className="kartu"><p className="judul text-4xl font-bold">{info ? info.cerita_bulan_ini : '·'}</p><p className="text-sm text-redup">Cerita dibagikan bulan ini</p></div>
          <div className="kartu"><p className="judul text-4xl font-bold">{info ? info.checkin_saya_bulan_ini : '·'}</p><p className="text-sm text-redup">Check-in kamu bulan ini</p></div>
        </div>
        {info?.cerita_teratas && (
          <a href="#cerita" className="kartu mt-3 block hover:bg-black/5">
            <p className="text-xs font-semibold uppercase tracking-wide text-redup">Cerita terpopuler bulan ini · {info.cerita_teratas.program}</p>
            <p className="mt-1 line-clamp-2">“{info.cerita_teratas.isi}”</p>
            <p className="mt-1 text-sm text-redup">{info.cerita_teratas.nama} · ❤ {info.cerita_teratas.suka}</p>
          </a>
        )}
      </div>

      <div className="kartu">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-2xl font-bold uppercase">Ulang tahun bulan ini</h3>
          <a href="#ulangtahun" className="text-sm font-semibold underline">Kirim ucapan</a>
        </div>
        {ultah.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ultah.slice(0, 9).map((u) => (
              <li key={u.id} className={`flex items-center justify-between gap-2 rounded-md border-2 px-3 py-2 text-sm ${u.hari_ini ? 'border-sekunder bg-utama' : 'border-garis'}`}>
                <span className="min-w-0"><b className="break-words">{u.nama}</b><br /><span className="text-redup">{u.departemen}</span></span>
                <span className="shrink-0 font-semibold">{u.hari_ini ? '🎂 Hari ini' : u.ddmm}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-redup">Belum ada yang berulang tahun bulan ini.</p>}
      </div>
    </section>
  );
}
