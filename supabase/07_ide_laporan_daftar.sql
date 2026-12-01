-- =====================================================================
-- Tahap 4: Daftar akun mandiri, Ikuti per event, Ide opsional, Laporan kustom,
-- Pensiun H-30..H+30, hapus komentar oleh admin.
-- Jalankan SETELAH 01, 03, 05. Aman dijalankan ulang.
-- =====================================================================

-- ---------- IKUTI PER EVENT (menggantikan ikuti per program dan check-in) ----------
create table if not exists public.event_ikut (
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  jadwal_id   uuid not null references public.jadwal_event(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (karyawan_id, jadwal_id)
);
alter table public.event_ikut enable row level security;

create or replace function public.toggle_ikut_event(p_token uuid, p_jadwal uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_tgl date; v_on boolean;
begin
  select tanggal into v_tgl from jadwal_event where id = p_jadwal;
  if v_tgl is null then raise exception 'Event tidak ditemukan.'; end if;
  if v_tgl < (now() at time zone 'Asia/Jakarta')::date then raise exception 'Event ini sudah lewat.'; end if;
  if exists (select 1 from event_ikut where karyawan_id = v_id and jadwal_id = p_jadwal) then
    delete from event_ikut where karyawan_id = v_id and jadwal_id = p_jadwal; v_on := false;
  else
    insert into event_ikut (karyawan_id, jadwal_id) values (v_id, p_jadwal); v_on := true;
  end if;
  return jsonb_build_object('joined', v_on, 'jumlah', (select count(*) from event_ikut where jadwal_id = p_jadwal));
end $$;

-- Jadwal + jumlah peserta + apakah saya ikut
create or replace function public.jadwal_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_awal date := date_trunc('year', (now() at time zone 'Asia/Jakarta')::date)::date;
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', j.id, 'program_id', j.program_id, 'program', p.nama, 'kategori', p.kategori,
                                        'tanggal', j.tanggal, 'keterangan', j.keterangan,
                                        'jumlah_peserta', (select count(*) from event_ikut e where e.jadwal_id = j.id),
                                        'saya_ikut', exists (select 1 from event_ikut e where e.jadwal_id = j.id and e.karyawan_id = v_id))
                     order by j.tanggal, p.nama)
    from jadwal_event j join program p on p.id = j.program_id
    where j.tanggal >= v_awal and j.tanggal < v_awal + interval '2 years'), '[]'::jsonb);
end $$;

