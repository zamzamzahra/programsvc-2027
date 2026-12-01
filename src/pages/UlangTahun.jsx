import { useEffect, useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { useToast } from '../components/Toast.jsx';
import KartuUcapan, { TEMPLATE } from '../components/KartuUcapan.jsx';
import { rpc, isSesiHabis } from '../lib/api.js';
import { kirimSinyalUcapan } from '../lib/sinyal.js';
import { NAMA_BULAN, sekarangWIB } from '../lib/hari.js';

const CONTOH = [
  'Selamat ulang tahun! Semoga sehat, bahagia, dan makin sukses bersama tim Service.',
  'Happy birthday! Terima kasih sudah jadi rekan kerja yang menyenangkan. Panjang umur dan sehat selalu!',
  'Selamat bertambah usia! Semoga semua doa dan cita-citamu terkabul tahun ini.',
];

export default function UlangTahun() {
  const { token, me, sesiHabis } = useAuth();
  const toast = useToast();
  const now = sekarangWIB();
  const [daftar, setDaftar] = useState(null);
  const [tujuan, setTujuan] = useState(null);
  const [tpl, setTpl] = useState('klasik');
  const [pesan, setPesan] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    rpc('ulang_tahun_bulan', { p_token: token }).then((d) => { setDaftar(d || []); setTujuan((d || []).find((x) => x.hari_ini && !x.saya) || null); })
      .catch((e) => { if (isSesiHabis(e)) sesiHabis(); });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const kirim = async (e) => {
    e.preventDefault();
    if (!tujuan) return toast('Pilih rekan yang berulang tahun dulu.');
    if (!pesan.trim()) return toast('Tulis ucapannya dulu.');
    setBusy(true);
    try {
      await rpc('kirim_ucapan', { p_token: token, p_penerima: tujuan.id, p_pesan: pesan, p_template: tpl });
      await kirimSinyalUcapan(tujuan.id);
      toast(`Kartu ucapan untuk ${tujuan.nama} terkirim 🎉`);
      setPesan('');
    } catch (x) { if (isSesiHabis(x)) sesiHabis(); else toast(x.message); } finally { setBusy(false); }
  };

  return (
    <section>
      <h2 className="text-3xl font-bold uppercase">Ulang Tahun {NAMA_BULAN[now.bulan - 1]}</h2>
      <p className="mb-4 text-sm text-redup">Rekan yang berulang tahun bulan ini tampil otomatis. Pilih satu, pilih kartu, lalu kirim ucapan.</p>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <ul className="grid gap-2 sm:grid-cols-2" aria-label="Daftar ulang tahun bulan ini">
            {daftar === null && <li className="text-redup">Memuat...</li>}
            {daftar?.map((u) => {
              const lewat = !u.hari_ini && u.hari < now.tanggal;
              return (
                <li key={u.id}>
                  <button type="button" disabled={u.saya} aria-pressed={tujuan?.id === u.id} onClick={() => setTujuan(u)}
                    className={`w-full rounded-md border-2 px-3 py-2 text-left text-sm ${tujuan?.id === u.id ? 'border-sekunder bg-utama' : u.hari_ini ? 'border-sekunder bg-utama/40' : 'border-garis bg-white'} ${lewat ? 'opacity-70' : ''} disabled:cursor-not-allowed disabled:opacity-60`}>
                    <b className="break-words">{u.nama}</b>{u.saya ? ' (kamu)' : ''}<br />
                    <span className="text-redup">{u.departemen}</span>
                    <span className="float-right font-semibold">{u.hari_ini ? '🎂 Hari ini' : u.ddmm}</span>
                  </button>
                </li>
              );
            })}
            {daftar?.length === 0 && <li className="kartu text-redup sm:col-span-2">Belum ada yang berulang tahun bulan ini.</li>}
          </ul>
        </div>

        <form onSubmit={kirim} className="kartu h-fit" noValidate>
          <h3 className="mb-2 text-2xl font-bold uppercase">Kartu ucapan{tujuan ? ` untuk ${tujuan.nama}` : ''}</h3>
          <fieldset className="mb-3">
            <legend className="label">Pilih template kartu</legend>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATE.map((t) => (
                <button key={t.id} type="button" aria-pressed={tpl === t.id} onClick={() => setTpl(t.id)}
                  className={`rounded-md border-2 px-2 py-1.5 text-sm font-semibold ${tpl === t.id ? 'border-sekunder bg-sekunder text-utama' : 'border-garis bg-white'}`}>{t.nama}</button>
              ))}
            </div>
          </fieldset>
          <label className="label" htmlFor="up">Ucapan</label>
          <textarea id="up" className="field min-h-[100px]" maxLength={500} value={pesan} onChange={(e) => setPesan(e.target.value)} placeholder="Tulis ucapanmu atau pilih contoh di bawah" />
          <div className="mb-3 mt-1 flex flex-wrap gap-1.5">
            {CONTOH.map((c, i) => <button key={i} type="button" className="chip text-xs" onClick={() => setPesan(c)}>Contoh {i + 1}</button>)}
            <span className="ml-auto text-xs text-redup">{pesan.length}/500</span>
          </div>
          <p className="label">Pratinjau</p>
          <KartuUcapan template={tpl} pesan={pesan} dari={me.nama} untuk={tujuan?.nama} />
          <button className="btn mt-3 w-full" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim Kartu Ucapan'}</button>
        </form>
      </div>
    </section>
  );
}
