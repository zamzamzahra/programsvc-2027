-- =====================================================================
-- Service Program - Skema Supabase
-- Jalankan di Supabase > SQL Editor > New query > Run (urutan: 01, lalu 02)
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- TABEL ----------
create table if not exists public.karyawan (
  id            uuid primary key default gen_random_uuid(),
  nama          text not null,
  departemen    text not null,
  tanggal_lahir date not null,
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now()
);
-- Nama + tanggal lahir unik; nama dibandingkan tanpa peduli huruf besar/kecil dan spasi ganda.
create unique index if not exists karyawan_login_uniq
  on public.karyawan ((regexp_replace(lower(trim(nama)), '\s+', ' ', 'g')), tanggal_lahir);

create table if not exists public.program (
  id       text primary key,
  nama     text not null,
  kategori text not null check (kategori in ('Annually','Monthly','Daily','Advance'))
);

create table if not exists public.ucapan_ultah (
  id          uuid primary key default gen_random_uuid(),
  pengirim_id uuid not null references public.karyawan(id) on delete cascade,
  penerima_id uuid not null references public.karyawan(id) on delete cascade,
  pesan       text not null check (char_length(pesan) between 1 and 500),
  dibaca      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists ucapan_penerima_idx on public.ucapan_ultah (penerima_id, created_at desc);

create table if not exists public.program_ikut (
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  program_id  text not null references public.program(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (karyawan_id, program_id)
);

create table if not exists public.checkin_harian (
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  program_id  text not null references public.program(id) on delete cascade,
  tanggal     date not null default ((now() at time zone 'Asia/Jakarta')::date),
  created_at  timestamptz not null default now(),
  primary key (karyawan_id, program_id, tanggal)
);
create index if not exists checkin_tanggal_idx on public.checkin_harian (tanggal);

-- Sesi login (token acak) dan catatan login gagal (pembatas percobaan)
create table if not exists public.sesi (
  token       uuid primary key default gen_random_uuid(),
  karyawan_id uuid not null references public.karyawan(id) on delete cascade,
  dibuat      timestamptz not null default now(),
  kedaluwarsa timestamptz not null default (now() + interval '12 hours')
);
create table if not exists public.login_gagal (
  id    bigserial primary key,
  kunci text not null,
  waktu timestamptz not null default now()
);
create index if not exists login_gagal_idx on public.login_gagal (kunci, waktu);

-- ---------- KEAMANAN (RLS) ----------
-- RLS aktif TANPA policy: kunci anon tidak bisa membaca/menulis tabel secara langsung.
-- Semua akses lewat fungsi RPC di bawah, yang memeriksa token sesi.
alter table public.karyawan       enable row level security;
alter table public.program        enable row level security;
alter table public.ucapan_ultah   enable row level security;
alter table public.program_ikut   enable row level security;
alter table public.checkin_harian enable row level security;
alter table public.sesi           enable row level security;
alter table public.login_gagal    enable row level security;

-- ---------- FUNGSI BANTU (tidak bisa dipanggil dari browser) ----------
create or replace function public._kid(p_token uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select karyawan_id into v from sesi where token = p_token and kedaluwarsa > now();
  if v is null then
    raise exception 'Sesi berakhir. Silakan masuk lagi.' using errcode = '28000';
  end if;
  return v;
end $$;

create or replace function public._admin(p_token uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := public._kid(p_token);
begin
  if not exists (select 1 from karyawan where id = v and is_admin) then
    raise exception 'Hanya admin yang boleh membuka data ini.' using errcode = '42501';
  end if;
  return v;
end $$;

revoke all on function public._kid(uuid)   from public, anon, authenticated;
revoke all on function public._admin(uuid) from public, anon, authenticated;

-- ---------- FUNGSI RPC UNTUK APLIKASI ----------
-- Masuk: nama (abaikan huruf besar/kecil) + tanggal lahir. Mengembalikan token sesi.
create or replace function public.login_karyawan(p_nama text, p_tgl date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_kunci text := regexp_replace(lower(trim(coalesce(p_nama, ''))), '\s+', ' ', 'g');
  k karyawan;
  t uuid;
begin
  delete from sesi where kedaluwarsa < now();
  delete from login_gagal where waktu < now() - interval '1 day';

  if (select count(*) from login_gagal where kunci = v_kunci and waktu > now() - interval '10 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'pesan', 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.');
  end if;

  select * into k from karyawan
   where regexp_replace(lower(trim(nama)), '\s+', ' ', 'g') = v_kunci and tanggal_lahir = p_tgl
   limit 1;

  if not found then
    insert into login_gagal (kunci) values (v_kunci);
    return jsonb_build_object('ok', false, 'pesan', 'Nama atau tanggal lahir tidak cocok.');
  end if;

  insert into sesi (karyawan_id) values (k.id) returning token into t;
  return jsonb_build_object('ok', true, 'token', t);
end $$;

create or replace function public.logout(p_token uuid) returns void
language sql security definer set search_path = public as $$
  delete from sesi where token = p_token;
$$;

-- Profil + jumlah program yang diikuti
create or replace function public.profil(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  return (
    select jsonb_build_object(
      'id', k.id, 'nama', k.nama, 'departemen', k.departemen,
      'tanggal_lahir', k.tanggal_lahir, 'is_admin', k.is_admin,
      'jumlah_program', (select count(*) from program_ikut where karyawan_id = k.id),
      'program_ids', coalesce((select jsonb_agg(program_id) from program_ikut where karyawan_id = k.id), '[]'::jsonb),
      'checkin_hari_ini', coalesce((select jsonb_agg(program_id) from checkin_harian
                                     where karyawan_id = k.id and tanggal = (now() at time zone 'Asia/Jakarta')::date), '[]'::jsonb),
      'belum_dibaca', (select count(*) from ucapan_ultah where penerima_id = k.id and not dibaca)
    ) from karyawan k where k.id = v_id);
end $$;

create or replace function public.toggle_ikut(p_token uuid, p_program text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_on boolean;
begin
  if not exists (select 1 from program where id = p_program) then
    raise exception 'Program tidak dikenal.';
  end if;
  if exists (select 1 from program_ikut where karyawan_id = v_id and program_id = p_program) then
    delete from program_ikut where karyawan_id = v_id and program_id = p_program;
    v_on := false;
  else
    insert into program_ikut (karyawan_id, program_id) values (v_id, p_program);
    v_on := true;
  end if;
  return jsonb_build_object('joined', v_on,
    'jumlah', (select count(*) from program_ikut where karyawan_id = v_id));
end $$;

create or replace function public.checkin(p_token uuid, p_program text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  if not exists (select 1 from program where id = p_program and kategori = 'Daily') then
    raise exception 'Check-in hanya untuk program Daily.';
  end if;
  insert into checkin_harian (karyawan_id, program_id) values (v_id, p_program)
  on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- Daftar rekan (tanpa tahun lahir) untuk memilih penerima ucapan
create or replace function public.daftar_rekan(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', k.id, 'nama', k.nama, 'departemen', k.departemen,
      'ultah', to_char(k.tanggal_lahir, 'DD/MM'),
      'bulan_ini', extract(month from k.tanggal_lahir) = extract(month from v_hari),
      'hari_ini', to_char(k.tanggal_lahir, 'MMDD') = to_char(v_hari, 'MMDD')
    ) order by k.nama)
    from karyawan k where k.id <> v_id and not k.is_admin), '[]'::jsonb);
end $$;

create or replace function public.kirim_ucapan(p_token uuid, p_penerima uuid, p_pesan text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token); v_pesan text := trim(coalesce(p_pesan, ''));
begin
  if v_pesan = '' or char_length(v_pesan) > 500 then
    raise exception 'Ucapan harus 1 sampai 500 karakter.';
  end if;
  if p_penerima = v_id then raise exception 'Tidak bisa mengirim ucapan ke diri sendiri.'; end if;
  if not exists (select 1 from karyawan where id = p_penerima) then raise exception 'Penerima tidak ditemukan.'; end if;
  if (select count(*) from ucapan_ultah where pengirim_id = v_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Terlalu banyak ucapan dalam satu jam. Coba lagi nanti.';
  end if;

  insert into ucapan_ultah (pengirim_id, penerima_id, pesan) values (v_id, p_penerima, v_pesan);

  -- Beri sinyal realtime (tanpa isi pesan) ke penerima. Dibungkus agar tidak menggagalkan kiriman.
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
                                'pengirim_nama', p.nama, 'pengirim_dept', p.departemen) as x
      from ucapan_ultah u join karyawan p on p.id = u.pengirim_id
      where u.penerima_id = v_id order by u.created_at desc limit 100) s), '[]'::jsonb);
end $$;

create or replace function public.tandai_dibaca(p_token uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._kid(p_token);
begin
  update ucapan_ultah set dibaca = true where penerima_id = v_id and not dibaca;
end $$;

-- Dashboard admin: rekap program harian per departemen per minggu (minggu mulai hari Senin)
create or replace function public.admin_data(p_token uuid, p_minggu int default 8) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_n int := greatest(1, least(coalesce(p_minggu, 8), 26));
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_awal date := date_trunc('week', (now() at time zone 'Asia/Jakarta')::date)::date - ((greatest(1, least(coalesce(p_minggu, 8), 26)) - 1) * 7);
  v_ini date := date_trunc('week', (now() at time zone 'Asia/Jakarta')::date)::date;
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
                                          'jumlah_peserta', (select count(*) from program_ikut i where i.program_id = p.id)))
      from program p), '[]'::jsonb),
    'peserta_departemen', coalesce((
      select jsonb_agg(jsonb_build_object('departemen', dep, 'jumlah_karyawan', jk, 'jumlah_pendaftaran', jd))
      from (select k.departemen dep, count(distinct k.id) jk, count(i.program_id) jd
            from karyawan k left join program_ikut i on i.karyawan_id = k.id
            where not k.is_admin group by 1) s), '[]'::jsonb),
    'kpi', jsonb_build_object(
      'total_karyawan', (select count(*) from karyawan where not is_admin),
      'total_pendaftaran', (select count(*) from program_ikut),
      'checkin_minggu_ini', (select count(*) from checkin_harian where tanggal >= v_ini),
      'dept_aktif_minggu_ini', (select count(distinct k.departemen) from checkin_harian c join karyawan k on k.id = c.karyawan_id where c.tanggal >= v_ini),
      'total_ucapan', (select count(*) from ucapan_ultah)),
    'hari_ini', v_hari
  );
end $$;

-- ---------- IZIN: anon hanya boleh memanggil fungsi RPC aplikasi ----------
revoke all on all tables in schema public from anon, authenticated;
grant execute on function
  public.login_karyawan(text, date), public.logout(uuid), public.profil(uuid),
  public.toggle_ikut(uuid, text), public.checkin(uuid, text), public.daftar_rekan(uuid),
  public.kirim_ucapan(uuid, uuid, text), public.inbox(uuid), public.tandai_dibaca(uuid),
  public.admin_data(uuid, int)
to anon, authenticated;
