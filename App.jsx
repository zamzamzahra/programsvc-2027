import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/Auth.jsx';
import { InboxProvider } from './context/Inbox.jsx';
import { ToastProvider } from './components/Toast.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Program from './pages/Program.jsx';
import Ucapan from './pages/Ucapan.jsx';
import Profil from './pages/Profil.jsx';
import Admin from './pages/Admin.jsx';

const TAB = [
  { id: 'program', label: 'Program', ikon: '📋' },
  { id: 'ucapan', label: 'Ucapan', ikon: '🎂' },
  { id: 'profil', label: 'Profil', ikon: '👤' },
];
const TAB_ADMIN = { id: 'admin', label: 'Dashboard', ikon: '📊' };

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

  const tabs = me.is_admin ? [...TAB.slice(0, 2), TAB_ADMIN, TAB[2]] : TAB;
  const route = tabs.some((t) => t.id === hash) ? hash : (me.is_admin ? 'admin' : 'program');
  const Halaman = { program: Program, ucapan: Ucapan, profil: Profil, admin: Admin }[route];
  return (
    <InboxProvider>
      <Layout route={route} tabs={tabs}><Halaman /></Layout>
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
