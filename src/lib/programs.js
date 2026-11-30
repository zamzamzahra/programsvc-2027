// Katalog program Divisi Service (deskripsi dari tim harmonisasi).
// ID harus sama dengan tabel `program` di supabase/schema.sql.
export const PROGRAMS = [
  {
    "id": "service-day",
    "nama": "Service Day",
    "ext": "",
    "kat": "Annually",
    "waktu": "Setahun sekali",
    "desk": "Pemaparan SDSI (Strategic Direction and Strategic Implementation) Service dengan metode tematik, disampaikan dengan gaya fun dan tema yang disesuaikan setiap tahunnya."
  },
  {
    "id": "sambung-rasa",
    "nama": "Sambung Rasa",
    "ext": "",
    "kat": "Monthly",
    "waktu": "Maret, Juli, September, Desember",
    "desk": "Memperkuat hubungan antara manajemen dan karyawan Divisi Service melalui kegiatan bulanan yang santai dan kolaboratif."
  },
  {
    "id": "bipartit",
    "nama": "Bipartit",
    "ext": "",
    "kat": "Monthly",
    "waktu": "Berkala",
    "desk": "Forum bulanan untuk diskusi terbuka dan konstruktif antara manajemen dan perwakilan serikat pekerja Divisi Service."
  },
  {
    "id": "seger",
    "nama": "SEGER",
    "ext": "Senin Anti Mager",
    "kat": "Daily",
    "waktu": "Setiap Senin 07.30",
    "desk": "Serangkaian kegiatan untuk mengatasi rasa malas dan membantu karyawan meningkatkan semangat di hari Senin."
  },
  {
    "id": "wisla",
    "nama": "WISLA",
    "ext": "WIG & Innovation Selasa",
    "kat": "Daily",
    "waktu": "Setiap Selasa 07.30",
    "desk": "Inisiatif kreatif setiap hari Selasa untuk mendorong inovasi dalam mencapai Wildly Important Goals (WIG)."
  },
  {
    "id": "shabugi",
    "nama": "SHABUGI",
    "ext": "Sharing Rabu Pagi",
    "kat": "Daily",
    "waktu": "Setiap Rabu 07.30",
    "desk": "Kegiatan berbagi informasi dan pengetahuan antar karyawan pada hari Rabu pagi."
  },
  {
    "id": "sergab",
    "nama": "SERGAB",
    "ext": "Service Gerak Bersama",
    "kat": "Daily",
    "waktu": "Setiap Kamis",
    "desk": "Kegiatan bergerak bersama yang diadakan setiap hari Kamis."
  },
  {
    "id": "cermat",
    "nama": "CERMAT",
    "ext": "Cerita Hari Jumat",
    "kat": "Daily",
    "waktu": "Setiap Jumat 07.30",
    "desk": "Kegiatan berbagi cerita dan pengalaman seputar pekerjaan setiap hari Jumat."
  },
  {
    "id": "pojok-sehat",
    "nama": "Pojok Sehat",
    "ext": "",
    "kat": "Advance",
    "waktu": "Tersedia di lingkungan kerja",
    "desk": "Inisiatif menyediakan sarana dan perlengkapan kesehatan di lingkungan kerja."
  },
  {
    "id": "monitoring-unfit",
    "nama": "Monitoring Karyawan Unfit",
    "ext": "",
    "kat": "Advance",
    "waktu": "Berkala",
    "desk": "Pemantauan dan pencatatan data kesehatan karyawan di Head Office maupun cabang/site, untuk mengidentifikasi kondisi yang memerlukan penanganan khusus, berkolaborasi dengan tim EHS."
  },
  {
    "id": "reminder",
    "nama": "Reminder",
    "ext": "",
    "kat": "Advance",
    "waktu": "Harian",
    "desk": "Meningkatkan disiplin dan keterlibatan karyawan dalam kegiatan harian penting, seperti absen pagi, pemilihan menu makanan, dan absen sore."
  },
  {
    "id": "keakraban",
    "nama": "Aktivitas Keakraban",
    "ext": "",
    "kat": "Advance",
    "waktu": "Berkala",
    "desk": "Meningkatkan keakraban dan kolaborasi antar departemen di Divisi Service."
  },
  {
    "id": "wb-olahraga",
    "nama": "WB-Olahraga Sore",
    "ext": "",
    "kat": "Advance",
    "waktu": "Sesuai jadwal",
    "desk": "Kegiatan olahraga sore di lingkungan kerja, khususnya di Employee Center."
  },
  {
    "id": "pu-cerita",
    "nama": "PU Punya Cerita",
    "ext": "",
    "kat": "Advance",
    "waktu": "Sesuai jadwal",
    "desk": "Ruang berbagi ilmu dan inspirasi bagi karyawan Divisi Service, dengan topik kesehatan kerja, digitalisasi layanan, perilaku kerja profesional, dan kepemimpinan."
  },
  {
    "id": "tshirt",
    "nama": "T-Shirt Wear",
    "ext": "",
    "kat": "Advance",
    "waktu": "Berkala",
    "desk": "Inisiatif meningkatkan semangat kebersamaan dan identitas perusahaan lewat penggunaan t-shirt tematik pada hari-hari tertentu."
  },
  {
    "id": "solidaritas",
    "nama": "Solidaritas Service Division",
    "ext": "",
    "kat": "Advance",
    "waktu": "Sesuai kebutuhan",
    "desk": "Berbagi santunan dari karyawan Divisi Service untuk keluarga inti karyawan Service yang meninggal dunia."
  },
  {
    "id": "perpisahan",
    "nama": "Perpisahan Karyawan Pensiun",
    "ext": "",
    "kat": "Advance",
    "waktu": "Sesuai jadwal pensiun",
    "desk": "Program perpisahan untuk menghormati karyawan yang memasuki masa pensiun."
  },
  {
    "id": "ulang-tahun",
    "nama": "Karyawan Ulang Tahun",
    "ext": "",
    "kat": "Advance",
    "waktu": "Setiap bulan",
    "desk": "Program internal untuk merayakan ulang tahun karyawan sebagai bentuk perhatian dan apresiasi perusahaan."
  },
  {
    "id": "service-fresh",
    "nama": "Service Fresh",
    "ext": "",
    "kat": "Advance",
    "waktu": "Berkala",
    "desk": "Wujud kepedulian terhadap gaya kerja yang seimbang antara tubuh yang aktif, pikiran yang segar, dan hubungan kerja yang harmonis."
  }
];

export const KATEGORI = ['Annually', 'Monthly', 'Daily', 'Advance'];
export const PROGRAM_HARIAN = PROGRAMS.filter((p) => p.kat === 'Daily');
export const BY_ID = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));

export const DEPARTEMEN = ['BCSPPD','BDOBD PSBA','CCCD','CROMD CCRD','CSSD','FWSD','OPREX','PSCD','PSD BLP','PSD1','PSD2','PSD3','PSD4','PSPD','SSMD','TD CORPU'];
