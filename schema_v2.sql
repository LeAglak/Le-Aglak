-- Le'Aglak v2: reviews, favorites, promo codes, order tracking, notifications.
-- Run schema.sql first, then paste this whole file in Supabase > SQL Editor > New query > Run.

alter table orders add column if not exists discount int not null default 0;
alter table orders add column if not exists promo text;

-- one review per order (order_id is empty only for the demo reviews below)
create table if not exists reviews (
  id bigint generated always as identity primary key,
  business_id bigint not null references businesses(id) on delete cascade,
  customer_id bigint not null references users(id),
  order_id bigint unique references orders(id),
  rating int not null check (rating between 1 and 5),
  text text,
  reply text,
  created bigint not null
);

create table if not exists favorites (
  customer_id bigint not null references users(id) on delete cascade,
  business_id bigint not null references businesses(id) on delete cascade,
  primary key (customer_id, business_id)
);

create table if not exists promos (
  id bigint generated always as identity primary key,
  business_id bigint not null references businesses(id) on delete cascade,
  code text not null,
  percent int not null check (percent between 1 and 90),
  max_uses int,
  uses int not null default 0,
  active int not null default 1,
  unique (business_id, code)
);

-- every status change of an order, so the customer sees a timeline with times
create table if not exists order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  status int not null,
  created bigint not null
);

create table if not exists notifications (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  text text not null,
  link text,
  read int not null default 0,
  created bigint not null
);

-- counts one use of a promo code, and says no when the code is used up
create or replace function use_promo(pid bigint) returns boolean
language sql as $$
  with u as (update promos set uses = uses + 1 where id = pid and active = 1 and (max_uses is null or uses < max_uses) returning 1)
  select exists (select 1 from u)
$$;

-- same security as v1: only the server (secret key) can use these tables
alter table reviews enable row level security;
alter table favorites enable row level security;
alter table promos enable row level security;
alter table order_events enable row level security;
alter table notifications enable row level security;
revoke execute on function use_promo(bigint) from public, anon, authenticated;
