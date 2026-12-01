-- =====================================================================
-- Jadwal Event (banyak tanggal per program) + Impor Karyawan via CSV + penanda data contoh.
-- Jalankan SETELAH 01 dan 03. Aman dijalankan ulang.
-- =====================================================================

-- ---------- TABEL ----------
create table if not exists public.jadwal_event (
  id         uuid primary key default gen_random_uuid(),
  program_id text not null references public.program(id) on delete cascade,
  tanggal    date not null,
  keterangan text check (keterangan is null or char_length(keterangan) <= 200),
  created_at timestamptz not null default now(),
  unique (program_id, tanggal)
);
create index if not exists jadwal_tanggal_idx on public.jadwal_event (tanggal);
alter table public.jadwal_event enable row level security;

-- Penanda data contoh, supaya bisa dihapus sekali klik dari Dashboard Admin.
alter table public.karyawan add column if not exists contoh boolean not null default false;
update public.karyawan set contoh = true
 where (nama, tanggal_lahir) in (
   ('Admin Harmonisasi', date '1990-01-01'), ('Budi Santoso', date '1992-03-15'), ('Siti Rahmawati', date '1995-07-22'),
   ('Andi Pratama', date '1990-11-10'), ('Dewi Lestari', date '1993-05-05'), ('Rudi Hartono', date '1988-09-30'),
   ('Maya Anggraini', date '1996-12-12'), ('Fajar Nugroho', date '1991-02-18'), ('Intan Permata', date '1994-08-08'),
   ('Hendra Wijaya', date '1987-04-25'), ('Lina Marlina', date '1992-10-03'), ('Yoga Saputra', date '1997-06-14'),
   ('Nadia Putri', date '1995-01-27'))
    or nama in ('Rina Kartika', 'Tono Setiawan', 'Wulan Sari', 'Eko Prasetyo');

-- ---------- JADWAL EVENT ----------
create or replace function public.jadwal_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_awal date := date_trunc('year', (now() at time zone 'Asia/Jakarta')::date)::date;
begin
  perform public._kid(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', j.id, 'program_id', j.program_id, 'program', p.nama, 'kategori', p.kategori,
                                        'tanggal', j.tanggal, 'keterangan', j.keterangan) order by j.tanggal, p.nama)
    from jadwal_event j join program p on p.id = j.program_id
    where j.tanggal >= v_awal and j.tanggal < v_awal + interval '2 years'), '[]'::jsonb);
end $$;

