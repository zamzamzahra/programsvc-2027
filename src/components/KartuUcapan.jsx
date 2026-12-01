export const TEMPLATE = [
  { id: 'klasik', nama: 'Klasik Kuning' },
  { id: 'alat-berat', nama: 'Alat Berat' },
  { id: 'garis', nama: 'Garis Waspada' },
  { id: 'semangat', nama: 'Semangat Service' },
];

const STRIPE = 'repeating-linear-gradient(-45deg, var(--warna-utama) 0 12px, var(--warna-sekunder) 12px 24px)';

const Excavator = ({ className }) => (
  <svg viewBox="0 0 64 40" className={className} fill="currentColor" aria-hidden="true">
    <path d="M4 30h30v6H4z" /><circle cx="9" cy="37" r="3" /><circle cx="29" cy="37" r="3" />
    <path d="M10 30V18h14l4 12z" /><path d="M24 20l14-14 4 4-10 12z" /><path d="M42 8l12 8-3 5-12-8z" />
  </svg>
);

const GAYA = {
  klasik: { box: 'bg-utama text-sekunder border-4 border-sekunder', judul: '', ikon: 'text-sekunder' },
  'alat-berat': { box: 'bg-sekunder text-utama', judul: '', ikon: 'text-utama' },
  garis: { box: 'bg-white text-sekunder border-2 border-sekunder', judul: '', ikon: 'text-sekunder' },
  semangat: { box: 'text-sekunder border-2 border-sekunder', judul: '', ikon: 'text-sekunder', style: { background: 'linear-gradient(135deg, var(--warna-utama), #fff3b8 85%)' } },
};

/** Kartu ucapan bertema UT (kuning, hitam, abu). Dipakai untuk pratinjau dan kotak masuk. */
export default function KartuUcapan({ template = 'klasik', pesan, dari, untuk }) {
  const g = GAYA[template] || GAYA.klasik;
  return (
    <div className={`overflow-hidden rounded-lg ${g.box}`} style={g.style}>
      {template === 'garis' && <div className="h-3" style={{ background: STRIPE }} />}
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="judul text-2xl font-bold uppercase leading-none">Selamat Ulang Tahun{untuk ? `, ${untuk.split(' ')[0]}` : ''}!</p>
          <Excavator className={`h-8 w-12 shrink-0 ${g.ikon}`} />
        </div>
        <p className="mt-3 whitespace-pre-wrap break-words text-base">{pesan || 'Tulis ucapanmu untuk melihat pratinjau kartu.'}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-2 text-sm">
          <span className="font-semibold">{dari ? `Dari: ${dari}` : ''}</span>
          <span className="text-xs opacity-80">Connected People, Stronger Service</span>
        </div>
      </div>
      {template === 'garis' && <div className="h-3" style={{ background: STRIPE }} />}
      {template === 'klasik' && <div className="h-2 bg-sekunder" />}
    </div>
  );
}
