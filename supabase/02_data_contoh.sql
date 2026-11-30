-- =====================================================================
-- Data contoh (dummy) agar aplikasi langsung bisa diuji.
-- Jalankan SETELAH 01_schema.sql. Aman dijalankan ulang.
-- Cara masuk untuk uji coba (Nama + Tanggal Lahir):
--   Admin     : Admin Harmonisasi        01/01/2026
--   Karyawan  : Zamzam Kholidatuzzahra   18/05/2001
--                Siti Rahmawati          22/07/1995
--                Andi Pratama            10/11/1990
-- =====================================================================
insert into public.program (id, nama, kategori) values
  ('service-day','Service Day','Annually'),
  ('sambung-rasa','Sambung Rasa','Monthly'),
  ('bipartit','Bipartit','Monthly'),
  ('seger','SEGER','Daily'),
  ('wisla','WISLA','Daily'),
  ('shabugi','SHABUGI','Daily'),
  ('sergab','SERGAB','Daily'),
  ('cermat','CERMAT','Daily'),
  ('pojok-sehat','Pojok Sehat','Advance'),
  ('monitoring-unfit','Monitoring Karyawan Unfit','Advance'),
  ('reminder','Reminder','Advance'),
  ('keakraban','Aktivitas Keakraban','Advance'),
  ('wb-olahraga','WB-Olahraga Sore','Advance'),
  ('pu-cerita','PU Punya Cerita','Advance'),
  ('tshirt','T-Shirt Wear','Advance'),
  ('solidaritas','Solidaritas Service Division','Advance'),
  ('perpisahan','Perpisahan Karyawan Pensiun','Advance'),
  ('ulang-tahun','Karyawan Ulang Tahun','Advance'),
  ('service-fresh','Service Fresh','Advance')
on conflict (id) do update set nama = excluded.nama, kategori = excluded.kategori;

insert into public.karyawan (nama, departemen, tanggal_lahir, is_admin) values
  ('Admin Harmonisasi', 'PSD1',      date '2026-01-01', true),
  ('Zamzam Kholidatuzzahra','PSD4',  date '2001-05-18', false),
  ('Siti Rahmawati',    'CSSD',      date '1995-07-22', false),
  ('Andi Pratama',      'FWSD',      date '1990-11-10', false),
  ('Dewi Lestari',      'PSD2',      date '1993-05-05', false),
  ('Rudi Hartono',      'PSD3',      date '1988-09-30', false),
  ('Maya Anggraini',    'OPREX',     date '1996-12-12', false),
  ('Fajar Nugroho',     'SSMD',      date '1991-02-18', false),
  ('Intan Permata',     'PSCD',      date '1994-08-08', false),
  ('Hendra Wijaya',     'TD CORPU',  date '1987-04-25', false),
  ('Lina Marlina',      'BCSPPD',    date '1992-10-03', false),
  ('Yoga Saputra',      'PSD4',      date '1997-06-14', false),
  ('Nadia Putri',       'CCCD',      date '1995-01-27', false),
  -- Dua rekan dengan ulang tahun HARI INI dan bulan ini (tanggal lahir dihitung otomatis)
  ('Rina Kartika',      'PSPD',      (current_date - interval '30 years')::date, false),
  ('Tono Setiawan',     'PSD BLP',   (current_date + interval '5 days' - interval '28 years')::date, false)
on conflict do nothing;

-- Pendaftaran program contoh
insert into public.program_ikut (karyawan_id, program_id)
select k.id, p.id
from public.karyawan k
join public.program p on p.id in ('service-day','sambung-rasa','seger','wisla','shabugi','sergab','cermat','ulang-tahun')
where not k.is_admin and random() < 0.75
on conflict do nothing;

insert into public.program_ikut (karyawan_id, program_id)
select k.id, p.id from public.karyawan k
join public.program p on p.id in ('service-day','seger','cermat','ulang-tahun')
where k.nama = 'Budi Santoso'
on conflict do nothing;

-- Check-in program harian 4 minggu terakhir (Senin=SEGER ... Jumat=CERMAT)
insert into public.checkin_harian (karyawan_id, program_id, tanggal)
select k.id, m.pid, d::date
from public.karyawan k
cross join generate_series(current_date - 27, current_date, interval '1 day') d
join (values (1,'seger'),(2,'wisla'),(3,'shabugi'),(4,'sergab'),(5,'cermat')) m(dow, pid)
  on extract(isodow from d) = m.dow
where not k.is_admin and random() < 0.7
on conflict do nothing;

-- Beberapa ucapan ulang tahun contoh
insert into public.ucapan_ultah (pengirim_id, penerima_id, pesan, dibaca)
select a.id, b.id, 'Selamat ulang tahun! Semoga sehat, bahagia, dan sukses selalu.', false
from public.karyawan a, public.karyawan b
where a.nama = 'Siti Rahmawati' and b.nama = 'Budi Santoso'
  and not exists (select 1 from public.ucapan_ultah u where u.pengirim_id = a.id and u.penerima_id = b.id);

insert into public.ucapan_ultah (pengirim_id, penerima_id, pesan, dibaca)
select a.id, b.id, 'Happy birthday, Bud! Panjang umur dan makin semangat bareng tim Service.', false
from public.karyawan a, public.karyawan b
where a.nama = 'Andi Pratama' and b.nama = 'Budi Santoso'
  and not exists (select 1 from public.ucapan_ultah u where u.pengirim_id = a.id and u.penerima_id = b.id);







