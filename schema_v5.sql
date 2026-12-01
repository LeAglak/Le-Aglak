-- Le'Aglak v5: shops can mark themselves open / closed.
-- Run AFTER schema_v4.sql (Supabase > SQL Editor > New query > Run). Safe to run twice.

alter table businesses add column if not exists is_open int not null default 1;
alter table businesses drop constraint if exists businesses_is_open_check;
alter table businesses add constraint businesses_is_open_check check (is_open in (0,1));

-- Same shop cards as before, plus is_open (new column goes last so the old view can be replaced in place).
create or replace view business_cards with (security_invoker = true) as
select b.id, b.name, b.address, b.category, b.pickup, b.hours, b.approved,
  (select count(*) from products p where p.business_id = b.id and p.eco = 1 and p.available = 1)::int as eco_products,
  (select min(p.price) from products p where p.business_id = b.id and p.available = 1) as from_price,
  (select round(avg(r.rating)::numeric, 1) from reviews r where r.business_id = b.id) as rating,
  (select count(*) from reviews r where r.business_id = b.id)::int as review_count,
  (select string_agg(p.name, ' ') from products p where p.business_id = b.id and p.available = 1) as items,
  b.is_open
from businesses b;
revoke all on business_cards from public, anon, authenticated;
