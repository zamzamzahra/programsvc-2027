import { useAuth } from '../context/Auth.jsx';
import { useInbox } from '../context/Inbox.jsx';
import { inisial } from '../lib/util.js';

export const Logo = ({ className = 'h-10 w-10' }) => (
  // Placeholder logo. Ganti dengan logo UT resmi setelah tersedia.
  <div className={`${className} flex items-center justify-center rounded-md border-2 border-sekunder bg-utama judul text-lg font-bold`} aria-label="Logo (placeholder)">
    SP
  </div>
);

const Bel = ({ n }) => (
  <span className="relative inline-flex">
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
    {n > 0 && <span className="absolute -right-2 -top-2 min-w-[1.1rem] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[1.1rem] text-white">{n > 9 ? '9+' : n}</span>}
  </span>
);

export default function Layout({ route, tabs, children }) {
  const { me } = useAuth();
  const { belumDibaca, live } = useInbox();

  const Tab = ({ t, mobile }) => {
    const aktif = route === t.id;
    return (
      <a
        href={'#' + t.id}
        aria-current={aktif ? 'page' : undefined}
        className={mobile
          ? `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-semibold ${aktif ? 'bg-utama text-sekunder' : 'text-white/80'}`
          : `rounded-md px-3 py-2 text-sm font-semibold ${aktif ? 'bg-utama text-sekunder' : 'text-white/80 hover:text-white'}`}
      >
        {t.id === 'ucapan' ? <Bel n={belumDibaca} /> : <span aria-hidden="true">{t.ikon}</span>}
        <span>{t.label}</span>
      </a>
    );
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-sekunder text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Logo />
          <div className="min-w-0 flex-1">
            <p className="judul truncate text-2xl font-bold leading-none">Service Program</p>
            <p className="truncate text-xs text-utama">Connected People, Stronger Service</p>
          </div>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Menu utama">
            {tabs.map((t) => <Tab key={t.id} t={t} />)}
          </nav>
          <a href="#profil" className="flex h-9 w-9 items-center justify-center rounded-full bg-utama text-sm font-bold text-sekunder" aria-label="Profil saya">
            {inisial(me?.nama)}
          </a>
        </div>
        <div className="h-1.5 bg-utama" />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 md:pb-10">{children}</main>

      <footer className="border-t border-garis px-4 py-4 pb-24 text-center text-xs text-redup md:pb-4">
        Prototipe demo, belum terhubung ke sistem login dan database UT.
        <span className="ml-2 inline-flex items-center gap-1" title="Status notifikasi realtime">
          <span className={`inline-block h-2 w-2 rounded-full ${live ? 'bg-green-600' : 'bg-gray-400'}`} />
          {live ? 'Notifikasi langsung aktif' : 'Auto-refresh 15 detik'}
        </span>
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t-4 border-utama bg-sekunder pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Menu bawah">
        {tabs.map((t) => <Tab key={t.id} t={t} mobile />)}
      </nav>
    </div>
  );
}
