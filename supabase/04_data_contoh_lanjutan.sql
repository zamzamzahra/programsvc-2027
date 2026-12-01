-- Data contoh untuk fitur lanjutan. Jalankan SETELAH 02 dan 03.
-- Rekan dengan ulang tahun bulan ini (dihitung dari tanggal hari ini)
insert into public.karyawan (nama, departemen, tanggal_lahir)
select 'Wulan Sari', 'CSSD', (current_date + interval '9 days' - interval '29 years')::date
where not exists (select 1 from public.karyawan where nama = 'Wulan Sari');
insert into public.karyawan (nama, departemen, tanggal_lahir)
select 'Eko Prasetyo', 'PSD2', (current_date - interval '1 day' - interval '33 years')::date
where not exists (select 1 from public.karyawan where nama = 'Eko Prasetyo');

-- Cerita contoh
insert into public.cerita (karyawan_id, program_id, isi, created_at)
select k.id, c.pid, c.isi, now() - c.lalu
from (values
  ('Siti Rahmawati', 'seger',   'SEGER Senin ini seru banget, senam pagi bareng satu departemen!', interval '2 hours'),
  ('Andi Pratama',   'cermat',  'Cerita hari Jumat kemarin tentang pengalaman di site bikin semangat.', interval '3 days'),
  ('Dewi Lestari',   'shabugi', 'Sharing Rabu pagi soal digitalisasi layanan, banyak ilmu baru.', interval '5 days'),
  ('Budi Santoso',   'service-day', 'Tidak sabar menunggu Service Day berikutnya!', interval '9 days')
) c(nama, pid, isi, lalu)
join public.karyawan k on k.nama = c.nama
where not exists (select 1 from public.cerita x where x.isi = c.isi);

insert into public.cerita_suka (cerita_id, karyawan_id)
select c.id, k.id from public.cerita c, public.karyawan k
where not k.is_admin and random() < 0.35
on conflict do nothing;

insert into public.cerita_komentar (cerita_id, karyawan_id, isi)
select c.id, k.id, 'Keren! Semoga terus kompak ya.'
from public.cerita c join public.karyawan k on k.nama = 'Rudi Hartono'
where c.isi like 'SEGER Senin%' and not exists (select 1 from public.cerita_komentar m where m.cerita_id = c.id and m.karyawan_id = k.id);

-- Pensiunan contoh
insert into public.pensiunan (nama, departemen, jabatan, masa_kerja, tanggal_pensiun, profil)
select 'Bambang Suryanto', 'PSD1', 'Senior Service Engineer', '32 tahun',
       (current_date + interval '20 days')::date,
       'Bergabung sebagai teknisi muda dan tumbuh menjadi panutan di lapangan. Dikenal sabar membimbing generasi baru Service.'
where not exists (select 1 from public.pensiunan where nama = 'Bambang Suryanto');
insert into public.pensiunan (nama, departemen, jabatan, masa_kerja, tanggal_pensiun, profil)
select 'Sri Wahyuni', 'CSSD', 'Customer Support Supervisor', '28 tahun',
       (current_date - interval '40 days')::date,
       'Wajah ramah di balik banyak penyelesaian kasus pelanggan. Selalu mengutamakan kebersamaan tim.'
where not exists (select 1 from public.pensiunan where nama = 'Sri Wahyuni');

insert into public.pesan_pensiun (pensiunan_id, karyawan_id, isi)
select n.id, k.id, 'Terima kasih atas bimbingannya, Pak. Ilmunya akan kami teruskan.'
from public.pensiunan n join public.karyawan k on k.nama = 'Budi Santoso'
where n.nama = 'Bambang Suryanto'
  and not exists (select 1 from public.pesan_pensiun m where m.pensiunan_id = n.id and m.karyawan_id = k.id);

-- Ide & feedback contoh (anonim)
insert into public.ide (kode, isi, status) values
  ('IDE-DEMO01', 'Usul: tambah sesi sharing lintas departemen sebulan sekali.', 'Baru'),
  ('IDE-DEMO02', 'Mohon waktu SEGER dimajukan sedikit agar tidak bentrok dengan briefing.', 'Dibaca'),
  ('IDE-DEMO03', 'Pojok Sehat sangat membantu, mohon ditambah di lantai lain.', 'Ditindaklanjuti')
on conflict (kode) do nothing;

-- Beberapa ucapan contoh memakai template berbeda
update public.ucapan_ultah set template = 'alat-berat'
where id in (select id from public.ucapan_ultah order by created_at limit 1);
