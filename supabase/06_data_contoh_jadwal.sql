-- Contoh tanggal event (TANGGAL CONTOH, ganti dengan jadwal resmi lewat Dashboard Admin > Jadwal Event).
-- Jalankan SETELAH 05. Aman dijalankan ulang. Dihapus oleh tombol "Hapus data contoh".
insert into public.jadwal_event (program_id, tanggal, keterangan)
select p.id, v.tgl::date, '[Contoh] ' || v.ket
from (values
  ('service-day',   '2027-05-20', 'Service Day tahunan'),
  ('sambung-rasa',  '2026-12-15', 'Sambung Rasa Desember'),
  ('sambung-rasa',  '2027-03-16', 'Sambung Rasa Maret'),
  ('sambung-rasa',  '2027-07-13', 'Sambung Rasa Juli'),
  ('sambung-rasa',  '2027-09-14', 'Sambung Rasa September'),
  ('bipartit',      '2026-12-10', 'Pertemuan Bipartit'),
  ('bipartit',      '2027-02-11', 'Pertemuan Bipartit'),
  ('bipartit',      '2027-04-08', 'Pertemuan Bipartit'),
  ('keakraban', '2026-12-19', 'Aktivitas Keakraban akhir tahun'),
  ('keakraban', '2027-03-27', 'Aktivitas Keakraban'),
  ('wb-olahraga', '2026-12-04', 'Olahraga sore bersama'),
  ('wb-olahraga', '2026-12-18', 'Olahraga sore bersama'),
  ('tshirt',  '2026-12-21', 'Hari kaos Service')
) v(pid, tgl, ket)
join public.program p on p.id = v.pid
on conflict (program_id, tanggal) do nothing;
