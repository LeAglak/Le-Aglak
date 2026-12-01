/* Pure business rules and small helpers (no database, no network), so they can be unit-tested.
   Run the tests with:  npm test */
const ECO_GOAL = 5;
const FEES = { 'Bicycle': 15, 'E-bike': 20, 'Scooter': 20, 'Motorcycle': 30, 'Car': 50 };
const RANK = ['Bicycle', 'E-bike', 'Scooter', 'Motorcycle', 'Car'];
const PAYMENTS = ['Cash on delivery / pick-up', 'Mobile wallet', 'Card'];
const CATEGORIES = ['Bakery', 'Handmade', 'Gifts', 'Plants', 'Cakes', 'Dresses', 'Decor', 'Other'];
const PARTY = ['Cakes', 'Dresses', 'Decor'];

/* Delivery only works inside one area. Cairo and Giza are one area (Greater Cairo); every other city stands alone.
   To merge more cities into one area, put them in the same list below. */
const CITIES = ['Cairo', 'Giza', 'Alexandria', 'Ismailia', 'Port Said', 'Suez', 'Sharqia', 'Dakahlia', 'Gharbia', 'Qalyubia', 'Monufia', 'Beheira',
  'Kafr El Sheikh', 'Damietta', 'Fayoum', 'Beni Suef', 'Minya', 'Assiut', 'Sohag', 'Qena', 'Luxor', 'Aswan', 'Red Sea', 'Matrouh', 'North Sinai', 'South Sinai', 'New Valley'];
const AREAS = [['Cairo', 'Giza']];
const MAX_DELIVERY_KM = 40; /* a courier will not be sent further than this, whatever the cities say */
const cleanCity = (c) => (CITIES.includes(c) ? c : null);
const areaOf = (c) => { const a = AREAS.find((x) => x.includes(c)); return a ? a[0] : c; };
/* true only when both cities are known and in the same delivery area */
const sameArea = (a, b) => !!a && !!b && areaOf(a) === areaOf(b);

/* vehicle from distance (km) and number of items */
function pickVehicle(km, n) {
  if (km <= 2 && n <= 4) return 'Bicycle';
  if (km <= 4 && n <= 6) return 'E-bike';
  if (km <= 6 && n <= 8) return 'Scooter';
  if (km <= 10 && n <= 12) return 'Motorcycle';
  return 'Car';
}

/* straight-line distance between two GPS points, in km */
function haversineKm(lat1, lng1, lat2, lng2) {
  const rad = (d) => (d * Math.PI) / 180, R = 6371;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const validLat = (v) => typeof v === 'number' && Number.isFinite(v) && v >= -90 && v <= 90;
const validLng = (v) => typeof v === 'number' && Number.isFinite(v) && v >= -180 && v <= 180;
/* returns a number in range or null */
const toCoord = (v, max) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && Math.abs(n) <= max ? n : null; };

/* Distance used for the courier fee. GPS of both sides wins (roads are ~30% longer than a straight line);
   otherwise the customer's own choice is used, but never below 0.5 km. */
function deliveryDistance(biz, body) {
  const bl = toCoord(biz.lat, 90), bg = toCoord(biz.lng, 180), cl = toCoord(body.lat, 90), cg = toCoord(body.lng, 180);
  if (bl != null && bg != null && cl != null && cg != null) {
    return { km: Math.round(haversineKm(bl, bg, cl, cg) * 1.3 * 10) / 10, source: 'gps' };
  }
  const km = Number(body.distance);
  return { km: Number.isFinite(km) && km > 0 ? Math.max(km, 0.5) : 12, source: 'declared' };
}

/* items from the cart: accepts [{id, qty}] or a plain list of ids; merges duplicates */
function parseCartItems(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 60) return null;
  const map = new Map();
  for (const x of raw) {
    const id = Number(x && typeof x === 'object' ? x.id : x), qty = x && typeof x === 'object' && x.qty != null ? Number(x.qty) : 1;
    if (!Number.isInteger(id) || id < 1 || !Number.isInteger(qty) || qty < 1 || qty > 20) return null;
    map.set(id, (map.get(id) || 0) + qty);
  }
  const list = [...map].map(([id, qty]) => ({ id, qty }));
  if (list.some((i) => i.qty > 20) || list.reduce((s, i) => s + i.qty, 0) > 50) return null;
  return list;
}

const cleanPhone = (p) => { p = String(p || '').trim(); return /^\+?[0-9][0-9\s\-()]{6,18}$/.test(p) ? p : null; };

/* text that is safe to put inside a PostgREST .or()/.ilike filter */
const cleanSearch = (q) => String(q || '').replace(/[,()%*\\"':;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/* Looks at the first bytes, not at what the browser claims. Returns png | jpg | webp | gif | null */
function sniffImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.toString('latin1', 0, 4) === 'GIF8') return 'gif';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/* Sliding-window limiter: limiter(key) is true while the key is under max hits per windowMs. */
function makeLimiter(max, windowMs) {
  const hits = new Map();
  const fn = (key) => {
    const t = Date.now(), arr = (hits.get(key) || []).filter((x) => t - x < windowMs);
    if (arr.length >= max) { hits.set(key, arr); return false; }
    arr.push(t); hits.set(key, arr); return true;
  };
  fn.reset = (key) => hits.delete(key);
  fn.sweep = () => { const t = Date.now(); for (const [k, a] of hits) { const f = a.filter((x) => t - x < windowMs); if (f.length) hits.set(k, f); else hits.delete(k); } };
  return fn;
}

/* a one-time link token: 64 hex characters */
const isToken = (t) => typeof t === 'string' && /^[a-f0-9]{64}$/.test(t);

/* order status moves the shop owner may make. Forward, one step back (to fix a wrong tap), or reject / cancel.
   Once a courier took a delivery order it cannot go back, and a finished order is final. */
function ownerMoves(order) {
  const taken = order.mode === 'delivery' && !!order.courier_id;
  const m = {
    0: [1, -1],
    1: [2, 0, -1],
    2: order.mode === 'pickup' ? [3, 1, -1] : (taken ? [] : [1, -1])
  };
  return m[order.status] || [];
}

module.exports = { ECO_GOAL, FEES, RANK, PAYMENTS, CATEGORIES, PARTY, pickVehicle, haversineKm, validLat, validLng, toCoord, deliveryDistance, parseCartItems, cleanPhone, cleanSearch, sniffImage, makeLimiter, ownerMoves, isToken, CITIES, AREAS, MAX_DELIVERY_KM, cleanCity, areaOf, sameArea };
