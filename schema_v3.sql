-- Le'Aglak v3: safer orders, quantities, admin, product availability, indexes, photo storage.
-- Run AFTER schema.sql and schema_v2.sql (Supabase > SQL Editor > New query > Run). Safe to run twice.

-- ---------- new columns ----------
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('customer','owner','courier','admin'));

alter table businesses add column if not exists approved int not null default 1;  -- existing shops stay visible; new shops start at 0 until an admin approves
alter table businesses add column if not exists lat double precision;
alter table businesses add column if not exists lng double precision;
alter table products   add column if not exists available int not null default 1;
alter table orders add column if not exists phone text;
alter table orders add column if not exists distance_km numeric;
alter table orders add column if not exists lat double precision;
alter table orders add column if not exists lng double precision;
alter table orders add column if not exists ready_at bigint;
alter table orders add column if not exists escalated int not null default 0;

-- ---------- constraints (status: -2 cancelled by customer, -1 rejected/cancelled by shop, 0 received, 1 preparing, 2 ready/on the way, 3 done) ----------
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check check (status in (-2,-1,0,1,2,3));
alter table orders drop constraint if exists orders_mode_check;
alter table orders add constraint orders_mode_check check (mode in ('delivery','pickup'));
alter table orders drop constraint if exists orders_money_check;
alter table orders add constraint orders_money_check check (subtotal >= 0 and fee >= 0 and discount >= 0 and total >= 0 and courier_pay >= 0);
alter table products drop constraint if exists products_price_check;
alter table products add constraint products_price_check check (price >= 1);
alter table users drop constraint if exists users_eco_check;
alter table users add constraint users_eco_check check (eco >= 0);
alter table businesses drop constraint if exists businesses_flags_check;
alter table businesses add constraint businesses_flags_check check (pickup in (0,1) and approved in (0,1));

-- ---------- one row per product in an order (the JSON copy in orders.items stays for the pages) ----------
create table if not exists order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  product_id bigint references products(id) on delete set null,
  name text not null,
  price int not null check (price >= 0),
  qty int not null check (qty between 1 and 50),
  eco int not null default 0
);
alter table order_items enable row level security;
insert into order_items (order_id, product_id, name, price, qty, eco)
select o.id,
       case when exists (select 1 from products p where p.id = (i->>'id')::bigint) then (i->>'id')::bigint end,
       i->>'name', (i->>'price')::int, coalesce((i->>'qty')::int, 1), coalesce((i->>'eco')::int, 0)
from orders o, jsonb_array_elements(o.items::jsonb) i
where not exists (select 1 from order_items x where x.order_id = o.id);

-- ---------- indexes (Postgres does not index foreign keys by itself) ----------
create index if not exists orders_business_idx   on orders (business_id, status);
create index if not exists orders_customer_idx   on orders (customer_id, id desc);
create index if not exists orders_courier_idx    on orders (courier_id);
create index if not exists orders_ready_idx      on orders (status, mode) where courier_id is null;
create index if not exists orders_promo_idx      on orders (customer_id, business_id, promo);
create index if not exists order_items_order_idx on order_items (order_id);
create index if not exists order_events_idx      on order_events (order_id);
create index if not exists messages_chat_idx     on messages (business_id, customer_id, id);
create index if not exists notifications_idx     on notifications (user_id, id desc);
create index if not exists sessions_user_idx     on sessions (user_id);
create index if not exists sessions_created_idx  on sessions (created);
create index if not exists products_business_idx on products (business_id);
create index if not exists reviews_business_idx  on reviews (business_id);
create index if not exists favorites_business_idx on favorites (business_id);
create index if not exists businesses_category_idx on businesses (category, approved);

-- ---------- shop cards for the home page: rating, lowest price, search text, in one query ----------
create or replace view business_cards with (security_invoker = true) as
select b.id, b.name, b.address, b.category, b.pickup, b.hours, b.approved,
  (select count(*) from products p where p.business_id = b.id and p.eco = 1 and p.available = 1)::int as eco_products,
  (select min(p.price) from products p where p.business_id = b.id and p.available = 1) as from_price,
  (select round(avg(r.rating)::numeric, 1) from reviews r where r.business_id = b.id) as rating,
  (select count(*) from reviews r where r.business_id = b.id)::int as review_count,
  (select string_agg(p.name, ' ') from products p where p.business_id = b.id and p.available = 1) as items
from businesses b;
revoke all on business_cards from public, anon, authenticated;

