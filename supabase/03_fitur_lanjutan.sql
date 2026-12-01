-- =====================================================================
-- Fitur lanjutan: Beranda, Galeri Cerita, Ulang Tahun (template kartu),
-- Perpisahan Pensiun, Ide & Feedback Anonim, Dashboard Admin (peserta & ide).
-- Jalankan SETELAH 01_schema.sql. Aman dijalankan ulang.
-- =====================================================================

-- ---------- TABEL ----------
alter table public.ucapan_ultah add column if not exists template text not null default 'klasik';

create table if not exists public.cerita (
  id          uuid primary key default gen_random_uuid(),
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  program_id  text not null references public.program(id),
  isi         text not null check (char_length(isi) between 1 and 600),
  foto        text check (foto is null or (foto like 'data:image/%' and char_length(foto) <= 250000)),
  created_at  timestamptz not null default now()
);
create index if not exists cerita_waktu_idx on public.cerita (created_at desc);

create table if not exists public.cerita_suka (
  cerita_id   uuid not null references public.cerita(id) on delete cascade,
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  primary key (cerita_id, karyawan_id)
);
create table if not exists public.cerita_komentar (
  id          uuid primary key default gen_random_uuid(),
  cerita_id   uuid not null references public.cerita(id) on delete cascade,
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  isi         text not null check (char_length(isi) between 1 and 300),
  created_at  timestamptz not null default now()
);
create index if not exists komentar_cerita_idx on public.cerita_komentar (cerita_id, created_at);

create table if not exists public.pensiunan (
  id              uuid primary key default gen_random_uuid(),
  nama            text not null,
  departemen      text not null,
  jabatan         text,
  masa_kerja      text,
  tanggal_pensiun date not null,
  profil          text not null check (char_length(profil) <= 1000),
  created_at      timestamptz not null default now()
);
create table if not exists public.pesan_pensiun (
  id           uuid primary key default gen_random_uuid(),
  pensiunan_id uuid not null references public.pensiunan(id) on delete cascade,
  karyawan_id  uuid not null references public.karyawan(id) on delete cascade,
  isi          text not null check (char_length(isi) between 1 and 500),
  created_at   timestamptz not null default now()
);
create index if not exists pesan_pensiun_idx on public.pesan_pensiun (pensiunan_id, created_at);

-- Ide & Feedback ANONIM: tabel ini sengaja TIDAK punya kolom karyawan. Waktu dibulatkan ke jam.
create table if not exists public.ide (
  id         uuid primary key default gen_random_uuid(),
  kode       text not null unique,
  isi        text not null check (char_length(isi) between 5 and 1000),
  status     text not null default 'Baru' check (status in ('Baru','Dibaca','Ditindaklanjuti','Selesai')),
  created_at timestamptz not null default date_trunc('hour', now())
);

alter table public.cerita          enable row level security;
alter table public.cerita_suka     enable row level security;
alter table public.cerita_komentar enable row level security;
alter table public.pensiunan       enable row level security;
alter table public.pesan_pensiun   enable row level security;
alter table public.ide             enable row level security;

-- ---------- BERANDA ----------
create or replace function public.ulang_tahun_bulan(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', k.id, 'nama', k.nama, 'departemen', k.departemen,
      'hari', extract(day from k.tanggal_lahir)::int, 'ddmm', to_char(k.tanggal_lahir, 'DD/MM'),
      'hari_ini', to_char(k.tanggal_lahir, 'MMDD') = to_char(v_hari, 'MMDD'),
      'saya', k.id = v_id)
      order by extract(day from k.tanggal_lahir), k.nama)
    from karyawan k
    where not k.is_admin and extract(month from k.tanggal_lahir) = extract(month from v_hari)), '[]'::jsonb);
end $$;

create or replace function public.beranda_data(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := public._kid(p_token);
  v_awal timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  v_awal_d date := date_trunc('month', now() at time zone 'Asia/Jakarta')::date;
begin
  return jsonb_build_object(
    'cerita_bulan_ini', (select count(*) from cerita where created_at >= v_awal),
    'checkin_saya_bulan_ini', (select count(*) from checkin_harian where karyawan_id = v_id and tanggal >= v_awal_d),
    'cerita_teratas', (
      select jsonb_build_object('id', c.id, 'nama', k.nama, 'program', p.nama, 'isi', c.isi,
                                'suka', (select count(*) from cerita_suka s where s.cerita_id = c.id))
      from cerita c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
      where c.created_at >= v_awal
      order by (select count(*) from cerita_suka s where s.cerita_id = c.id) desc, c.created_at desc limit 1));
end $$;

-- ---------- GALERI CERITA ----------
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
        'komentar', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nama', kk.nama, 'isi', m.isi, 'created_at', m.created_at) order by m.created_at)
                              from cerita_komentar m join karyawan kk on kk.id = m.karyawan_id where m.cerita_id = c.id), '[]'::jsonb)
      ) as x
      from cerita c join karyawan k on k.id = c.karyawan_id join program p on p.id = c.program_id
      where p_program is null or c.program_id = p_program
      order by c.created_at desc limit 40) s), '[]'::jsonb);