-- Profil: jumlah program = program berbeda dari event yang diikuti
create or replace function public.profil(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  return (
    select jsonb_build_object(
      'id', k.id, 'nama', k.nama, 'departemen', k.departemen,
      'tanggal_lahir', k.tanggal_lahir, 'is_admin', k.is_admin,
      'jumlah_program', (select count(distinct j.program_id) from event_ikut e join jadwal_event j on j.id = e.jadwal_id where e.karyawan_id = k.id),
      'jumlah_event', (select count(*) from event_ikut where karyawan_id = k.id),
      'program_ids', coalesce((select jsonb_agg(distinct j.program_id) from event_ikut e join jadwal_event j on j.id = e.jadwal_id where e.karyawan_id = k.id), '[]'::jsonb),
      'event_ids', coalesce((select jsonb_agg(jadwal_id) from event_ikut where karyawan_id = k.id), '[]'::jsonb),
      'belum_dibaca', (select count(*) from ucapan_ultah where penerima_id = k.id and not dibaca)
    ) from karyawan k where k.id = v_id);
end $$;

create or replace function public.beranda_data(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := public._kid(p_token);
  v_awal timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  return jsonb_build_object(
    'cerita_bulan_ini', (select count(*) from cerita where created_at >= v_awal),
    'event_saya_mendatang', (select count(*) from event_ikut e join jadwal_event j on j.id = e.jadwal_id where e.karyawan_id = v_id and j.tanggal >= v_hari),
    'cerita_teratas', (
      select jsonb_build_object('id', c.id, 'nama', k.nama, 'program', p.nama, 'isi', c.isi,
                                'suka', (select count(*) from cerita_suka s where s.cerita_id = c.id))
      from cerita c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
      where c.created_at >= v_awal
      order by (select count(*) from cerita_suka s where s.cerita_id = c.id) desc, c.created_at desc limit 1));
end $$;

-- ---------- DAFTAR AKUN MANDIRI ----------
-- Departemen diisi '-' (belum diisi); karyawan melengkapinya sendiri lewat ubah_departemen.
create or replace function public.daftar_karyawan(p_nama text, p_tgl date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_nama text := regexp_replace(trim(coalesce(p_nama, '')), '\s+', ' ', 'g');
  v_kunci text; v_id uuid; t uuid;
begin
  v_kunci := lower(v_nama);
  if char_length(v_nama) < 3 or char_length(v_nama) > 100 then
    return jsonb_build_object('ok', false, 'pesan', 'Isi nama lengkap (3 sampai 100 karakter).');
  end if;
  if p_tgl is null or p_tgl < date '1900-01-01' or p_tgl > current_date then
    return jsonb_build_object('ok', false, 'pesan', 'Tanggal lahir tidak valid.');
  end if;
  delete from login_gagal where waktu < now() - interval '1 day';
  if (select count(*) from login_gagal where kunci = v_kunci and waktu > now() - interval '10 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'pesan', 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.');
  end if;
  if (select count(*) from login_gagal where kunci = '__daftar__' and waktu > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok', false, 'pesan', 'Pendaftaran sedang ramai. Coba lagi beberapa saat lagi.');
  end if;

  begin
    insert into karyawan (nama, departemen, tanggal_lahir) values (v_nama, '-', p_tgl) returning id into v_id;
  exception when unique_violation then
    insert into login_gagal (kunci) values (v_kunci);
    return jsonb_build_object('ok', false, 'pesan', 'Akun sudah terdaftar. Silakan masuk dengan nama lengkap dan tanggal lahir.');
  end;
  insert into login_gagal (kunci) values ('__daftar__');
  insert into sesi (karyawan_id) values (v_id) returning token into t;
  return jsonb_build_object('ok', true, 'token', t);
end $$;

create or replace function public.ubah_departemen(p_token uuid, p_dept text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_dept text := upper(regexp_replace(trim(coalesce(p_dept, '')), '\s+', ' ', 'g'));
begin
  if not (v_dept = any (array['BCSPPD','BDOBD PSBA','CCCD','CROMD CCRD','CSSD','FWSD','OPREX','PSCD','PSD BLP','PSD1','PSD2','PSD3','PSD4','PSPD','SSMD','TD CORPU'])) then
    raise exception 'Pilih departemen yang valid.';
  end if;
  update karyawan set departemen = v_dept where id = v_id and departemen = '-';
  if not found then raise exception 'Departemen sudah terisi. Hubungi admin untuk mengubahnya.'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- IDE & FEEDBACK: program opsional, anonim opsional ----------
alter table public.ide add column if not exists program_id text references public.program(id) on delete set null;
alter table public.ide add column if not exists pengirim_nama text;
alter table public.ide add column if not exists pengirim_dept text;

drop function if exists public.ide_kirim(uuid, text);
drop function if exists public.ide_status(uuid, text[]);

-- Jika p_anonim = true, identitas pengirim TIDAK disimpan. Jika false, nama dan departemen diambil dari akun (bukan dari input).
create or replace function public.ide_kirim(p_token uuid, p_isi text, p_program text default null, p_anonim boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_isi text := trim(coalesce(p_isi, '')); v_prog text := nullif(trim(coalesce(p_program, '')), '');
        v_nama text; v_dept text; v_kode text;
begin
  if char_length(v_isi) < 5 or char_length(v_isi) > 1000 then raise exception 'Tulis 5 sampai 1000 karakter.'; end if;
  if v_prog is not null and not exists (select 1 from program where id = v_prog) then raise exception 'Program tidak dikenal.'; end if;
  if (select count(*) from ide where created_at >= date_trunc('hour', now())) >= 50 then
    raise exception 'Kotak ide sedang penuh. Coba lagi satu jam lagi.';
  end if;
  if not coalesce(p_anonim, true) then
    select nama, nullif(departemen, '-') into v_nama, v_dept from karyawan where id = v_id;
  end if;
  v_kode := 'IDE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into ide (kode, isi, program_id, pengirim_nama, pengirim_dept) values (v_kode, v_isi, v_prog, v_nama, v_dept);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_ide_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('kode', i.kode, 'isi', i.isi, 'status', i.status, 'created_at', i.created_at,
                                                       'program_id', i.program_id, 'program', p.nama,
                                                       'pengirim_nama', i.pengirim_nama, 'pengirim_dept', i.pengirim_dept)
                                    order by i.created_at desc, i.kode)
                   from ide i left join program p on p.id = i.program_id), '[]'::jsonb);
end $$;

-- ---------- PENSIUN: tampil H-30 sampai H+30 ----------
create or replace function public.pensiun_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_admin boolean; v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select is_admin into v_admin from karyawan where id = v_id;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'nama', n.nama, 'departemen', n.departemen, 'jabatan', n.jabatan, 'masa_kerja', n.masa_kerja,
      'tanggal_pensiun', n.tanggal_pensiun, 'profil', n.profil,
      'tampil', n.tanggal_pensiun between v_hari - 30 and v_hari + 30,
      'tampil_mulai', n.tanggal_pensiun - 30, 'tampil_selesai', n.tanggal_pensiun + 30,
      'pesan', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nama', k.nama, 'departemen', k.departemen, 'isi', m.isi, 'created_at', m.created_at) order by m.created_at)
                         from pesan_pensiun m join karyawan k on k.id = m.karyawan_id where m.pensiunan_id = n.id), '[]'::jsonb))
      order by n.tanggal_pensiun desc)
    from pensiunan n
    where v_admin or n.tanggal_pensiun between v_hari - 30 and v_hari + 30), '[]'::jsonb);
