-- =====================================================================
-- KOMPLEKMART SUPABASE DATABASE SETUP & RESET SCRIPT
-- Copy and paste this entire script into your Supabase SQL Editor
-- =====================================================================

-- 1. CLEAN UP PREVIOUS SCHEMA / FUNCTIONS
drop function if exists public.register_resident_account(text, text, text, text) cascade;
drop function if exists public.login_resident_account(text, text) cascade;
drop function if exists public.update_resident_profile(text, text, text, text) cascade;
drop function if exists public.get_resident_session(text) cascade;
drop function if exists public.logout_resident_session(text) cascade;

drop table if exists public.user_sessions cascade;
drop table if exists public.app_users cascade;
drop table if exists public.profiles cascade;
drop table if exists public.residents cascade;
drop table if exists public.orders cascade;
drop table if exists public.products cascade;

-- 2. ENABLE EXTENSIONS
create extension if not exists pgcrypto;

-- 3. CREATE TABLES
create table public.products (
  id text primary key,
  name text not null,
  price numeric not null default 0,
  cost_price numeric not null default 0,
  category text not null default 'Lain-lain',
  image text not null default '',
  unit text not null default 'pcs',
  rating text not null default '5.0',
  description text not null default '',
  left_stock integer not null default 10,
  is_flash_sale boolean not null default false,
  original_price numeric,
  is_fast_delivery boolean not null default false,
  barcode text not null default '',
  created_at timestamptz not null default now()
);

create table public.orders (
  id text primary key,
  customer_name text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  delivery_fee numeric not null default 0,
  total numeric not null default 0,
  status text not null default 'Diproses',
  status_description text not null default '',
  date text not null default '',
  address text not null default '',
  phone text not null default '',
  payment_method text not null default '',
  created_at timestamptz not null default now()
);

create table public.residents (
  id text primary key,
  name text not null,
  block text not null default '',
  phone text not null,
  total_spent numeric not null default 0,
  transactions integer not null default 0,
  status text not null default 'Aktif',
  created_at timestamptz not null default now()
);

create table public.app_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text unique not null,
  address text not null default '',
  avatar text not null default '',
  role text not null default 'customer' check (role in ('customer', 'manager')),
  created_at timestamptz not null default now()
);

create table public.user_sessions (
  token text primary key,
  user_id uuid not null references public.app_users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

-- 4. ENABLE RLS
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.residents enable row level security;
alter table public.app_users enable row level security;
alter table public.user_sessions enable row level security;

create policy "Public access products" on public.products for all using (true) with check (true);
create policy "Public access orders" on public.orders for all using (true) with check (true);
create policy "Public access residents" on public.residents for all using (true) with check (true);

-- 5. RPC AUTH FUNCTIONS (NAME + PHONE WITHOUT PASSWORD)
create or replace function public.register_resident_account(
  p_name text,
  p_phone text,
  p_address text,
  p_avatar text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_phone text;
  v_user public.app_users%rowtype;
  v_token text;
begin
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if left(v_phone, 2) = '62' and length(v_phone) > 9 then
    v_phone := '0' || substr(v_phone, 3);
  end if;

  if length(trim(coalesce(p_name, ''))) = 0 or length(v_phone) < 8 or length(trim(coalesce(p_address, ''))) = 0 then
    raise exception 'Semua data pendaftaran wajib diisi dengan benar.';
  end if;

  if exists (select 1 from public.app_users where phone = v_phone) then
    raise exception 'phone_already_registered';
  end if;

  insert into public.app_users (name, phone, address, avatar, role)
  values (
    trim(p_name),
    v_phone,
    trim(p_address),
    coalesce(p_avatar, ''),
    'customer'
  )
  returning * into v_user;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.user_sessions (token, user_id)
  values (v_token, v_user.id);

  return jsonb_build_object(
    'session_token', v_token,
    'user', jsonb_build_object(
      'id', v_user.id,
      'name', v_user.name,
      'phone', v_user.phone,
      'address', v_user.address,
      'avatar', v_user.avatar,
      'role', v_user.role
    )
  );
end;
$$;

create or replace function public.login_resident_account(
  p_name text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_phone text;
  v_user public.app_users%rowtype;
  v_token text;
begin
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if left(v_phone, 2) = '62' and length(v_phone) > 9 then
    v_phone := '0' || substr(v_phone, 3);
  end if;

  select * into v_user
  from public.app_users
  where phone = v_phone
    and lower(trim(name)) = lower(trim(coalesce(p_name, '')));

  if not found then
    raise exception 'invalid_credentials';
  end if;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.user_sessions (token, user_id)
  values (v_token, v_user.id);

  return jsonb_build_object(
    'session_token', v_token,
    'user', jsonb_build_object(
      'id', v_user.id,
      'name', v_user.name,
      'phone', v_user.phone,
      'address', v_user.address,
      'avatar', v_user.avatar,
      'role', v_user.role
    )
  );
end;
$$;

create or replace function public.update_resident_profile(
  p_token text,
  p_name text,
  p_phone text,
  p_address text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid;
  v_phone text;
  v_user public.app_users%rowtype;
begin
  select user_id into v_user_id
  from public.user_sessions
  where token = coalesce(p_token, '') and expires_at > now();

  if not found then
    raise exception 'invalid_session';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if left(v_phone, 2) = '62' and length(v_phone) > 9 then
    v_phone := '0' || substr(v_phone, 3);
  end if;

  if exists (select 1 from public.app_users where phone = v_phone and id <> v_user_id) then
    raise exception 'phone_already_registered';
  end if;

  update public.app_users
  set
    name = trim(p_name),
    phone = v_phone,
    address = trim(p_address)
  where id = v_user_id
  returning * into v_user;

  return jsonb_build_object(
    'id', v_user.id,
    'name', v_user.name,
    'phone', v_user.phone,
    'address', v_user.address,
    'avatar', v_user.avatar,
    'role', v_user.role
  );
end;
$$;

create or replace function public.get_resident_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.app_users%rowtype;
begin
  select u.* into v_user
  from public.user_sessions s
  join public.app_users u on u.id = s.user_id
  where s.token = coalesce(p_token, '')
    and s.expires_at > now();

  if not found then
    raise exception 'invalid_session';
  end if;

  return jsonb_build_object(
    'user', jsonb_build_object(
      'id', v_user.id,
      'name', v_user.name,
      'phone', v_user.phone,
      'address', v_user.address,
      'avatar', v_user.avatar,
      'role', v_user.role
    )
  );
end;
$$;

create or replace function public.logout_resident_session(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.user_sessions where token = coalesce(p_token, '');
end;
$$;

grant execute on function public.register_resident_account(text, text, text, text) to anon, authenticated;
grant execute on function public.login_resident_account(text, text) to anon, authenticated;
grant execute on function public.update_resident_profile(text, text, text, text) to anon, authenticated;
grant execute on function public.get_resident_session(text) to anon, authenticated;
grant execute on function public.logout_resident_session(text) to anon, authenticated;

-- 6. STORAGE BUCKET
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read product-images" on storage.objects;
drop policy if exists "Public upload product-images" on storage.objects;
drop policy if exists "Public update product-images" on storage.objects;
drop policy if exists "Public delete product-images" on storage.objects;

create policy "Public read product-images" on storage.objects for select using (bucket_id = 'product-images');
create policy "Public upload product-images" on storage.objects for insert with check (bucket_id = 'product-images');
create policy "Public update product-images" on storage.objects for update using (bucket_id = 'product-images');
create policy "Public delete product-images" on storage.objects for delete using (bucket_id = 'product-images');