end $$;

create or replace function public.cerita_tambah(p_token uuid, p_program text, p_isi text, p_foto text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_isi text := trim(coalesce(p_isi, ''));
begin
  if not exists (select 1 from program where id = p_program) then raise exception 'Pilih program yang valid.'; end if;
  if v_isi = '' or char_length(v_isi) > 600 then raise exception 'Cerita harus 1 sampai 600 karakter.'; end if;
  if p_foto is not null and (p_foto not like 'data:image/%' or char_length(p_foto) > 250000) then
    raise exception 'Foto terlalu besar atau formatnya tidak didukung.';
  end if;
  if (select count(*) from cerita where karyawan_id = v_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Batas 10 cerita per hari tercapai.';
  end if;
  insert into cerita (karyawan_id, program_id, isi, foto) values (v_id, p_program, v_isi, nullif(p_foto, ''));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.cerita_toggle_suka(p_token uuid, p_cerita uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_on boolean;
begin
  if not exists (select 1 from cerita where id = p_cerita) then raise exception 'Cerita tidak ditemukan.'; end if;
  if exists (select 1 from cerita_suka where cerita_id = p_cerita and karyawan_id = v_id) then
    delete from cerita_suka where cerita_id = p_cerita and karyawan_id = v_id; v_on := false;
  else
    insert into cerita_suka (cerita_id, karyawan_id) values (p_cerita, v_id); v_on := true;
  end if;
  return jsonb_build_object('saya_suka', v_on, 'suka', (select count(*) from cerita_suka where cerita_id = p_cerita));
end $$;

create or replace function public.cerita_komentar_tambah(p_token uuid, p_cerita uuid, p_isi text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_isi text := trim(coalesce(p_isi, ''));
begin
  if not exists (select 1 from cerita where id = p_cerita) then raise exception 'Cerita tidak ditemukan.'; end if;
  if v_isi = '' or char_length(v_isi) > 300 then raise exception 'Komentar harus 1 sampai 300 karakter.'; end if;
  if (select count(*) from cerita_komentar where karyawan_id = v_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Terlalu banyak komentar dalam satu jam.';
  end if;
  insert into cerita_komentar (cerita_id, karyawan_id, isi) values (p_cerita, v_id, v_isi);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.cerita_hapus(p_token uuid, p_cerita uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  delete from cerita where id = p_cerita
    and (karyawan_id = v_id or exists (select 1 from karyawan where id = v_id and is_admin));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- UCAPAN ULANG TAHUN (dengan template kartu) ----------
-- Tanda tangan fungsi berubah (tambah p_template), jadi versi lama dihapus.
drop function if exists public.kirim_ucapan(uuid, uuid, text);
create or replace function public.kirim_ucapan(p_token uuid, p_penerima uuid, p_pesan text, p_template text default 'klasik') returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_pesan text := trim(coalesce(p_pesan, ''));
begin
  if v_pesan = '' or char_length(v_pesan) > 500 then raise exception 'Ucapan harus 1 sampai 500 karakter.'; end if;
  if p_template not in ('klasik','alat-berat','garis','semangat') then raise exception 'Template kartu tidak dikenal.'; end if;
  if p_penerima = v_id then raise exception 'Tidak bisa mengirim ucapan ke diri sendiri.'; end if;
  if not exists (select 1 from karyawan where id = p_penerima) then raise exception 'Penerima tidak ditemukan.'; end if;
  if (select count(*) from ucapan_ultah where pengirim_id = v_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Terlalu banyak ucapan dalam satu jam. Coba lagi nanti.';
  end if;
  insert into ucapan_ultah (pengirim_id, penerima_id, pesan, template) values (v_id, p_penerima, v_pesan, p_template);
  begin
    perform realtime.send(jsonb_build_object('tipe', 'ucapan'), 'baru', 'inbox:' || p_penerima::text, false);
  exception when others then null;
  end;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.inbox(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  return coalesce((
    select jsonb_agg(x order by (x->>'created_at') desc) from (
      select jsonb_build_object('id', u.id, 'pesan', u.pesan, 'dibaca', u.dibaca, 'created_at', u.created_at,
                                'template', u.template, 'pengirim_nama', p.nama, 'pengirim_dept', p.departemen) as x
      from ucapan_ultah u join karyawan p on p.id = u.pengirim_id
      where u.penerima_id = v_id order by u.created_at desc limit 100) s), '[]'::jsonb);
end $$;

-- ---------- PERPISAHAN KARYAWAN PENSIUN ----------
create or replace function public.pensiun_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'nama', n.nama, 'departemen', n.departemen, 'jabatan', n.jabatan, 'masa_kerja', n.masa_kerja,
      'tanggal_pensiun', n.tanggal_pensiun, 'profil', n.profil,
      'pesan', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nama', k.nama, 'departemen', k.departemen, 'isi', m.isi, 'created_at', m.created_at) order by m.created_at)
                         from pesan_pensiun m join karyawan k on k.id = m.karyawan_id where m.pensiunan_id = n.id), '[]'::jsonb))
      order by n.tanggal_pensiun desc)
    from pensiunan n), '[]'::jsonb);
end $$;

create or replace function public.pesan_pensiun_tambah(p_token uuid, p_pensiunan uuid, p_isi text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_isi text := trim(coalesce(p_isi, ''));
begin
  if not exists (select 1 from pensiunan where id = p_pensiunan) then raise exception 'Data pensiunan tidak ditemukan.'; end if;
  if v_isi = '' or char_length(v_isi) > 500 then raise exception 'Pesan harus 1 sampai 500 karakter.'; end if;
  if (select count(*) from pesan_pensiun where karyawan_id = v_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Terlalu banyak pesan dalam satu jam.';
  end if;
  insert into pesan_pensiun (pensiunan_id, karyawan_id, isi) values (p_pensiunan, v_id, v_isi);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_pensiun_tambah(p_token uuid, p_nama text, p_dept text, p_jabatan text, p_masa text, p_tgl date, p_profil text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  if trim(coalesce(p_nama, '')) = '' or trim(coalesce(p_profil, '')) = '' or p_tgl is null then
    raise exception 'Nama, tanggal pensiun, dan profil singkat wajib diisi.';
  end if;
  insert into pensiunan (nama, departemen, jabatan, masa_kerja, tanggal_pensiun, profil)
  values (trim(p_nama), coalesce(nullif(trim(p_dept), ''), '-'), nullif(trim(p_jabatan), ''), nullif(trim(p_masa), ''), p_tgl, left(trim(p_profil), 1000));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- IDE & FEEDBACK ANONIM ----------
-- Token hanya dipakai untuk memastikan pengirim adalah karyawan; identitas TIDAK disimpan.
create or replace function public.ide_kirim(p_token uuid, p_isi text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_isi text := trim(coalesce(p_isi, '')); v_kode text;
begin
  perform public._kid(p_token);
  if char_length(v_isi) < 5 or char_length(v_isi) > 1000 then raise exception 'Tulis 5 sampai 1000 karakter.'; end if;
  if (select count(*) from ide where created_at >= date_trunc('hour', now())) >= 50 then
    raise exception 'Kotak ide sedang penuh. Coba lagi satu jam lagi.';
  end if;
  v_kode := 'IDE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into ide (kode, isi) values (v_kode, v_isi);
  return jsonb_build_object('kode', v_kode);
end $$;

create or replace function public.ide_status(p_token uuid, p_kode text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._kid(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('kode', i.kode, 'status', i.status, 'created_at', i.created_at, 'isi', i.isi) order by i.created_at desc)
                   from ide i where i.kode = any (p_kode[1:50])), '[]'::jsonb);
end $$;

create or replace function public.admin_ide_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('kode', kode, 'isi', isi, 'status', status, 'created_at', created_at) order by created_at desc, kode)
                   from ide), '[]'::jsonb);
end $$;

create or replace function public.admin_ide_status(p_token uuid, p_kode text, p_status text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  if p_status not in ('Baru','Dibaca','Ditindaklanjuti','Selesai') then raise exception 'Status tidak valid.'; end if;
  update ide set status = p_status where kode = p_kode;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- DASHBOARD ADMIN: daftar nama peserta per program ----------
create or replace function public.admin_peserta(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object('program_id', p.id, 'program', p.nama, 'kategori', p.kategori, 'nama', k.nama, 'departemen', k.departemen)
                     order by p.nama, k.departemen, k.nama)
    from program_ikut i join program p on p.id = i.program_id join karyawan k on k.id = i.karyawan_id), '[]'::jsonb);
end $$;

-- ---------- IZIN ----------
grant execute on function
  public.ulang_tahun_bulan(uuid), public.beranda_data(uuid),
  public.cerita_list(uuid, text), public.cerita_tambah(uuid, text, text, text), public.cerita_toggle_suka(uuid, uuid),
  public.cerita_komentar_tambah(uuid, uuid, text), public.cerita_hapus(uuid, uuid),
  public.kirim_ucapan(uuid, uuid, text, text), public.inbox(uuid),
  public.pensiun_list(uuid), public.pesan_pensiun_tambah(uuid, uuid, text), public.admin_pensiun_tambah(uuid, text, text, text, text, date, text),
  public.ide_kirim(uuid, text), public.ide_status(uuid, text[]), public.admin_ide_list(uuid), public.admin_ide_status(uuid, text, text),
  public.admin_peserta(uuid)
to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
