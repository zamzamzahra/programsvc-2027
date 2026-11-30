/** Cegah formula injection di Excel/Sheets: teks yang diawali = + - @ diberi tanda petik. */
function sel(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(v);
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/**
 * bagian: [{ judul, kolom: [{key,label}], baris: [{...}] }]
 * Beberapa bagian digabung dalam satu file, dipisah baris kosong dan judul.
 */
export function buatCSV(bagian) {
  const out = [];
  bagian.forEach((b, i) => {
    if (i > 0) out.push('');
    if (bagian.length > 1) out.push(sel(b.judul));
    out.push(b.kolom.map((k) => sel(k.label)).join(','));
    b.baris.forEach((r) => out.push(b.kolom.map((k) => sel(r[k.key])).join(',')));
  });
  return out.join('\r\n');
}

export function unduhCSV(isi, namaFile) {
  const blob = new Blob(['﻿' + isi], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