end $$;

create or replace function public.pesan_pensiun_tambah(p_token uuid, p_pensiunan uuid, p_isi text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_isi text := trim(coalesce(p_isi, '')); v_tgl date; v_admin boolean;
        v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select tanggal_pensiun into v_tgl from pensiunan where id = p_pensiunan;
  if v_tgl is null then raise exception 'Data pensiunan tidak ditemukan.'; end if;
  select is_admin into v_admin from karyawan where id = v_id;
  if not v_admin and not (v_tgl between v_hari - 30 and v_hari + 30) then raise exception 'Halaman kenang-kenangan ini sedang tidak dibuka.'; end if;
  if v_isi = '' or char_length(v_isi) > 500 then raise exception 'Pesan harus 1 sampai 500 karakter.'; end if;
  if (select count(*) from pesan_pensiun where karyawan_id = v_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Terlalu banyak pesan dalam satu jam.';
  end if;
  insert into pesan_pensiun (pensiunan_id, karyawan_id, isi) values (p_pensiunan, v_id, v_isi);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_pensiun_hapus(p_token uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  delete from pensiunan where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- ADMIN HAPUS CERITA DAN KOMENTAR ----------
create or replace function public.komentar_hapus(p_token uuid, p_komentar uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  delete from cerita_komentar where id = p_komentar
    and (karyawan_id = v_id or exists (select 1 from karyawan where id = v_id and is_admin));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.cerita_list(p_token uuid, p_program text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  return coalesce((
    select jsonb_agg(x order by (x->>'created_at') desc) from (
      select jsonb_build_object(
        'id', c.id, 'nama', k.nama, 'departemen', k.departemen, 'program_id', c.program_id, 'program', p.nama,
        'isi', c.isi, 'foto', c.foto, 'created_at', c.created_at, 'milik_saya', c.karyawan_id = v_id,
        'suka', (select count(*) from cerita_suka s where s.cerita_id = c.id),
        'saya_suka', exists (select 1 from cerita_suka s where s.cerita_id = c.id and s.karyawan_id = v_id),
        'komentar', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nama', kk.nama, 'isi', m.isi, 'created_at', m.created_at, 'milik_saya', m.karyawan_id = v_id) order by m.created_at)
                              from cerita_komentar m join karyawan kk on kk.id = m.karyawan_id where m.cerita_id = c.id), '[]'::jsonb)
      ) as x
      from cerita c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
      where p_program is null or c.program_id = p_program
      order by c.created_at desc limit 40) s), '[]'::jsonb);
end $$;

-- ---------- DASHBOARD ADMIN: peserta berbasis event ----------
create or replace function public.admin_peserta(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object('program_id', p.id, 'program', p.nama, 'kategori', p.kategori, 'tanggal', j.tanggal,
                                        'nama', k.nama, 'departemen', k.departemen) order by p.nama, j.tanggal, k.departemen, k.nama)
    from event_ikut e join jadwal_event j on j.id = e.jadwal_id join program p on p.id = j.program_id join karyawan k on k.id = e.karyawan_id), '[]'::jsonb);
end $$;

create or replace function public.admin_data(p_token uuid, p_minggu int default 8) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_ini date := date_trunc('week', (now() at time zone 'Asia/Jakarta')::date)::date;
  v_awal date := date_trunc('week', (now() at time zone 'Asia/Jakarta')::date)::date - ((greatest(1, least(coalesce(p_minggu, 8), 26)) - 1) * 7);
begin
  perform public._admin(p_token);
  return jsonb_build_object(
    'minggu', (select jsonb_agg(d::date order by d) from generate_series(v_awal, v_ini, interval '7 days') d),
    'rekap_mingguan', coalesce((
      select jsonb_agg(jsonb_build_object('minggu', w, 'departemen', dep, 'jumlah_program', jp, 'total_checkin', tc, 'karyawan_aktif', ka))
      from (
        select date_trunc('week', c.tanggal)::date w, k.departemen dep,
               count(distinct c.program_id) jp, count(*) tc, count(distinct c.karyawan_id) ka
        from checkin_harian c join karyawan k on k.id = c.karyawan_id
        where c.tanggal >= v_awal group by 1, 2) s), '[]'::jsonb),
    'rincian_program', coalesce((
      select jsonb_agg(jsonb_build_object('minggu', w, 'departemen', dep, 'program_id', pid, 'program', pn, 'total_checkin', tc, 'karyawan_aktif', ka))
      from (
        select date_trunc('week', c.tanggal)::date w, k.departemen dep, c.program_id pid, p.nama pn,
               count(*) tc, count(distinct c.karyawan_id) ka
        from checkin_harian c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
        where c.tanggal >= v_awal group by 1, 2, 3, 4) s), '[]'::jsonb),
    'peserta_program', coalesce((
      select jsonb_agg(jsonb_build_object('program_id', p.id, 'program', p.nama, 'kategori', p.kategori,
        'jumlah_peserta', (select count(distinct e.karyawan_id) from event_ikut e join jadwal_event j on j.id = e.jadwal_id where j.program_id = p.id)))
      from program p), '[]'::jsonb),
    'peserta_departemen', coalesce((
      select jsonb_agg(jsonb_build_object('departemen', dep, 'jumlah_karyawan', jk, 'jumlah_pendaftaran', jd))
      from (select k.departemen dep, count(distinct k.id) jk, count(e.jadwal_id) jd
            from karyawan k left join event_ikut e on e.karyawan_id = k.id
            where not k.is_admin group by 1) s), '[]'::jsonb),
    'kpi', jsonb_build_object(
      'total_karyawan', (select count(*) from karyawan where not is_admin),
      'total_pendaftaran', (select count(*) from event_ikut),
      'checkin_minggu_ini', (select count(*) from checkin_harian where tanggal >= v_ini),
      'dept_aktif_minggu_ini', (select count(distinct k.departemen) from checkin_harian c join karyawan k on k.id = c.karyawan_id where c.tanggal >= v_ini),
      'total_ucapan', (select count(*) from ucapan_ultah)),
    'hari_ini', v_hari
  );
end $$;

-- ---------- LAPORAN KUSTOM ----------
create table if not exists public.laporan_admin (
  id          uuid primary key default gen_random_uuid(),
  judul       text not null check (char_length(judul) between 1 and 100),
  konfigurasi jsonb not null,
  dibuat_oleh uuid references public.karyawan(id) on delete set null,
  created_at  timestamptz not null default now()
);
alter table public.laporan_admin enable row level security;

create or replace function public.admin_laporan_simpan(p_token uuid, p_judul text, p_konfigurasi jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._admin(p_token); v_id uuid;
begin
  if trim(coalesce(p_judul, '')) = '' or char_length(trim(p_judul)) > 100 then raise exception 'Judul laporan wajib diisi (maks 100 karakter).'; end if;
  if p_konfigurasi is null or jsonb_typeof(p_konfigurasi) <> 'object' or length(p_konfigurasi::text) > 5000 then raise exception 'Konfigurasi laporan tidak valid.'; end if;
  if (select count(*) from laporan_admin) >= 100 then raise exception 'Maksimal 100 laporan tersimpan.'; end if;
  insert into laporan_admin (judul, konfigurasi, dibuat_oleh) values (trim(p_judul), p_konfigurasi, v_admin) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.admin_laporan_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'judul', judul, 'konfigurasi', konfigurasi, 'created_at', created_at) order by created_at) from laporan_admin), '[]'::jsonb);
