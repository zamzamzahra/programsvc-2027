import { useEffect } from 'react';
import { useInbox } from '../context/Inbox.jsx';
import KartuUcapan from '../components/KartuUcapan.jsx';
import { useAuth } from '../context/Auth.jsx';
import { waktuRelatif } from '../lib/util.js';

export default function Ucapan() {
  const { me } = useAuth();
  const { items, belumDibaca, live, memuat, tandaiDibaca } = useInbox();

  // Tandai sudah dibaca saat meninggalkan halaman ini.
  useEffect(() => () => { tandaiDibaca(); }, [tandaiDibaca]);

  return (
    <section className="mx-auto max-w-2xl">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-3xl font-bold uppercase">Kotak Masuk Ucapan</h2>
        <div className="flex gap-2">
          {belumDibaca > 0 && <button type="button" className="btn btn-garis" onClick={tandaiDibaca}>Tandai dibaca ({belumDibaca})</button>}
          <a href="#ulangtahun" className="btn">Kirim ucapan</a>
        </div>
      </div>
      <p className="mb-4 text-xs text-redup">{live ? '● Terhubung langsung: ucapan baru muncul otomatis.' : '○ Auto-refresh tiap 15 detik.'}</p>
      <ul className="space-y-4">
        {items.map((u) => (
          <li key={u.id}>
            <div className="mb-1 flex items-center justify-between text-xs text-redup">
              <span>{u.pengirim_dept} · {waktuRelatif(u.created_at)}</span>
              {!u.dibaca && <span className="rounded bg-utama px-2 py-0.5 font-bold text-sekunder">Baru</span>}
            </div>
            <KartuUcapan template={u.template} pesan={u.pesan} dari={u.pengirim_nama} untuk={me.nama} />
          </li>
        ))}
        {!items.length && <li className="kartu text-redup">{memuat ? 'Memuat...' : 'Belum ada ucapan. Ucapan dari rekan kerja akan muncul di sini.'}</li>}
      </ul>
    </section>
  );
}
