import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/Auth.jsx';
import { InboxProvider } from './context/Inbox.jsx';
import { ToastProvider } from './components/Toast.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Beranda from './pages/Beranda.jsx';
import Program from './pages/Program.jsx';
import Cerita from './pages/Cerita.jsx';
import UlangTahun from './pages/UlangTahun.jsx';
import Pensiun from './pages/Pensiun.jsx';
import Ide from './pages/Ide.jsx';
import Lainnya from './pages/Lainnya.jsx';
import Jadwal from './pages/Jadwal.jsx';
import Ucapan from './pages/Ucapan.jsx';
import Profil from './pages/Profil.jsx';
import Admin from './pages/Admin.jsx';

const TAB = [
  { id: 'beranda', label: 'Beranda', ikon: '🏠' },
  { id: 'program', label: 'Program', ikon: '📋' },
  { id: 'cerita', label: 'Cerita', ikon: '💬' },
  { id: 'ucapan', label: 'Ucapan', ikon: '🔔' },
  { id: 'lainnya', label: 'Lainnya', ikon: '☰' },
];
// Halaman di bawah menu "Lainnya" (menu Lainnya tetap menyala saat halaman ini dibuka)
const HALAMAN = { beranda: Beranda, program: Program, cerita: Cerita, ucapan: Ucapan, lainnya: Lainnya, jadwal: Jadwal, ulangtahun: UlangTahun, pensiun: Pensiun, ide: Ide, profil: Profil, admin: Admin };
const DI_LAINNYA = ['jadwal', 'ulangtahun', 'pensiun', 'ide', 'profil', 'admin'];

function useHash() {
  const [h, setH] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const f = () => { setH(location.hash.slice(1)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}

function Isi() {
  const { status, me } = useAuth();
  const hash = useHash();
  if (status === 'loading') return <p className="p-8 text-center text-redup">Memuat...</p>;
  if (status !== 'in') return <Login />;

  const ada = HALAMAN[hash] && (hash !== 'admin' || me.is_admin);
  const route = ada ? hash : 'beranda';
  const aktif = DI_LAINNYA.includes(route) ? 'lainnya' : route;
  const Halaman = HALAMAN[route];
  return (
    <InboxProvider>
      <Layout route={aktif} tabs={TAB}><Halaman /></Layout>
    </InboxProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Isi />
      </AuthProvider>
    </ToastProvider>
  );
}
