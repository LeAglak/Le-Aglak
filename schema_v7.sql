-- Le'Aglak v7: owners can order from other shops + live courier location for the tracking map.
-- Run AFTER schema_v6.sql (Supabase > SQL Editor > New query > Run). Safe to run twice.

alter table orders add column if not exists courier_lat double precision;
alter table orders add column if not exists courier_lng double precision;
alter table orders add column if not exists courier_loc_at bigint;

-- Same function as in v3, with two changes: an owner may order too, but never from his own shop.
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
  select * into u from users where id = p_customer and role in ('customer', 'owner') for update;
  if not found then raise exception 'Please log in'; end if;
  select * into b from businesses where id = p_business and approved = 1 for update;
  if not found then raise exception 'Business not found'; end if;
  if b.owner_id = u.id then raise exception 'You cannot order from your own shop'; end if;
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
revoke execute on function place_order(bigint, bigint, jsonb, text, text, text, text, text, int, numeric, double precision, double precision, boolean, text, int, bigint) from public, anon, authenticated;
