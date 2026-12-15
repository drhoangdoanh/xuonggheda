-- XƯỞNG GHẾ ĐÁ: chạy toàn bộ tệp này 1 lần trong Supabase > SQL Editor
create extension if not exists pgcrypto with schema extensions;

-- ===== CHỦ XƯỞNG + KHOÁ LỚP 2 =====
create table if not exists app_owner (user_id uuid primary key references auth.users on delete cascade);
create table if not exists app_lock (
  user_id uuid primary key references auth.users on delete cascade,
  pass_hash text not null, code_hash text not null,
  fails int not null default 0, locked_until timestamptz
);
create table if not exists app_unlocks (
  session_id text primary key, user_id uuid not null, expires_at timestamptz not null
);
alter table app_owner enable row level security;
alter table app_lock enable row level security;
alter table app_unlocks enable row level security;
-- Không tạo policy cho 3 bảng trên: chỉ các hàm bên dưới đọc/ghi được.

create or replace function is_owner() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from app_owner where user_id = auth.uid()) $$;

create or replace function sid() returns text language sql stable as
$$ select coalesce(auth.jwt()->>'session_id', '') $$;

create or replace function is_unlocked() returns boolean language sql stable security definer set search_path = public as
$$ select is_owner() and exists(select 1 from app_unlocks where session_id = sid() and user_id = auth.uid() and expires_at > now()) $$;

create or replace function open_session() returns void language sql security definer set search_path = public as
$$ delete from app_unlocks where expires_at < now();
   insert into app_unlocks values (sid(), auth.uid(), now() + interval '30 minutes')
   on conflict (session_id) do update set expires_at = excluded.expires_at, user_id = excluded.user_id $$;
revoke all on function open_session() from public, anon, authenticated;

create or replace function lock_status() returns jsonb language sql security definer set search_path = public as
$$ select jsonb_build_object('owner', is_owner(),
     'has_lock', exists(select 1 from app_lock where user_id = auth.uid()),
     'unlocked', is_unlocked()) $$;

create or replace function new_code() returns text language sql volatile set search_path = public, extensions as
$$ select upper(encode(gen_random_bytes(8), 'hex')) $$;

create or replace function setup_lock(p_pass text) returns text language plpgsql security definer set search_path = public, extensions as $$
declare code text := new_code();
begin
  if not is_owner() then raise exception 'Tài khoản chưa được cấp quyền'; end if;
  if length(p_pass) < 6 then raise exception 'Mật khẩu khoá phải từ 6 ký tự'; end if;
  if exists(select 1 from app_lock where user_id = auth.uid()) then raise exception 'Đã có mật khẩu khoá'; end if;
  insert into app_lock(user_id, pass_hash, code_hash) values (auth.uid(), crypt(p_pass, gen_salt('bf', 10)), crypt(code, gen_salt('bf', 10)));
  perform open_session();
  return code;
end $$;

-- Kiểm tra mật khẩu khoá / mã khôi phục, sai 5 lần thì chờ 5 phút
create or replace function check_secret(p_secret text, p_is_code boolean) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r app_lock; h text;
begin
  if not is_owner() then return jsonb_build_object('ok', false, 'msg', 'Tài khoản chưa được cấp quyền'); end if;
  select * into r from app_lock where user_id = auth.uid() for update;
  if not found then return jsonb_build_object('ok', false, 'msg', 'Chưa đặt mật khẩu khoá'); end if;
  if r.locked_until > now() then
    return jsonb_build_object('ok', false, 'msg', 'Nhập sai quá nhiều, hãy đợi ' || ceil(extract(epoch from r.locked_until - now()) / 60) || ' phút');
  end if;
  h := case when p_is_code then r.code_hash else r.pass_hash end;
  if crypt(coalesce(p_secret, ''), h) = h then
    update app_lock set fails = 0, locked_until = null where user_id = r.user_id;
    return jsonb_build_object('ok', true);
  end if;
  update app_lock set fails = case when r.fails >= 4 then 0 else r.fails + 1 end,
    locked_until = case when r.fails >= 4 then now() + interval '5 minutes' end where user_id = r.user_id;
  return jsonb_build_object('ok', false, 'msg', case when r.fails >= 4 then 'Sai 5 lần, khoá 5 phút' else 'Sai, còn ' || (4 - r.fails) || ' lần thử' end);
end $$;
revoke all on function check_secret(text, boolean) from public, anon, authenticated;

