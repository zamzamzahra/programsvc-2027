import { useAuth } from '../context/Auth.jsx';
import { useInbox } from '../context/Inbox.jsx';
import { BY_ID, PROGRAMS } from '../lib/programs.js';
import { ddmm, inisial, tanggalID } from '../lib/util.js';

export default function Profil() {
  const { me, keluar } = useAuth();
  const { belumDibaca } = useInbox();
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(5);
  const ultahHariIni = String(me.tanggal_lahir).slice(5, 10) === hariIni;

  return (
    <section className="mx-auto max-w-3xl">
      <div className="kartu flex flex-wrap items-center gap-4 border-l-8 border-l-utama">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-sekunder judul text-2xl font-bold text-utama">{inisial(me.nama)}</div>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-3xl font-bold leading-tight">{me.nama}</h2>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
            <dt className="text-redup">Departemen</dt><dd className="font-semibold">{me.departemen === '-' ? 'Belum diisi (lengkapi di Beranda)' : me.departemen}</dd>
            <dt className="text-redup">Tanggal Lahir</dt><dd className="font-semibold">{tanggalID(me.tanggal_lahir)} ({ddmm(me.tanggal_lahir)})</dd>
            {me.is_admin && (<><dt className="text-redup">Peran</dt><dd className="font-semibold">Admin</dd></>)}
          </dl>
        </div>
        <button type="button" className="btn btn-garis" onClick={keluar}>Logout</button>
      </div>

      {ultahHariIni && <p className="mt-3 rounded-md bg-utama p-3 font-semibold">🎂 Selamat ulang tahun, {me.nama.split(' ')[0]}! Cek kotak ucapanmu.</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="kartu"><p className="judul text-5xl font-bold">{me.jumlah_program}</p><p className="text-sm text-redup">Program yang diikuti (dari {PROGRAMS.length})</p></div>
        <div className="kartu"><p className="judul text-5xl font-bold">{me.jumlah_event}</p><p className="text-sm text-redup">Event yang diikuti</p></div>
        <div className="kartu"><p className="judul text-5xl font-bold">{belumDibaca}</p><p className="text-sm text-redup">Ucapan belum dibaca</p></div>
      </div>

      <div className="kartu mt-4">
        <h3 className="mb-2 text-2xl font-bold uppercase">Program dari event yang kamu ikuti</h3>
        {me.program_ids.length ? (
          <ul className="flex flex-wrap gap-2">
            {me.program_ids.map((id) => <li key={id} className="rounded-full border-2 border-sekunder px-3 py-1 text-sm font-medium">{BY_ID[id]?.nama || id}</li>)}
          </ul>
        ) : <p className="text-sm text-redup">Belum mengikuti event. Buka Jadwal Event lalu tekan "Ikuti".</p>}
      </div>
    </section>
  );
}
