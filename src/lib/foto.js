/** Perkecil foto di browser (maks 900px, JPEG) agar muat disimpan di database. */
export async function perkecilFoto(file, maksChar = 180000) {
  if (!file || !file.type.startsWith('image/')) throw new Error('File harus berupa gambar.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error('Gambar tidak bisa dibaca.'));
      i.src = url;
    });
    const sisi = 900;
    const skala = Math.min(1, sisi / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * skala);
    c.height = Math.round(img.height * skala);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.75, 0.6, 0.45, 0.3]) {
      const d = c.toDataURL('image/jpeg', q);
      if (d.length <= maksChar) return d;
    }
    throw new Error('Foto terlalu besar. Pilih foto lain.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