create or replace function unlock(p_pass text) returns jsonb language plpgsql security definer set search_path = public as $$
declare res jsonb := check_secret(p_pass, false);
begin
  if (res->>'ok')::boolean then perform open_session(); end if;
  return res;
end $$;

create or replace function touch_unlock() returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not is_unlocked() then return false; end if;
  perform open_session(); return true;
end $$;

create or replace function lock_now() returns void language sql security definer set search_path = public as
$$ delete from app_unlocks where session_id = sid() and user_id = auth.uid() $$;

create or replace function change_lock(p_old text, p_new text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare res jsonb;
begin
  if length(p_new) < 6 then return jsonb_build_object('ok', false, 'msg', 'Mật khẩu mới phải từ 6 ký tự'); end if;
  res := check_secret(p_old, false);
  if (res->>'ok')::boolean then
    update app_lock set pass_hash = crypt(p_new, gen_salt('bf', 10)) where user_id = auth.uid();
    delete from app_unlocks where user_id = auth.uid() and session_id <> sid();
  end if;
  return res;
end $$;

create or replace function recover_lock(p_code text, p_new text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare res jsonb; code text := new_code();
begin
  if length(p_new) < 6 then return jsonb_build_object('ok', false, 'msg', 'Mật khẩu mới phải từ 6 ký tự'); end if;
  res := check_secret(upper(regexp_replace(p_code, '[^0-9A-Za-z]', '', 'g')), true);
  if (res->>'ok')::boolean then
    update app_lock set pass_hash = crypt(p_new, gen_salt('bf', 10)), code_hash = crypt(code, gen_salt('bf', 10)) where user_id = auth.uid();
    delete from app_unlocks where user_id = auth.uid();
    perform open_session();
    return jsonb_build_object('ok', true, 'code', code);
  end if;
  return res;
end $$;

-- ===== DỮ LIỆU =====
create table if not exists purchases (
  id uuid primary key default gen_random_uuid(), date date not null, category text not null,
  name text, qty numeric, unit text, price numeric, amount numeric not null default 0,
  paid numeric not null default 0, supplier text, phone text, note text,
  photos jsonb not null default '[]', created_at timestamptz not null default now()
);
create table if not exists workers (
  id uuid primary key default gen_random_uuid(), name text not null, phone text,
  day_rate numeric not null default 0, active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists attendance (
  id uuid primary key default gen_random_uuid(), worker_id uuid not null references workers on delete restrict,
  date date not null, units numeric not null default 0, rate numeric not null default 0,
  extra numeric not null default 0, note text, created_at timestamptz not null default now(), unique (worker_id, date)
);
create table if not exists wage_payments (
  id uuid primary key default gen_random_uuid(), worker_id uuid not null references workers on delete restrict,
  week_start date not null, date date not null, amount numeric not null, note text, created_at timestamptz not null default now()
);
create table if not exists customers (
  id uuid primary key default gen_random_uuid(), name text not null, phone text, address text, note text,
  created_at timestamptz not null default now()
);
create table if not exists orders (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references customers on delete restrict,
  date date not null, due date, status text not null default 'Đã đặt', items jsonb not null default '[]',
  ship numeric not null default 0, discount numeric not null default 0, total numeric not null default 0,
  note text, photos jsonb not null default '[]', created_at timestamptz not null default now()
);
create table if not exists order_payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references orders on delete cascade,
  date date not null, amount numeric not null, note text, created_at timestamptz not null default now()
);
create table if not exists samples (
  id uuid primary key default gen_random_uuid(), kind text not null check (kind in ('color', 'pattern')),
  name text not null, method text, recipe jsonb not null default '[]', mold text, steps text,
  photos jsonb not null default '[]', created_at timestamptz not null default now()
);
create table if not exists settings (
  id uuid primary key default gen_random_uuid(), shop text, phone text, created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['purchases','workers','attendance','wage_payments','customers','orders','order_payments','samples','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_unlocked on %I', t);
    execute format('create policy owner_unlocked on %I for all to authenticated using (is_unlocked()) with check (is_unlocked())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

-- ===== KHO ẢNH RIÊNG TƯ =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anh', 'anh', false, 1048576, array['image/webp','image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/webp','image/jpeg'];
drop policy if exists anh_owner on storage.objects;
create policy anh_owner on storage.objects for all to authenticated
  using (bucket_id = 'anh' and public.is_unlocked())
  with check (bucket_id = 'anh' and public.is_unlocked());
