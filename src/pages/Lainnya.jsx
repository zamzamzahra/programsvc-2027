import { useAuth } from '../context/Auth.jsx';

const MENU = [
  { id: 'jadwal', ikon: '📅', judul: 'Jadwal Event', ket: 'Tanggal pelaksanaan semua program sepanjang tahun' },
  { id: 'ulangtahun', ikon: '🎂', judul: 'Ulang Tahun', ket: 'Rekan yang berulang tahun bulan ini dan kartu ucapan' },
  { id: 'pensiun', ikon: '🎖️', judul: 'Perpisahan Pensiun', ket: 'Kenang-kenangan, pesan, dan kesan untuk rekan pensiun' },
  { id: 'ide', ikon: '💡', judul: 'Ide & Feedback', ket: 'Sampaikan masukan secara anonim' },
  { id: 'profil', ikon: '👤', judul: 'Profil', ket: 'Data diri, program yang diikuti, dan logout' },
];

export default function Lainnya() {
  const { me } = useAuth();
  const items = me.is_admin ? [...MENU, { id: 'admin', ikon: '📊', judul: 'Dashboard Admin', ket: 'Partisipasi, peserta, ide, jadwal event, data karyawan, dan CSV' }] : MENU;
  return (
    <section>
      <h2 className="mb-3 text-3xl font-bold uppercase">Menu Lainnya</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((m) => (
          <a key={m.id} href={'#' + m.id} className="kartu flex items-center gap-3 hover:bg-black/5">
            <span className="text-3xl" aria-hidden="true">{m.ikon}</span>
            <span><b className="text-lg">{m.judul}</b><br /><span className="text-sm text-redup">{m.ket}</span></span>
          </a>
        ))}
      </div>
    </section>
  );
}
