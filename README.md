# Le'Aglak

A marketplace for home and small businesses. Plain Node.js + Supabase (Postgres), no framework.

## Setup (once)
1. In Supabase > SQL Editor run, in this order: `schema.sql`, `schema_v2.sql`, `schema_v3.sql`, `schema_v4.sql`, `schema_v5.sql`, `schema_v6.sql`, `schema_v7.sql`.
   (All can be run again safely. Already on v5? Run only `schema_v6.sql`: it adds the shop city and a safer order-move rule.)
2. Copy `.env.example` to `.env` and fill it in (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `ADMIN_EMAIL` / `ADMIN_PASSWORD` for your admin login).
3. `npm install`, then `npm start`, and open http://localhost:3000
4. Log in as the admin (`/Login.html`) to approve new shops. New owners stay hidden until approved.

For local development you can add `SEED_DEMO=1` and `LOCAL_UPLOADS=1` to `.env`. Demo logins (password `demo1234`): `customer@demo.test`, `owner1@demo.test`, `courier@demo.test`. Never use `SEED_DEMO` on a real site.

## Going live
- Set `NODE_ENV=production` (secure cookie + HSTS) and, behind a proxy, `TRUST_PROXY=1`.
- Never commit `.env`. If a key was ever shared, rotate it in Supabase > Project Settings > API.
- Product photos go to Supabase Storage (bucket `products`, created by `schema_v3.sql`), so they survive redeploys.

## Email: password reset
- Sign-up does not send any confirmation email; new accounts can order right away.
- `Forgot your password?` on the login page sends a reset link (valid 1 h, works once). Using it logs the account out of every device.
- Set `RESEND_API_KEY`, `MAIL_FROM` and `APP_URL` in `.env` (see `.env.example`). In development without a key, the links are printed in the terminal.
- Only a hash of each link is stored, and the answer of `/api/forgot` is the same whether the email exists or not.

## Where things are
- `server.js`: every API route (`route('GET', '/api/...')`), one short function each.
- `lib/rules.js`: pure rules (vehicle choice, distance, cart parsing, limits). Tested with `npm test`.
- `schema_v3.sql`: the database functions `place_order` and `advance_order`. They do an order in one safe step (stock, promo, free-delivery reward, eco points), so two taps at once cannot cheat.
- `public/app.js`: shared helpers (`api`, `nav`, `toast`, cart, hearts, stars).
- `public/style.css`: all colors and styles (change the colors at the top).
- Each page is one `.html` file in `public/`. A new page needs `<div class="box row" id="nav"></div>` and `nav();`.

## Delivery area
Every shop has a city (owners choose it at sign-up or in Shop settings; shops created before v6 must set it, until then the city check is skipped for them). At checkout the customer picks a city; delivery is refused when it is not in the shop's area, and also when the GPS distance is over 40 km. Cairo and Giza count as one area (`AREAS` in `lib/rules.js`). Pick-up is not affected, and the shop address is shown for pick-up orders.

## Order status numbers
`-2` cancelled by customer, `-1` rejected/cancelled by shop, `0` received, `1` preparing, `2` ready / on the way, `3` done. The owner can also move an order one step back (3 to 2 is not allowed); a delivery order cannot go back once a courier took it.

## Not built yet (needs an outside service or a decision)
Online payment (Paymob/Fawry), phone verification, SMS/WhatsApp/push alerts.

## Language switch (English / Arabic)
Every page loads `public/i18n.js`. The button in the top bar (or a small floating button on pages without a top bar) switches between English and Arabic; the choice is remembered in the browser. In Arabic the page turns right-to-left. The pages stay written in English: `i18n.js` translates them from a dictionary. To add or fix a word, edit the `D` list (exact texts) or `PAT` (texts with numbers or names) in that file. Product names, shop names and other things users type are never translated.

## Shop owners can order, live tracking map (v7)
- A shop owner can browse every shop (**All shops** in the top bar and in *My shop & competitors*), add products to the cart and check out like a customer. Not from his own shop (blocked in the page, the server and `place_order`). Run `schema_v7.sql` for this.
- `track.html?id=ORDER_ID` is the tracking page (Leaflet + OpenStreetMap: free, no key). The customer, the shop owner and the courier of the order can open it. It shows the shop, the delivery address and the courier moving live. Without a saved GPS point the address is looked up on OpenStreetMap (Nominatim).
- The courier's browser sends its position every ~8 s while he carries an order (`POST /api/courier/location`, kept in `orders.courier_lat/lng`). The courier must keep the dashboard open and allow location access. Browsers only give GPS on `https://` (or `localhost`).
- The customer can press "Use my current location as the delivery point" on the tracking page (`POST /api/orders/:id/location`). The owner sets the shop point in Shop settings.
