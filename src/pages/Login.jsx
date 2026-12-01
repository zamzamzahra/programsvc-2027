import { useState } from 'react';
import { useAuth } from '../context/Auth.jsx';
import { configured } from '../lib/supabase.js';
import { maskTanggal, tanggalKeISO } from '../lib/util.js';
import { Logo } from '../components/Layout.jsx';

export default function Login() {
  const { masuk, daftar } = useAuth();
  const [mode, setMode] = useState('masuk');
  const [nama, setNama] = useState('');
  const [tgl, setTgl] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const isDaftar = mode === 'daftar';

  const ganti = (m) => { setMode(m); setErr(''); };

  const kirim = async (e) => {
    e.preventDefault();
    setErr('');
    if (!nama.trim()) return setErr('Isi nama lengkap dulu ya.');
    const iso = tanggalKeISO(tgl);
    if (!iso) return setErr('Tanggal lahir harus berformat DD/MM/YYYY dan berupa tanggal yang valid.');
    setBusy(true);
    try {
      await (isDaftar ? daftar(nama, iso) : masuk(nama, iso));
    } catch (x) {
      setErr(x.message);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-sekunder px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center gap-3 text-white">
          <Logo className="h-14 w-14" />
          <div>
            <h1 className="text-4xl font-bold leading-none">Service Program</h1>
            <p className="text-sm text-utama">Connected People, Stronger Service</p>
          </div>
        </div>
        <form onSubmit={kirim} noValidate className="rounded-lg border-t-8 border-utama bg-white p-5 shadow-xl">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-md bg-black/5 p-1" role="tablist" aria-label="Masuk atau daftar">
            {[['masuk', 'Masuk'], ['daftar', 'Daftar']].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => ganti(k)}
                className={`rounded px-3 py-2 text-sm font-semibold ${mode === k ? 'bg-sekunder text-utama' : 'text-sekunder'}`}>{l}</button>
            ))}
          </div>

          <h2 className="mb-1 text-2xl font-bold uppercase">{isDaftar ? 'Buat Akun Baru' : 'Verifikasi Masuk'}</h2>
          <p className="mb-4 text-sm text-redup">
            {isDaftar
              ? 'Belum punya akun? Isi nama lengkap dan tanggal lahirmu. Datamu akan tercatat di data karyawan, lalu kamu langsung masuk.'
              : 'Sudah terdaftar? Masuk dengan nama lengkap dan tanggal lahirmu.'}
          </p>

          {!configured && (
            <p role="alert" className="mb-4 rounded-md border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800">
              Supabase belum dikonfigurasi. Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env</code>, lalu jalankan ulang.
            </p>
          )}

          <label className="label" htmlFor="nama">Nama Lengkap</label>
          <input id="nama" className="field mb-4" value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" placeholder="mis. Budi Santoso" maxLength={100} />

          <label className="label" htmlFor="tgl">Tanggal Lahir</label>
          <input
            id="tgl" className="field" value={tgl} inputMode="numeric" autoComplete="bday" placeholder="DD/MM/YYYY" maxLength={10}
            onChange={(e) => setTgl(maskTanggal(e.target.value, e.target.value.length < tgl.length))}
          />
          <p className="mt-1 text-xs text-redup">Ketik angka saja, tanda "/" muncul otomatis. Huruf besar/kecil pada nama tidak berpengaruh.{isDaftar ? ' Tulis sama persis setiap kali masuk.' : ''}</p>

          <p role="alert" className="mt-3 min-h-[1.25rem] text-sm font-medium text-red-700">{err}</p>
          <button type="submit" className="btn mt-2 w-full py-3 text-base" disabled={busy || !configured}>
            {busy ? 'Memeriksa...' : isDaftar ? 'Daftar dan Masuk' : 'Masuk ke Akun'}
          </button>
          <p className="mt-3 text-center text-sm text-redup">
            {isDaftar ? 'Sudah punya akun? ' : 'Belum punya akun? '}
            <button type="button" className="font-semibold underline" onClick={() => ganti(isDaftar ? 'masuk' : 'daftar')}>{isDaftar ? 'Masuk' : 'Daftar di sini'}</button>
          </p>
        </form>
        <p className="mt-4 text-center text-xs text-white/60">Prototipe demo, belum terhubung ke sistem login dan database UT.</p>
      </div>
    </div>
  );
}