end $$;

create or replace function public.admin_laporan_hapus(p_token uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  delete from laporan_admin where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Data mentah per sumber dengan filter tanggal/departemen/program. Maks 50.000 baris.
create or replace function public.admin_laporan(p_token uuid, p_sumber text, p_dari date default null, p_sampai date default null,
                                                p_dept text default null, p_program text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_max constant int := 50000; v_n int;
begin
  perform public._admin(p_token);
  p_dept := nullif(p_dept, ''); p_program := nullif(p_program, '');

  if p_sumber = 'checkin' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v from (
      select jsonb_build_object('tanggal', c.tanggal, 'bulan', to_char(c.tanggal, 'YYYY-MM'), 'minggu_mulai', date_trunc('week', c.tanggal)::date,
             'nama', k.nama, 'departemen', k.departemen, 'tanggal_lahir', k.tanggal_lahir, 'program', p.nama, 'kategori', p.kategori) x
      from checkin_harian c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
      where (p_dari is null or c.tanggal >= p_dari) and (p_sampai is null or c.tanggal <= p_sampai)
        and (p_dept is null or k.departemen = p_dept) and (p_program is null or c.program_id = p_program)
      order by c.tanggal desc, k.nama limit v_max + 1) s;

  elsif p_sumber = 'pendaftaran' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v from (
      select jsonb_build_object('tanggal', j.tanggal, 'bulan', to_char(j.tanggal, 'YYYY-MM'),
             'tanggal_daftar', (e.created_at at time zone 'Asia/Jakarta')::date,
             'nama', k.nama, 'departemen', k.departemen, 'tanggal_lahir', k.tanggal_lahir, 'program', p.nama, 'kategori', p.kategori,
             'keterangan', j.keterangan) x
      from event_ikut e join jadwal_event j on j.id = e.jadwal_id join program p on p.id = j.program_id join karyawan k on k.id = e.karyawan_id
      where (p_dari is null or j.tanggal >= p_dari) and (p_sampai is null or j.tanggal <= p_sampai)
        and (p_dept is null or k.departemen = p_dept) and (p_program is null or j.program_id = p_program)
      order by j.tanggal desc, p.nama, k.nama limit v_max + 1) s;

  elsif p_sumber = 'karyawan' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v from (
      select jsonb_build_object('nama', k.nama, 'departemen', k.departemen, 'tanggal_lahir', k.tanggal_lahir,
             'bulan_lahir', to_char(k.tanggal_lahir, 'MM'),
             'peran', case when k.is_admin then 'Admin' else 'Karyawan' end,
             'jumlah_event', (select count(*) from event_ikut e join jadwal_event j on j.id = e.jadwal_id
                              where e.karyawan_id = k.id and (p_dari is null or j.tanggal >= p_dari) and (p_sampai is null or j.tanggal <= p_sampai)),
             'jumlah_checkin', (select count(*) from checkin_harian c where c.karyawan_id = k.id
                                and (p_dari is null or c.tanggal >= p_dari) and (p_sampai is null or c.tanggal <= p_sampai)),
             'jumlah_cerita', (select count(*) from cerita c where c.karyawan_id = k.id)) x
      from karyawan k
      where (p_dept is null or k.departemen = p_dept)
      order by k.nama limit v_max + 1) s;

  elsif p_sumber = 'cerita' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v from (
      select jsonb_build_object('tanggal', (c.created_at at time zone 'Asia/Jakarta')::date, 'bulan', to_char(c.created_at at time zone 'Asia/Jakarta', 'YYYY-MM'),
             'nama', k.nama, 'departemen', k.departemen, 'program', p.nama, 'kategori', p.kategori, 'isi', c.isi,
             'jumlah_suka', (select count(*) from cerita_suka s where s.cerita_id = c.id),
             'jumlah_komentar', (select count(*) from cerita_komentar m where m.cerita_id = c.id)) x
      from cerita c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
      where (p_dari is null or (c.created_at at time zone 'Asia/Jakarta')::date >= p_dari) and (p_sampai is null or (c.created_at at time zone 'Asia/Jakarta')::date <= p_sampai)
        and (p_dept is null or k.departemen = p_dept) and (p_program is null or c.program_id = p_program)
      order by c.created_at desc limit v_max + 1) s;

  elsif p_sumber = 'ide' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v from (
      select jsonb_build_object('tanggal', i.created_at::date, 'bulan', to_char(i.created_at, 'YYYY-MM'),
             'program', coalesce(p.nama, 'Tanpa program'), 'kategori', coalesce(p.kategori, '-'),
             'pengirim', coalesce(i.pengirim_nama, 'Anonim'), 'departemen', coalesce(i.pengirim_dept, '-'),
             'status', i.status, 'kode', i.kode, 'isi', i.isi) x
      from ide i left join program p on p.id = i.program_id
      where (p_dari is null or i.created_at::date >= p_dari) and (p_sampai is null or i.created_at::date <= p_sampai)
        and (p_dept is null or i.pengirim_dept = p_dept) and (p_program is null or i.program_id = p_program)
      order by i.created_at desc, i.kode limit v_max + 1) s;

  elsif p_sumber = 'jadwal' then
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v from (
      select jsonb_build_object('tanggal', j.tanggal, 'bulan', to_char(j.tanggal, 'YYYY-MM'), 'program', p.nama, 'kategori', p.kategori,
             'keterangan', coalesce(j.keterangan, ''),
             'jumlah_peserta', (select count(*) from event_ikut e where e.jadwal_id = j.id)) x
      from jadwal_event j join program p on p.id = j.program_id
      where (p_dari is null or j.tanggal >= p_dari) and (p_sampai is null or j.tanggal <= p_sampai) and (p_program is null or j.program_id = p_program)
      order by j.tanggal, p.nama limit v_max + 1) s;
  else
    raise exception 'Sumber data tidak dikenal.';
  end if;

  v_n := jsonb_array_length(v);
  if v_n > v_max then v := v - (v_n - 1); end if;
  return jsonb_build_object('baris', v, 'terpotong', v_n > v_max);
end $$;

-- ---------- IZIN ----------
grant execute on function
  public.toggle_ikut_event(uuid, uuid), public.jadwal_list(uuid), public.profil(uuid), public.beranda_data(uuid),
  public.daftar_karyawan(text, date), public.ubah_departemen(uuid, text),
  public.ide_kirim(uuid, text, text, boolean), public.admin_ide_list(uuid),
  public.pensiun_list(uuid), public.pesan_pensiun_tambah(uuid, uuid, text), public.admin_pensiun_hapus(uuid, uuid),
  public.komentar_hapus(uuid, uuid), public.cerita_list(uuid, text),
  public.admin_peserta(uuid), public.admin_data(uuid, int),
  public.admin_laporan_simpan(uuid, text, jsonb), public.admin_laporan_list(uuid), public.admin_laporan_hapus(uuid, uuid),
  public.admin_laporan(uuid, text, date, date, text, text)
to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
