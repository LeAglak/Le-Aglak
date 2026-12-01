-- Le'Aglak tables for Supabase. Paste this whole file in Supabase > SQL Editor > New query > Run.

create table if not exists users (
  id bigint generated always as identity primary key,
  role text not null check (role in ('customer','owner','courier')),
  name text not null,
  email text not null unique,
  phone text,
  hash text not null,
  salt text not null,
  vehicle text,
  eco int not null default 0
);

create table if not exists sessions (
  token text primary key,
  user_id bigint not null references users(id) on delete cascade,
  created bigint not null
);

create table if not exists businesses (
  id bigint generated always as identity primary key,
  owner_id bigint not null unique references users(id),
  name text not null,
  address text,
  category text not null default 'Other',
  pickup int not null default 0,
  hours text,
  max_orders int
);

create table if not exists products (
  id bigint generated always as identity primary key,
  business_id bigint not null references businesses(id) on delete cascade,
  name text not null,
  price int not null,
  description text,
  pack text,
  eco int not null default 0,
  image text
);

create table if not exists orders (
  id bigint generated always as identity primary key,
  customer_id bigint not null references users(id),
  business_id bigint not null references businesses(id),
  items text not null,
  subtotal int not null,
  fee int not null,
  total int not null,
  mode text not null,
  vehicle text,
  address text,
  pay text,
  status int not null default 0,
  courier_id bigint references users(id),
  courier_pay int not null default 0,
  eco_count int not null default 0,
  created bigint not null
);

create table if not exists messages (
  id bigint generated always as identity primary key,
  business_id bigint not null references businesses(id),
  customer_id bigint not null references users(id),
  sender text not null check (sender in ('customer','owner')),
  text text not null,
  created bigint not null
);

-- changes a user's eco counter in one safe step (used for rewards)
create or replace function add_eco(uid bigint, n int) returns void
language sql as $$ update users set eco = eco + n where id = uid $$;

-- Security: only your server (secret key) may touch the data or call add_eco.
-- With row level security on and no policies, the public key cannot read anything.
alter table users enable row level security;
alter table sessions enable row level security;
alter table businesses enable row level security;
alter table products enable row level security;
alter table orders enable row level security;
alter table messages enable row level security;
revoke execute on function add_eco(bigint, int) from public, anon, authenticated;
