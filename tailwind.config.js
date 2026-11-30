/** Warna default industrial kuning-hitam-abu. Ubah di src/index.css (:root) setelah kode warna UT final. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        utama: 'var(--warna-utama)',
        sekunder: 'var(--warna-sekunder)',
        aksen: 'var(--warna-aksen)',
        latar: 'var(--latar)',
        kartu: 'var(--kartu)',
        garis: 'var(--garis)',
        redup: 'var(--redup)',
      },
      fontFamily: {
        judul: ['"Barlow Condensed"', 'Impact', 'sans-serif'],
        isi: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
