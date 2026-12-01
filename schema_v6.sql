-- Le'Aglak v6: shop city (delivery only inside one area) and safer order moves.
-- Run AFTER schema_v5.sql (Supabase > SQL Editor > New query > Run). Safe to run twice.

alter table businesses add column if not exists city text;

-- Same function as in v3, with one change: an order that a courier already took can only move forward
-- (the old check only protected cancelling). This lets the owner step an order back safely.
create or replace function advance_order(p_order bigint, p_from int, p_to int, p_goal int, p_courier bigint default null)
returns jsonb language plpgsql as $$
declare o orders%rowtype; v_now bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  update orders set status = p_to, ready_at = case when p_to = 2 then v_now else ready_at end
   where id = p_order and status = p_from
     and (p_to > status or courier_id is null)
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
revoke execute on function advance_order(bigint, int, int, int, bigint) from public, anon, authenticated;

-- When a courier took a delivery order (the customer sees a separate "On the way" step).
alter table orders add column if not exists picked_at bigint;