-- ---------- place an order in ONE safe step ----------
-- Locks the customer and the shop, checks stock/limits/reward/promo and writes everything or nothing.
create or replace function place_order(
  p_customer bigint, p_business bigint, p_items jsonb, p_mode text, p_address text, p_phone text, p_pay text,
  p_vehicle text, p_fee int, p_distance numeric, p_lat double precision, p_lng double precision,
  p_reward boolean, p_promo text, p_goal int, p_day_start bigint
) returns jsonb language plpgsql as $$
declare
  u users%rowtype; b businesses%rowtype; pr promos%rowtype; prod products%rowtype; it record;
  v_items jsonb := '[]'::jsonb; v_sub int := 0; v_eco int := 0; v_qty int := 0; v_disc int := 0; v_fee int := 0;
  v_code text; v_count int; v_id bigint; v_now bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  select * into u from users where id = p_customer and role = 'customer' for update;
  if not found then raise exception 'Please log in'; end if;
  select * into b from businesses where id = p_business and approved = 1 for update;
  if not found then raise exception 'Business not found'; end if;
  if p_mode not in ('delivery', 'pickup') then raise exception 'Choose delivery or pick-up'; end if;
  if p_mode = 'pickup' and b.pickup = 0 then raise exception 'This business does not allow pick-up'; end if;

  for it in select (e->>'id')::bigint as id, (e->>'qty')::int as qty from jsonb_array_elements(p_items) e loop
    if it.qty is null or it.qty < 1 or it.qty > 20 then raise exception 'Invalid quantity'; end if;
    select * into prod from products where id = it.id and business_id = p_business;
    if not found or prod.available = 0 then raise exception 'A product in your cart is no longer available'; end if;
    v_items := v_items || jsonb_build_object('id', prod.id, 'name', prod.name, 'price', prod.price, 'eco', prod.eco, 'qty', it.qty);
    v_sub := v_sub + prod.price * it.qty; v_eco := v_eco + prod.eco * it.qty; v_qty := v_qty + it.qty;
  end loop;
  if v_qty < 1 or v_qty > 50 then raise exception 'Your cart is empty'; end if;

  if b.max_orders is not null then
    select count(*) into v_count from orders where business_id = b.id and status >= 0 and created >= p_day_start;
    if v_count >= b.max_orders then raise exception 'This business is not taking more orders today' using errcode = 'LA409'; end if;
  end if;

  v_fee := case when p_mode = 'delivery' then p_fee else 0 end;
  if p_reward and p_mode = 'delivery' then
    if u.eco < p_goal then raise exception 'You have not collected enough eco items yet'; end if;
    update users set eco = eco - p_goal where id = u.id;
    v_fee := 0;
  end if;

  if coalesce(trim(p_promo), '') <> '' then
    select * into pr from promos where business_id = b.id and code = upper(trim(p_promo)) for update;
    if not found or pr.active = 0 or (pr.max_uses is not null and pr.uses >= pr.max_uses) then raise exception 'This promo code is not valid'; end if;
    if exists (select 1 from orders where customer_id = u.id and business_id = b.id and promo = pr.code and status >= 0) then
      raise exception 'You already used this promo code';
    end if;
    update promos set uses = uses + 1 where id = pr.id;
    v_disc := floor(v_sub * pr.percent / 100.0)::int; v_code := pr.code;
  end if;

  insert into orders (customer_id, business_id, items, subtotal, discount, promo, fee, total, mode, vehicle, address, phone, pay,
                      courier_pay, eco_count, distance_km, lat, lng, created)
  values (u.id, b.id, v_items::text, v_sub, v_disc, v_code, v_fee, v_sub - v_disc + v_fee, p_mode,
          case when p_mode = 'delivery' then p_vehicle else '' end, case when p_mode = 'delivery' then p_address else '' end, p_phone, p_pay,
          case when p_mode = 'delivery' then p_fee else 0 end, v_eco, p_distance, p_lat, p_lng, v_now)
  returning id into v_id;
  insert into order_items (order_id, product_id, name, price, qty, eco)
    select v_id, (e->>'id')::bigint, e->>'name', (e->>'price')::int, (e->>'qty')::int, (e->>'eco')::int from jsonb_array_elements(v_items) e;
  insert into order_events (order_id, status, created) values (v_id, 0, v_now);

  return jsonb_build_object('id', v_id, 'total', v_sub - v_disc + v_fee, 'fee', v_fee, 'discount', v_disc, 'vehicle', p_vehicle,
                            'owner_id', b.owner_id, 'biz', b.name);
end $$;

-- ---------- move an order to a new status in ONE safe step ----------
-- Only works if the order is still in p_from (so two clicks cannot both win), logs the event, gives eco points,
-- refunds a used free-delivery reward and a promo use when the order is cancelled.
create or replace function advance_order(p_order bigint, p_from int, p_to int, p_goal int, p_courier bigint default null)
returns jsonb language plpgsql as $$
declare o orders%rowtype; v_now bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  update orders set status = p_to, ready_at = case when p_to = 2 then v_now else ready_at end
   where id = p_order and status = p_from
     and (p_to >= 0 or courier_id is null)
     and (p_courier is null or courier_id = p_courier)
  returning * into o;
  if not found then return null; end if;
  insert into order_events (order_id, status, created) values (p_order, p_to, v_now);
  if p_to = 3 and o.eco_count > 0 then update users set eco = eco + o.eco_count where id = o.customer_id; end if;
  if p_to < 0 then
    if o.mode = 'delivery' and o.fee = 0 and o.courier_pay > 0 then update users set eco = eco + p_goal where id = o.customer_id; end if;
    if o.promo is not null then update promos set uses = greatest(uses - 1, 0) where business_id = o.business_id and code = o.promo; end if;
  end if;
  return to_jsonb(o);
end $$;

revoke execute on function place_order(bigint, bigint, jsonb, text, text, text, text, text, int, numeric, double precision, double precision, boolean, text, int, bigint) from public, anon, authenticated;
revoke execute on function advance_order(bigint, int, int, int, bigint) from public, anon, authenticated;

-- ---------- product photos live in Supabase Storage (the server's disk is lost on most hosts) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 1572864, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;