create or replace function public.admin_jadwal_tambah(p_token uuid, p_program text, p_tanggal date[], p_ket text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t date; v_tambah int := 0; v_lewat int := 0; v_n int;
begin
  perform public._admin(p_token);
  if not exists (select 1 from program where id = p_program and kategori <> 'Daily') then
    raise exception 'Pilih program non-Daily. Program Daily mengikuti agenda Senin sampai Jumat.';
  end if;
  if p_tanggal is null or coalesce(array_length(p_tanggal, 1), 0) = 0 then raise exception 'Isi minimal satu tanggal.'; end if;
  if array_length(p_tanggal, 1) > 60 then raise exception 'Maksimal 60 tanggal sekali simpan.'; end if;
  foreach t in array p_tanggal loop
    if t is null or t < date '2020-01-01' or t > date '2100-12-31' then raise exception 'Tanggal tidak valid.'; end if;
    insert into jadwal_event (program_id, tanggal, keterangan) values (p_program, t, nullif(trim(coalesce(p_ket, '')), ''))
    on conflict (program_id, tanggal) do nothing;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_tambah := v_tambah + 1; else v_lewat := v_lewat + 1; end if;
  end loop;
  return jsonb_build_object('ditambah', v_tambah, 'dilewati', v_lewat);
end $$;

create or replace function public.admin_jadwal_ubah(p_token uuid, p_id uuid, p_tanggal date, p_ket text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  if p_tanggal is null or p_tanggal < date '2020-01-01' or p_tanggal > date '2100-12-31' then raise exception 'Tanggal tidak valid.'; end if;
  begin
    update jadwal_event set tanggal = p_tanggal, keterangan = nullif(trim(coalesce(p_ket, '')), '') where id = p_id;
  exception when unique_violation then
    raise exception 'Tanggal itu sudah ada untuk program ini.';
  end;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_jadwal_hapus(p_token uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  delete from jadwal_event where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- DATA KARYAWAN ----------
create or replace function public.admin_karyawan_list(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform public._admin(p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nama', nama, 'departemen', departemen,
                    'tanggal_lahir', tanggal_lahir, 'is_admin', is_admin, 'contoh', contoh) order by nama)
                   from karyawan), '[]'::jsonb);
end $$;

-- p_baris: [{nama, departemen, tanggal_lahir 'YYYY-MM-DD', is_admin}] (maks 1000 per kiriman)
-- p_perbarui=false: baris yang sudah ada dilewati. true: departemen dan peran diperbarui.
create or replace function public.admin_karyawan_impor(p_token uuid, p_baris jsonb, p_perbarui boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_admin uuid := public._admin(p_token);
  r jsonb; i int := 0;
  v_nama text; v_dept text; v_tgl date; v_adm boolean; v_id uuid; v_baru boolean;
  v_tambah int := 0; v_ubah int := 0; v_lewat int := 0; v_gagal jsonb := '[]'::jsonb;
  v_depts text[] := array['BCSPPD','BDOBD PSBA','CCCD','CROMD CCRD','CSSD','FWSD','OPREX','PSCD','PSD BLP','PSD1','PSD2','PSD3','PSD4','PSPD','SSMD','TD CORPU'];
begin
  if p_baris is null or jsonb_typeof(p_baris) <> 'array' then raise exception 'Format data tidak valid.'; end if;
  if jsonb_array_length(p_baris) > 1000 then raise exception 'Maksimal 1000 baris per kiriman.'; end if;
  for r in select * from jsonb_array_elements(p_baris) loop
    i := i + 1;
    begin
      v_nama := regexp_replace(trim(coalesce(r->>'nama', '')), '\s+', ' ', 'g');
      v_dept := upper(regexp_replace(trim(coalesce(r->>'departemen', '')), '\s+', ' ', 'g'));
      v_adm  := coalesce((r->>'is_admin')::boolean, false);
      v_tgl  := (r->>'tanggal_lahir')::date;
      if v_nama = '' or char_length(v_nama) > 100 then raise exception 'Nama kosong atau terlalu panjang'; end if;
      if not (v_dept = any (v_depts)) then raise exception 'Departemen "%" tidak dikenal', v_dept; end if;
      if v_tgl is null or v_tgl < date '1900-01-01' or v_tgl > current_date then raise exception 'Tanggal lahir tidak valid'; end if;

      if p_perbarui then
        insert into karyawan (nama, departemen, tanggal_lahir, is_admin) values (v_nama, v_dept, v_tgl, v_adm)
        on conflict ((regexp_replace(lower(trim(nama)), '\s+', ' ', 'g')), tanggal_lahir)
        do update set departemen = excluded.departemen, contoh = false,
                      is_admin = case when karyawan.id = v_admin then karyawan.is_admin else excluded.is_admin end
        returning (xmax = 0) into v_baru;
        if v_baru then v_tambah := v_tambah + 1; else v_ubah := v_ubah + 1; end if;
      else
        v_id := null;
        insert into karyawan (nama, departemen, tanggal_lahir, is_admin) values (v_nama, v_dept, v_tgl, v_adm)
        on conflict ((regexp_replace(lower(trim(nama)), '\s+', ' ', 'g')), tanggal_lahir) do nothing
        returning id into v_id;
        if v_id is null then v_lewat := v_lewat + 1; else v_tambah := v_tambah + 1; end if;
      end if;
    exception when others then
      v_gagal := v_gagal || jsonb_build_object('baris', i,
        'alasan', case when sqlstate in ('22007', '22008', '22P02') then 'Format tanggal atau nilai tidak valid' else sqlerrm end);
    end;
  end loop;
  return jsonb_build_object('ditambah', v_tambah, 'diperbarui', v_ubah, 'dilewati', v_lewat, 'gagal', v_gagal);
end $$;

create or replace function public.admin_karyawan_hapus(p_token uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._admin(p_token);
begin
  if p_id = v_admin then raise exception 'Tidak bisa menghapus akunmu sendiri.'; end if;
  delete from karyawan where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Hapus semua data contoh (karyawan contoh beserta cerita/ucapan/check-in mereka, pensiunan dan ide contoh, jadwal contoh).
-- Akunmu sendiri tidak ikut terhapus.
create or replace function public.admin_hapus_contoh(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_admin uuid := public._admin(p_token); n int; m int;
begin
  delete from karyawan where contoh and id <> v_admin;
  get diagnostics n = row_count;
  delete from pensiunan where nama in ('Bambang Suryanto', 'Sri Wahyuni');
  delete from ide where kode like 'IDE-DEMO%';
  delete from jadwal_event where keterangan like '[Contoh]%';
  get diagnostics m = row_count;
  return jsonb_build_object('karyawan', n, 'jadwal', m);
end $$;

-- ---------- IZIN ----------
grant execute on function
  public.jadwal_list(uuid), public.admin_jadwal_tambah(uuid, text, date[], text), public.admin_jadwal_ubah(uuid, uuid, date, text),
  public.admin_jadwal_hapus(uuid, uuid), public.admin_karyawan_list(uuid), public.admin_karyawan_impor(uuid, jsonb, boolean),
  public.admin_karyawan_hapus(uuid, uuid), public.admin_hapus_contoh(uuid)
to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
