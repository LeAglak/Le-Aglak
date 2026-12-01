/* Le'Aglak backend: plain Node.js + Supabase (Postgres).
   Needs Node 22 or newer. The keys live in .env (SUPABASE_URL, SUPABASE_SECRET_KEY).
   Run:  npm start   then open http://localhost:3000 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
try { process.loadEnvFile(); } catch (e) {} /* reads the .env file */
const { createClient } = require('@supabase/supabase-js');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const UP = path.join(__dirname, 'uploads');
const LOCAL_UPLOADS = !!process.env.LOCAL_UPLOADS; /* 1 = keep photos on this computer (development); default = Supabase Storage */
const BUCKET = 'products';
if (LOCAL_UPLOADS) fs.mkdirSync(UP, { recursive: true });
const IS_PROD = process.env.NODE_ENV === 'production';

/* ---------- database (Supabase). The tables are created by schema.sql ---------- */
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) { console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in the .env file'); process.exit(1); }
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
/* run(query) gives the data of a Supabase query, or throws its error */
const run = async (query) => { const { data, error } = await query; if (error) throw error; return data; };

/* ---------- business rules (same numbers as the front end) ---------- */
const { ECO_GOAL, FEES, RANK, PAYMENTS, CATEGORIES, PARTY, pickVehicle, deliveryDistance, parseCartItems, cleanPhone, cleanSearch, sniffImage, makeLimiter, ownerMoves, toCoord, isToken, cleanCity, sameArea, MAX_DELIVERY_KM } = require('./lib/rules');
const { sendMail } = require('./lib/mail');

/* ---------- helpers ---------- */
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (m) => new HttpError(400, m), deny = (m) => new HttpError(403, m || 'Not allowed'), nope = (m) => new HttpError(404, m || 'Not found');
const now = () => Date.now();
const str = (v, max, name, required) => {
  v = typeof v === 'string' ? v.trim() : '';
  if (required && !v) throw bad(name + ' is required');
  if (v.length > max) throw bad(name + ' is too long');
  return v;
};
const scrypt = promisify(crypto.scrypt); /* async, so a login does not freeze the whole server */
const hashPw = async (pw, salt) => (await scrypt(pw, salt, 64)).toString('hex');
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
/* rate limits (per IP / per account / per user) */
const limitLogin = makeLimiter(20, 10 * 60e3), limitLoginMail = makeLimiter(8, 10 * 60e3), limitRegister = makeLimiter(10, 3600e3),
  limitMessage = makeLimiter(30, 10 * 60e3), limitOrder = makeLimiter(30, 3600e3), limitReview = makeLimiter(20, 3600e3),
  limitForgot = makeLimiter(10, 3600e3), limitForgotMail = makeLimiter(3, 3600e3);
const tooMany = () => new HttpError(429, 'Too many tries. Please wait a few minutes and try again.');
async function newUser(role, name, email, phone, password, vehicle) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 100) throw bad('Password must be 8 to 100 characters');
  const salt = crypto.randomBytes(16).toString('hex');
  const { data, error } = await sb.from('users').insert({ role, name, email, phone, hash: await hashPw(password, salt), salt, vehicle: vehicle || null, email_verified: 1 }).select('id').single();
  if (error) { if (error.code === '23505') throw new HttpError(409, 'This email is already registered'); throw error; }
  return data.id;
}
/* the cookie gets the Secure flag on https (set NODE_ENV=production, or TRUST_PROXY=1 behind a proxy that sends x-forwarded-proto) */
const isHttps = (req) => IS_PROD || (!!process.env.TRUST_PROXY && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https');
async function startSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await run(sb.from('sessions').insert({ token, user_id: userId, created: now() }));
  res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 86400}${isHttps(req) ? '; Secure' : ''}`);
}
async function currentUser(req) {
  const m = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  if (!m) return null;
  const s = await run(sb.from('sessions').select('users(id,role,name,email,phone,vehicle,eco,email_verified)').eq('token', m[1]).gt('created', now() - 30 * 86400e3).maybeSingle());
  return (s && s.users) || null;
}
const need = (u, role) => { if (!u) throw new HttpError(401, 'Please log in'); if (role && u.role !== role) throw deny('This page is for ' + role + 's'); return u; };
const publicUser = (u) => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, vehicle: u.vehicle, eco: u.eco, eco_goal: ECO_GOAL, email_verified: !!u.email_verified });
const needBuyer = (u) => { if (!u) throw new HttpError(401, 'Please log in'); if (u.role !== 'customer' && u.role !== 'owner') throw deny('This page is for customers and shop owners'); return u; }; /* a shop owner can also buy from other shops */
const bizOf = (u) => run(sb.from('businesses').select('*').eq('owner_id', u.id).single());
/* turns a database row into what the pages expect (items as a list, joined names as biz / customer) */
const orderOut = ({ businesses, users, courier, order_events, reviews, ...o }) => ({ ...o, items: JSON.parse(o.items),
  ...(courier && { courier_name: courier.name, courier_phone: o.status === 2 ? courier.phone : null }), /* the phone is shared only while the courier has the order */ ...(businesses && { biz: businesses.name, biz_address: businesses.address, biz_city: businesses.city, biz_lat: businesses.lat, biz_lng: businesses.lng }), ...(users && { customer: users.name }),
  ...(order_events && { events: order_events.sort((a, b) => a.created - b.created) }), ...(reviews !== undefined && { reviewed: Array.isArray(reviews) ? reviews.length > 0 : !!reviews }) });
/* notify(userId, text, link): adds a line to that user's bell page. A failure here never breaks the main action. */
const notify = (userId, text, link) => sb.from('notifications').insert({ user_id: userId, text, link: link || null, created: now() }).then(() => {}, () => {});
const statusText = (o, s) => ({ '-2': 'was cancelled', 0: 'was moved back to received', '-1': o.status >= 1 ? 'was cancelled by the shop' : 'was rejected by the shop', 1: o.status >= 2 ? 'is being prepared again' : 'is being prepared', 2: o.mode === 'pickup' ? 'is ready for pick-up' : 'is ready and waits for a courier', 3: o.mode === 'pickup' ? 'was picked up' : 'was delivered' })[s];
const avg = (rows) => rows.length ? Math.round(rows.reduce((s, r) => s + r.rating, 0) / rows.length * 10) / 10 : null;
async function findPromo(bizId, code) { /* a promo code belongs to one business */
  const p = await run(sb.from('promos').select('*').eq('business_id', bizId).eq('code', String(code || '').trim().toUpperCase()).maybeSingle());
  if (!p || !p.active || (p.max_uses && p.uses >= p.max_uses)) throw bad('This promo code is not valid');
  return p;
}

/* ---------- email links: reset the password ---------- */
const APP_URL = () => (process.env.APP_URL || 'http://localhost:' + PORT).replace(/\/+$/, '');
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
const TOKEN_TTL = { reset: 3600e3 };
/* makes a fresh token (the old one of the same kind stops working). Only its hash is stored. */
async function issueToken(userId, purpose) {
  const token = crypto.randomBytes(32).toString('hex');
  await run(sb.from('email_tokens').delete().eq('user_id', userId).eq('purpose', purpose));
  await run(sb.from('email_tokens').insert({ token_hash: sha(token), user_id: userId, purpose, expires: now() + TOKEN_TTL[purpose], created: now() }));
  return token;
}
/* uses a token once: the delete returns the row only to the first caller. Gives the user id, or null. */
async function useToken(token, purpose) {
  if (!isToken(token)) return null;
  const rows = await run(sb.from('email_tokens').delete().eq('token_hash', sha(token)).eq('purpose', purpose).gt('expires', now()).select('user_id'));
  return rows.length ? rows[0].user_id : null;
}
async function sendReset(u) {
  const link = APP_URL() + '/reset.html?token=' + await issueToken(u.id, 'reset');
  await sendMail({ to: u.email, subject: "Reset your password · إعادة تعيين كلمة المرور | Le'Aglak",
    text: `Hi ${u.name},\nOpen this link to choose a new password (valid for 1 hour):\n${link}\n\nأهلاً ${u.name}،\nافتح الرابط ده عشان تختار كلمة مرور جديدة (صالح ساعة):\n${link}\n\nIf you did not ask for this, ignore this email; your password stays the same. · لو مطلبتش ده، تجاهل الرسالة وكلمة مرورك زي ما هي.` });
}
const mailFailed = (what) => (e) => console.error(what + ' email failed:', e.message || e);

/* Photos: checked by their first bytes (not by what the browser says), then stored in Supabase Storage. */
const IMG_MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
async function saveImage(dataUrl) {
  if (!dataUrl) return null;
  const m = /^data:image\/(?:png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) throw bad('Photo must be a PNG, JPG, WEBP or GIF image');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > 1.5 * 1024 * 1024) throw bad('Photo is too big (max 1.5 MB)');
  const kind = sniffImage(buf);
  if (!kind) throw bad('This file is not a real image');
  const file = crypto.randomBytes(12).toString('hex') + '.' + kind;
  if (LOCAL_UPLOADS) { fs.writeFileSync(path.join(UP, file), buf); return '/uploads/' + file; }
  const { error } = await sb.storage.from(BUCKET).upload(file, buf, { contentType: IMG_MIME[kind], upsert: false });
  if (error) { console.error('Photo upload failed:', error.message); throw new HttpError(500, 'Could not save the photo'); }
  return sb.storage.from(BUCKET).getPublicUrl(file).data.publicUrl;
}
async function removeImage(url) { /* never breaks the main action */
  if (!url) return;
  try {
    if (url.startsWith('/uploads/')) fs.unlinkSync(path.join(UP, path.basename(url)));
    else { const i = url.indexOf('/' + BUCKET + '/'); if (i > -1) await sb.storage.from(BUCKET).remove([url.slice(i + BUCKET.length + 2)]); }
  } catch (e) {}
}

/* ---------- assistant: rules first (Arabic + English), Claude as fallback ---------- */
const AR = (t) => /[؀-ۿ]/.test(t);
const say = (t, ar, en) => (AR(t) ? ar : en);
/* lower-case, unify Arabic letter variants and drop diacritics, so "التورتة" and "تورتة" compare equal */
const normAr = (s) => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '');

/* words that point to a category (Arabic and English; English words need a word start so "address" is not "dress") */
const CAT_WORDS = {
  Cakes: /كيك|تورت|جاتو|\bcakes?\b/, Dresses: /فستان|فساتين|ايجار|إيجار|\bdress|\brent/, Decor: /ديكور|بالون|بلالين|زينة|\bdecor|\bballoon/,
  Plants: /نبات|زرع|صبار|\bplants?\b|\bsucculent/, Bakery: /كوكيز|بسكوت|مخبوز|فطير|\bcookie|\bbakery|\bbread/, Gifts: /هدي[ةه]|هدايا|شمع|\bgift|\bcandle/, Handmade: /يدوي|هاند ?ميد|\bhandmade|\bmacrame/
};
/* filler words that must not be used to match products (stored in normAr form) */
const STOP = new Set(['the', 'and', 'for', 'any', 'have', 'you', 'your', 'what', 'under', 'below', 'cheap', 'with', 'how', 'much', 'are', 'can', 'does', 'this', 'that', 'there', 'where', 'when', 'which',
  'please', 'want', 'need', 'get', 'buy', 'order', 'price', 'prices', 'cost', 'not', 'all', 'one', 'egp',
  'عندكم', 'عايز', 'عاوز', 'عايزه', 'عاوزه', 'ايه', 'فيه', 'في', 'من', 'تحت', 'اقل', 'جنيه', 'هل', 'كام', 'ازاي', 'فين', 'لو', 'انا', 'ده', 'دي', 'دا', 'محتاج', 'ممكن', 'لازم', 'سعر', 'اسعار', 'ارخص']);
function queryWords(t) {
  return normAr(t).split(/[^\p{L}\p{N}]+/u).map((w) => (w.length > 4 ? w.replace(/^(?:وال|بال|لل|ال)/, '') : w))
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
}
/* returns null when the text is not about products, else { rows, specific } (specific = a category or a price limit was asked) */
async function searchProducts(t) {
  const lower = t.toLowerCase();
  const cats = Object.keys(CAT_WORDS).filter((c) => CAT_WORDS[c].test(lower));
  const num = /(?:تحت|اقل من|أقل من|under|below|max|<)\s*(\d{2,5})/.exec(lower) || /(\d{2,5})\s*(?:جنيه|egp|le)\b/.exec(lower);
  const max = num ? Number(num[1]) : null;
  const words = queryWords(t);
  const listy = /menu|product|price|cheap|ارخص|أرخص|منتج|سعر|اسعار|أسعار|عندكم/.test(lower);
  if (!cats.length && max == null && !listy && !words.length) return null;
  const rows = (await run(sb.from('products').select('name,price,description,businesses!inner(id,name,category,approved)').eq('available', 1).eq('businesses.approved', 1).eq('businesses.is_open', 1).order('price').limit(500)))
    .map(({ businesses: b, ...p }) => ({ ...p, bid: b.id, biz: b.name, category: b.category }));
  const specific = cats.length > 0 || max != null;
  let hit;
  if (specific) {
    hit = rows.filter((r) => (!cats.length || cats.includes(r.category)) && (max == null || r.price <= max));
  } else if (words.length) { /* plain words: match names; with 3+ words at least 2 must match, so one common word is not enough */
    const need = words.length >= 3 ? 2 : 1;
    const score = (r) => { const h = normAr(r.name + ' ' + r.description + ' ' + r.biz + ' ' + r.category); return words.filter((w) => h.includes(w)).length; };
    hit = rows.map((r) => [r, score(r)]).filter((x) => x[1] >= need).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!hit.length) return null;
  } else { /* "menu", "prices": show the cheapest */
    hit = rows;
  }
  return { rows: hit.slice(0, 5), specific };
}
const withBizId = (r) => `${r.name} (${r.biz}) - EGP ${r.price}`;

/* intents. English words match at a word start only; Arabic words may carry a one-letter/"ال" prefix. */
const arW = (words, whole) => '(?<![\\u0600-\\u06FF])(?:وال|بال|لل|ال|و|ب|ل)?(?:' + words + ')' + (whole ? '(?![\\u0600-\\u06FF])' : '');
const rx = (en, ar, arWhole) => new RegExp('\\b(?:' + en + ')|' + arW(ar, arWhole), 'i');
const INTENTS = [
  ['greet', new RegExp('^\\s*(?:(?:hi|hello|hey|hola)\\b|مرحبا|اهلا|أهلا|السلام|ازيك|إزيك|صباح|مساء)', 'i')],
  ['cancel', rx('cancel', 'الغ|إلغ|كنسل')],
  ['track', rx("track|my orders?\\b|order status|where is my|where's my", 'طلبي|طلباتي|فين الطلب|فين طلب|تتبع|اوردري|أوردري')],
  ['eco', rx('eco\\b|eco-|free\\b|reward|recycl|reus', 'بيئ|مجان|مكاف|اعادة تدوير|إعادة تدوير')],
  ['deliver', rx('deliver|courier|bike|bicycle|vehicle|fees?\\b|shipping', 'توصيل|رسوم|مصاريف|كابتن|مندوب|عجلة|موتوسيكل|شحن')],
  ['pick', rx('pick(?:-| )?up|pickup|collect', 'استلام|استلم|أستلم|اجي اخد|آخد من المحل')],
  ['pack', rx('packag|packing|packs?\\b|boxes|box\\b|carton|paper', 'تغليف|علبة|كرتون')],
  ['promo', rx('promo|coupon|discount|voucher|code\\b', 'كود|خصم|كوبون')],
  ['review', rx('reviews?\\b|rating|stars?\\b', 'تقييم|تقيم|ريفيو|نجوم')],
  ['pay', rx('pay(?:ment|ing|s)?\\b|cash|(?<!gift )card|wallet|visa', 'دفع|كاش|فيزا|محفظة|كارت')],
  ['owner', new RegExp(rx('owners?\\b|human\\b|person\\b|sellers?\\b|agent\\b|talk to|speak to', 'صاحب المحل|بائع|اكلم|أكلم').source + '|' + arW('كلمني|كلم', true), 'i')]
];
const ANSWERS = {
  greet: (t) => say(t, 'أهلاً بيك! اسألني عن الطلبات، التوصيل، الاستلام، المنتجات والأسعار.', 'Hi! Ask me about orders, delivery, pick-up, products and prices.'),
  cancel: (t) => say(t, 'تقدر تلغي الطلب بنفسك من صفحة الطلبات طالما صاحب المحل لسه ما قبلهوش. بعد كده كلّمه من "Chat with owner".', 'You can cancel an order yourself on the Orders page until the shop accepts it. After that, talk to the owner through "Chat with owner".'),
  track: async (t, user) => {
    if (!user) return say(t, 'سجّل دخولك الأول عشان أشوف طلباتك.', 'Log in to see your orders.');
    const os = (await run(sb.from('orders').select('id,status,mode,businesses(name)').eq('customer_id', user.id).order('id', { ascending: false }).limit(3))).map((o) => ({ ...o, name: o.businesses.name }));
    if (!os.length) return say(t, 'مفيش عندك طلبات لسه.', 'You have no orders yet.');
    const word = (o) => {
      const en = o.mode === 'pickup' ? ['received', 'being prepared', 'ready for pick-up', 'picked up'] : ['received', 'being prepared', 'on the way', 'delivered'];
      const ar = o.mode === 'pickup' ? ['اتسجّل', 'بيتجهّز', 'جاهز للاستلام', 'اتسلّم'] : ['اتسجّل', 'بيتجهّز', 'في الطريق', 'اتوصّل'];
      return o.status < 0 ? say(t, 'اتلغى أو اترفض', 'cancelled or rejected') : say(t, ar[o.status], en[o.status]);
    };
    if (os.length === 1) return say(t, `آخر طلب من ${os[0].name} ${word(os[0])}. التفاصيل في صفحة الطلبات.`, `Your latest order from ${os[0].name} is ${word(os[0])}. See the Orders page for details.`);
    return say(t, 'آخر طلباتك:\n', 'Your latest orders:\n') + os.map((o) => `#${o.id} ${o.name}: ${word(o)}`).join('\n') + '\n' + say(t, 'التفاصيل في صفحة الطلبات.', 'See the Orders page for details.');
  },
  eco: (t) => say(t, `المنتجات اللي عليها علامة eco الخضرا بتتحسب لما الطلب يتسلّم. اجمع ${ECO_GOAL} ويبقى التوصيل الجاي مجاني.`, `Items with the green eco tag count once the order is completed. Collect ${ECO_GOAL} and your next delivery is free.`),
  deliver: (t) => say(t, 'العربية بتتحدد حسب المسافة وحجم الطلب: عجلة للمشاوير القصيرة، وبعدين e-bike وسكوتر وموتوسيكل، والسيارة للطلبات الكبيرة. رسوم التوصيل من 15 لـ 50 جنيه.',
    'The courier vehicle depends on distance and order size: bicycle for short trips, then e-bike, scooter, motorcycle, and car for big orders. Fees go from EGP 15 to EGP 50.'),
  pick: (t) => say(t, 'الاستلام من المحل بيظهر في الدفع بس لو صاحب المحل سامح بيه.', 'Pick-up shows at checkout only if the owner allows customers to collect from their place.'),
  pack: (t) => say(t, 'المحلات بتستخدم ورق وكرتون معاد تدويره قد ما تقدر. دوّر على علامة التغليف الخضرا.', 'Businesses use recycled paper and cardboard where possible. Look for the green packaging tag.'),
  pay: (t) => say(t, 'تقدر تدفع كاش أو محفظة إلكترونية أو كارت وقت الطلب.', 'You can pay with cash, mobile wallet or card at checkout.'),
  promo: (t) => say(t, 'أصحاب المحلات بيعملوا أكواد خصم. اكتب الكود في السلة وهيظهر الخصم قبل ما تأكد الطلب.', 'Shops can create promo codes. Type the code in your cart and the discount shows before you order.'),
  review: (t) => say(t, 'بعد ما طلبك يتسلّم تقدر تقيّمه من صفحة الطلبات. التقييمات بتظهر في صفحة المحل.', 'After an order is delivered you can rate it on the Orders page. Reviews show on the shop page.'),
  owner: (t) => say(t, 'افتح "Chat with owner" من صفحة المحل عشان تكلّم صاحبه مباشرة.', 'Open "Chat with owner" to talk to the business directly.')
};

/* Returns the rule answers that fit the message: [] = no rule, 1 = clear answer, 2+ = mixed question (Claude gets it if available). */
async function ruleParts(text, user) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return [];
  const hit = new Set(INTENTS.filter((i) => i[1].test(t)).map((i) => i[0]));
  if (hit.has('cancel')) hit.delete('track');
  if (hit.has('eco')) hit.delete('deliver'); /* the eco answer already explains free delivery */
  const found = await searchProducts(t);
  const addSearch = !!found && (found.specific || hit.size === 0);
  if (hit.size > 1 || (addSearch && hit.size)) hit.delete('greet');
  const parts = await Promise.all([...hit].map((k) => ANSWERS[k](t, user)));
  if (addSearch) parts.push(found.rows.length ? say(t, 'دي أقرب نتايج:\n', 'Here is what I found:\n') + found.rows.map(withBizId).join('\n') : say(t, 'مفيش منتجات بالمواصفات دي دلوقتي.', 'No products match that right now.'));
  return parts;
}

/* Claude fallback. Needs ANTHROPIC_API_KEY; without it the assistant just uses the rules. Limited per visitor to protect the bill. */
const llmHits = new Map();
function llmAllowed(key) {
  const t = now(), arr = (llmHits.get(key) || []).filter((x) => t - x < 3600e3);
  if (arr.length >= 20) { llmHits.set(key, arr); return false; }
  arr.push(t); llmHits.set(key, arr); return true;
}
setInterval(() => { /* forget visitors whose last call is over an hour old, so the map does not grow forever */
  const t = now();
  for (const [k, a] of llmHits) { const f = a.filter((x) => t - x < 3600e3); if (f.length) llmHits.set(k, f); else llmHits.delete(k); }
}, 600e3).unref();
/* Who counts as "one visitor": the logged-in user, else the IP. Behind a proxy set TRUST_PROXY=1 so the real IP (x-forwarded-for) is used. */
function clientKey(req, user) {
  if (user) return 'u' + user.id;
  const fwd = process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
  return fwd || req.socket.remoteAddress;
}
async function llmReply(text, history, user) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  let prods = (await run(sb.from('products').select('name,price,pack,businesses!inner(name,category,address,pickup,approved)').eq('available', 1).eq('businesses.approved', 1).eq('businesses.is_open', 1).order('business_id').limit(300)))
    .map(({ businesses: b, ...p }) => ({ ...p, biz: b.name, category: b.category, address: b.address, pickup: b.pickup }));
  if (prods.length > 80) { /* too many for the prompt: keep the ones that look related to the question first */
    const words = queryWords(text);
    const score = (p) => { const h = normAr(p.name + ' ' + p.biz + ' ' + p.category); return words.filter((w) => h.includes(w)).length; };
    prods = prods.map((p, i) => [p, score(p), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 80).map((x) => x[0]);
  }
  let ctx = 'Businesses and products:\n' + prods.map((p) => `- ${p.name}, EGP ${p.price}, ${p.biz} (${p.category}, ${p.address || ''}, pick-up ${p.pickup ? 'yes' : 'no'}), packaging: ${p.pack || 'n/a'}`).join('\n');
  if (user && user.role === 'customer') {
    const os = (await run(sb.from('orders').select('id,status,mode,total,businesses(name)').eq('customer_id', user.id).order('id', { ascending: false }).limit(3))).map((o) => ({ ...o, biz: o.businesses.name }));
    ctx += '\nThis customer\'s latest orders (status 0 received, 1 preparing, 2 on the way/ready, 3 done, -1 rejected):\n' + (os.map((o) => `- #${o.id} ${o.biz} ${o.mode} EGP ${o.total} status ${o.status}`).join('\n') || 'none');
  }
  const system = `You are the assistant of Le'Aglak, an Egyptian marketplace for home businesses. Answer in the user's language (Arabic or English), in 1 to 3 short sentences. Use only the facts below and the rules: delivery fees EGP 15 to 50 by vehicle (bicycle, e-bike, scooter, motorcycle, car); eco items count when an order is completed and ${ECO_GOAL} of them give free delivery; pick-up only if the owner allows it; payment by cash, wallet or card. If you do not know, say so and suggest "Chat with owner". Never invent products, prices or order details.\n\n${ctx}`;
  const msgs = (Array.isArray(history) ? history : []).slice(-6).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
    .map((m) => ({ role: m.role, content: m.text.slice(0, 500) }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const clean = []; msgs.forEach((m) => { if (!clean.length || clean[clean.length - 1].role !== m.role) clean.push(m); });
  if (clean.length && clean[clean.length - 1].role === 'user') clean.pop();
  clean.push({ role: 'user', content: text });
  try {
    const r = await fetch(process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 400, system, messages: clean })
    });
    if (!r.ok) { console.error('LLM error', r.status); return null; }
    const j = await r.json();
    return (j.content || []).map((c) => c.text || '').join('').trim() || null;
  } catch (e) { console.error('LLM failed:', e.message); return null; }
}
async function botReply(text, user, history, key) {
  text = String(text || '').slice(0, 500);
  if (!text.trim()) return say(text, 'اكتب سؤالك الأول.', 'Type a message first.');
  const parts = await ruleParts(text, user);
  if (parts.length === 1) return parts[0]; /* a clear rule answer */
  if (process.env.ANTHROPIC_API_KEY) { /* no rule, or a mixed question: ask Claude */
    if (!llmAllowed(key)) {
      if (parts.length) return parts.join('\n\n');
      return say(text, 'وصلت للحد المسموح من الردود الذكية دلوقتي. جرّب بعد شوية أو افتح "Chat with owner".', 'You have reached the limit of smart replies for now. Try again later or open "Chat with owner".');
    }
    const r = await llmReply(text, history, user);
    if (r) return r;
  }
  if (parts.length) return parts.join('\n\n');
  console.log('BOT_UNANSWERED', JSON.stringify(text)); /* check these in the log to add new rules */
  return say(text, 'مش متأكد من ده. جرّب "Chat with owner" لو سؤالك عن منتج معين.', 'I am not sure about that. Try "Chat with owner" for questions about a specific product.');
}

/* ---------- API routes: [method, pattern, handler] ---------- */
const routes = [];
const route = (m, p, h) => routes.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), h]);
/* calls a database function from schema_v3.sql; its "raise exception" texts become clean 400 / 409 answers */
async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) { if (error.code === 'P0001') throw bad(error.message); if (error.code === 'LA409') throw new HttpError(409, error.message); throw error; }
  return data;
}
const cookieToken = (req) => { const m = /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || ''); return m ? m[1] : null; };
const ecoOf = (pack) => (/recycled|cardboard|reusable|reuse|paper/i.test(pack) ? 1 : 0);
const phoneOf = (p, required) => { const v = cleanPhone(p); if (!v && required) throw bad('Enter a valid phone number'); return v; };

/* tell every courier whose vehicle fits that an order waits for them */
function notifyCouriers(o, bizName) {
  return sb.from('users').select('id,vehicle').eq('role', 'courier').then(({ data }) => {
    const need = RANK.indexOf(o.vehicle), t = now();
    const rows = (data || []).filter((c) => RANK.indexOf(c.vehicle) >= need)
      .map((c) => ({ user_id: c.id, text: 'New delivery #' + o.id + ' from ' + bizName + ' · you earn EGP ' + o.courier_pay, link: 'courier-dashboard.html', created: t }));
    return rows.length ? sb.from('notifications').insert(rows) : null;
  }).then(() => {}, () => {});
}

/* ----- account ----- */
route('POST', '/api/register', async ({ req, body, res }) => {
  if (!limitRegister(clientKey(req))) throw tooMany();
  const role = body.role;
  if (!['customer', 'owner', 'courier'].includes(role)) throw bad('Choose a role');
  const name = str(body.name, 80, 'Name', true), email = str(body.email, 120, 'Email', true).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email');
  const phone = phoneOf(body.phone, true);
  let vehicle = null;
  if (role === 'courier') { vehicle = body.vehicle; if (!RANK.includes(vehicle)) throw bad('Choose a vehicle'); }
  const bizName = role === 'owner' ? str(body.business, 80, 'Business name', true) : '';
  const address = role === 'owner' ? str(body.address, 200, 'Business address', true) : '';
  let category = body.category; if (role === 'owner' && !CATEGORIES.includes(category)) category = 'Other';
  const city = role === 'owner' ? cleanCity(body.city) : null;
  if (role === 'owner' && !city) throw bad('Choose the city of your business');
  const id = await newUser(role, name, email, phone, body.password, vehicle);
  if (role === 'owner') { /* a new shop waits for an admin to approve it */
    try { await run(sb.from('businesses').insert({ owner_id: id, name: bizName, address, category, pickup: body.pickup ? 1 : 0, city, approved: 0 })); }
    catch (e) { await sb.from('users').delete().eq('id', id); throw e; } /* no business, so remove the new user too */
  }
  await startSession(req, res, id);
  return { role, pending: role === 'owner' };
});
route('POST', '/api/login', async ({ req, body, res }) => {
  const email = str(body.email, 120, 'Email', true).toLowerCase();
  if (!limitLogin(clientKey(req)) || !limitLoginMail(email)) throw tooMany();
  const u = await run(sb.from('users').select('*').eq('email', email).maybeSingle());
  const pw = String(body.password || '').slice(0, 100);
  const good = u ? sameHash(await hashPw(pw, u.salt), u.hash) : (await hashPw(pw, '0'.repeat(32)), false); /* same work for unknown emails */
  if (!good) throw new HttpError(401, 'Wrong email or password');
  limitLoginMail.reset(email);
  await startSession(req, res, u.id);
  return { role: u.role };
});
route('POST', '/api/logout', async ({ req, res }) => {
  const t = cookieToken(req);
  if (t) await run(sb.from('sessions').delete().eq('token', t));
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return { ok: true };
});
/* ----- password reset ----- */
route('POST', '/api/forgot', async ({ req, body }) => { /* same answer whether the email exists or not, so nobody can test who has an account */
  if (!limitForgot(clientKey(req))) throw tooMany();
  const email = str(body.email, 120, 'Email', true).toLowerCase();
  if (limitForgotMail(email)) {
    const u = await run(sb.from('users').select('id,name,email').eq('email', email).maybeSingle());
    if (u && !u.email.endsWith('@deleted.invalid')) sendReset(u).catch(mailFailed('Reset')); /* not awaited: the answer time does not tell if the email exists */
  }
  return { ok: true };
});
route('POST', '/api/reset', async ({ req, body }) => {
  if (!limitLogin(clientKey(req))) throw tooMany();
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 100) throw bad('Password must be 8 to 100 characters'); /* checked first, so a typo does not use up the link */
  const id = await useToken(body.token, 'reset');
  if (!id) throw bad('This link is not valid any more. Ask for a new one.');
  const salt = crypto.randomBytes(16).toString('hex');
  /* the link came to the mailbox, so the email is proven too */
  await run(sb.from('users').update({ salt, hash: await hashPw(body.password, salt), email_verified: 1 }).eq('id', id));
  await run(sb.from('sessions').delete().eq('user_id', id)); /* every device is logged out */
  await run(sb.from('email_tokens').delete().eq('user_id', id));
  return { ok: true };
});
route('GET', '/api/me', ({ user }) => ({ user: user ? publicUser(user) : null }));
route('PATCH', '/api/me', async ({ req, user, body }) => { /* profile: name, phone, vehicle (couriers), password */
  need(user);
  const patch = {};
  if (body.name !== undefined) patch.name = str(body.name, 80, 'Name', true);
  if (body.phone !== undefined) patch.phone = phoneOf(body.phone, true);
  if (body.vehicle !== undefined) { need(user, 'courier'); if (!RANK.includes(body.vehicle)) throw bad('Choose a vehicle'); patch.vehicle = body.vehicle; }
  if (body.new_password !== undefined) {
    if (!limitLoginMail('pw' + user.id)) throw tooMany();
    const full = await run(sb.from('users').select('hash,salt').eq('id', user.id).single());
    if (!sameHash(await hashPw(String(body.current_password || '').slice(0, 100), full.salt), full.hash)) throw bad('Your current password is wrong');
    if (typeof body.new_password !== 'string' || body.new_password.length < 8 || body.new_password.length > 100) throw bad('Password must be 8 to 100 characters');
    patch.salt = crypto.randomBytes(16).toString('hex'); patch.hash = await hashPw(body.new_password, patch.salt);
  }
  if (!Object.keys(patch).length) throw bad('Nothing to change');
  await run(sb.from('users').update(patch).eq('id', user.id));
  if (patch.hash) await run(sb.from('sessions').delete().eq('user_id', user.id).neq('token', cookieToken(req) || '')); /* other devices are logged out */
  return { ok: true };
});
route('POST', '/api/me/delete', async ({ res, user, body }) => { /* the account is anonymised; old orders stay for the shops' books */
  need(user); if (user.role === 'admin') throw deny('Admin accounts cannot be deleted here');
  const full = await run(sb.from('users').select('hash,salt').eq('id', user.id).single());
  if (!sameHash(await hashPw(String(body.password || '').slice(0, 100), full.salt), full.hash)) throw bad('Wrong password');
  let active;
  if (user.role === 'owner') { const b = await bizOf(user); active = sb.from('orders').select('id', { count: 'exact', head: true }).eq('business_id', b.id); }
  else active = sb.from('orders').select('id', { count: 'exact', head: true }).eq(user.role === 'courier' ? 'courier_id' : 'customer_id', user.id);
  const { count, error } = await active.in('status', [0, 1, 2]);
  if (error) throw error;
  if (count) throw bad('Finish or cancel your active orders first');
  const rnd = () => crypto.randomBytes(16).toString('hex');
  await run(sb.from('users').update({ name: 'Deleted user', email: 'deleted-' + user.id + '@deleted.invalid', phone: null, hash: rnd(), salt: rnd() }).eq('id', user.id));
  await run(sb.from('sessions').delete().eq('user_id', user.id));
  if (user.role === 'owner') await run(sb.from('businesses').update({ approved: 0 }).eq('owner_id', user.id));
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return { ok: true };
});

/* ----- browsing (search, filters and pages are done by the database) ----- */
route('GET', '/api/businesses', async ({ url, user }) => {
  const p = url.searchParams, cat = p.get('category'), q = cleanSearch(p.get('q'));
  const limit = Math.min(60, Math.max(1, parseInt(p.get('limit'), 10) || 24)), page = Math.max(1, parseInt(p.get('page'), 10) || 1);
  const empty = { businesses: [], total: 0, page: 1, pages: 1 };
  let query = sb.from('business_cards').select('*', { count: 'exact' }).eq('approved', 1);
  if (cat) query = query.eq('category', cat);
  else if (p.get('party') === '0') query = query.not('category', 'in', '(' + PARTY.join(',') + ')');
  if (p.get('eco') === '1') query = query.gt('eco_products', 0);
  if (p.get('pickup') === '1') query = query.eq('pickup', 1);
  if (p.get('fav') === '1') {
    if (!user || user.role !== 'customer') return empty;
    const ids = (await run(sb.from('favorites').select('business_id').eq('customer_id', user.id))).map((f) => f.business_id);
    if (!ids.length) return empty;
    query = query.in('id', ids);
  }
  if (q) query = query.or(['name', 'address', 'category', 'items'].map((c) => c + '.ilike.%' + q + '%').join(','));
  const sort = p.get('sort');
  query = query.order('is_open', { ascending: false }); /* open shops first, closed ones at the end */
  if (sort === 'rating') query = query.order('rating', { ascending: false, nullsFirst: false }).order('id');
  else if (sort === 'price') query = query.order('from_price', { ascending: true, nullsFirst: false }).order('id');
  else if (sort === 'new') query = query.order('id', { ascending: false });
  else query = query.order('id');
  const { data, error, count } = await query.range((page - 1) * limit, page * limit - 1);
  if (error) throw error;
  return { businesses: data.map((b) => ({ ...b, rating: b.rating == null ? null : Number(b.rating) })), total: count || 0, page, pages: Math.max(1, Math.ceil((count || 0) / limit)) };
});
route('GET', '/api/businesses/:id', async ({ params, user }) => {
  const { owner_id, ...b } = (await run(sb.from('businesses').select('id,name,address,city,category,pickup,hours,max_orders,approved,is_open,owner_id').eq('id', Number(params.id) || 0).maybeSingle())) || {};
  if (!b.id) throw nope('Business not found');
  const mine = user && (user.role === 'admin' || (user.role === 'owner' && owner_id === user.id));
  if (!b.approved && !mine) throw nope('Business not found');
  if (!b.is_open && !mine) return { business: { id: b.id, name: b.name, address: b.address, category: b.category, is_open: 0, rating: null, review_count: 0 }, products: [], reviews: [], fav: false, closed: true }; /* closed: no products, no cart */
  const reviews = (await run(sb.from('reviews').select('id,rating,text,reply,created,users(name)').eq('business_id', b.id).order('id', { ascending: false }).limit(100)))
    .map(({ users, ...r }) => ({ ...r, customer: users.name.split(' ')[0] }));
  const fav = user && user.role === 'customer' ? (await run(sb.from('favorites').select('business_id').eq('customer_id', user.id).eq('business_id', b.id))).length > 0 : false;
  let pq = sb.from('products').select('id,name,price,description,pack,eco,image,available').eq('business_id', b.id).order('id');
  if (!mine) pq = pq.eq('available', 1);
  return { business: { ...b, rating: avg(reviews), review_count: reviews.length }, products: await run(pq), reviews, fav, mine: !!(user && user.role === 'owner' && owner_id === user.id) };
});

/* ----- customer orders ----- */
route('POST', '/api/orders', async ({ user, body }) => {
  needBuyer(user);
  if (!limitOrder('o' + user.id)) throw tooMany();
  const cart = parseCartItems(body.items);
  if (!cart) throw bad('Your cart is empty');
  const first = await run(sb.from('products').select('business_id').eq('id', cart[0].id).maybeSingle());
  if (!first) throw bad('A product in your cart is no longer available');
  const biz = await run(sb.from('businesses').select('id,owner_id,name,lat,lng,is_open,city').eq('id', first.business_id).single());
  if (biz.owner_id === user.id) throw bad('You cannot order from your own shop');
  if (!biz.is_open) throw new HttpError(409, biz.name + ' is closed right now. Please try again when it opens.');
  const mode = body.mode;
  if (!['delivery', 'pickup'].includes(mode)) throw bad('Choose delivery or pick-up');
  const pay = PAYMENTS.includes(body.pay) ? body.pay : PAYMENTS[0];
  const address = mode === 'delivery' ? str(body.address, 200, 'Delivery address', true) : '';
  const phone = cleanPhone(body.phone) || cleanPhone(user.phone);
  if (!phone) throw bad('Enter a phone number so the shop and courier can reach you');
  let vehicle = '', fee = 0, km = null, lat = null, lng = null;
  if (mode === 'delivery') { /* the server decides the distance when both places have GPS; it never trusts the browser alone */
    /* delivery stays inside one area: the customer's city must match the shop's city */
    const cc = cleanCity(body.city);
    if (!cc) throw bad('Choose your city for delivery');
    if (biz.city && !sameArea(cc, biz.city)) throw bad(biz.name + ' is in ' + biz.city + ' and cannot deliver to ' + cc + '. Choose pick-up instead, or order from a shop in ' + cc + '.');
    const d = deliveryDistance(biz, body);
    if (d.km > MAX_DELIVERY_KM) throw bad('This address is too far from the shop for delivery (' + d.km + ' km). Choose pick-up instead.');
    vehicle = pickVehicle(d.km, cart.reduce((s, i) => s + i.qty, 0)); fee = FEES[vehicle]; km = d.km;
    lat = toCoord(body.lat, 90); lng = toCoord(body.lng, 180);
  }
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const r = await rpc('place_order', { p_customer: user.id, p_business: biz.id, p_items: cart, p_mode: mode, p_address: address, p_phone: phone, p_pay: pay,
    p_vehicle: vehicle, p_fee: fee, p_distance: km, p_lat: lat, p_lng: lng, p_reward: !!body.reward, p_promo: body.promo ? String(body.promo).slice(0, 20) : '',
    p_goal: ECO_GOAL, p_day_start: dayStart.getTime() });
  notify(r.owner_id, 'New order #' + r.id + ' · EGP ' + r.total, 'owner-dashboard.html');
  return { id: r.id, total: r.total, fee: r.fee, discount: r.discount, vehicle: r.vehicle };
});
route('GET', '/api/orders', async ({ user }) => {
  needBuyer(user);
  return { orders: (await run(sb.from('orders').select('*,businesses(name,address,city,lat,lng),courier:users!courier_id(name,phone),order_events(status,created),reviews(id)').eq('customer_id', user.id).order('id', { ascending: false }).limit(100))).map(orderOut) };
});
route('POST', '/api/orders/:id/cancel', async ({ user, params }) => { /* the customer can cancel until the shop accepts */
  needBuyer(user);
  const o = await run(sb.from('orders').select('id,business_id,businesses(owner_id)').eq('id', Number(params.id) || 0).eq('customer_id', user.id).maybeSingle());
  if (!o) throw nope('Order not found');
  const done = await rpc('advance_order', { p_order: o.id, p_from: 0, p_to: -2, p_goal: ECO_GOAL });
  if (!done) throw new HttpError(409, 'The shop already accepted this order. Please chat with the owner to cancel it.');
  notify(o.businesses.owner_id, 'Order #' + o.id + ' was cancelled by the customer', 'owner-dashboard.html');
  return { ok: true };
});

/* ----- owner ----- */
route('GET', '/api/my/business', async ({ user }) => {
  need(user, 'owner'); const b = await bizOf(user);
  return { business: b, products: await run(sb.from('products').select('*').eq('business_id', b.id).order('id')) };
});
route('PUT', '/api/my/business', async ({ user, body }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const max = body.max_orders === '' || body.max_orders == null ? null : Math.max(1, Math.floor(Number(body.max_orders)) || 1);
  const patch = { pickup: body.pickup ? 1 : 0, hours: str(body.hours, 80, 'Hours'), max_orders: max, address: str(body.address, 200, 'Address') || b.address, name: str(body.name, 80, 'Name') || b.name };
  if (body.lat !== undefined) { /* the shop's GPS point, used to work out the delivery distance */
    const lat = toCoord(body.lat, 90), lng = toCoord(body.lng, 180);
    if ((body.lat !== null && body.lat !== '' && lat == null) || (lat == null) !== (lng == null)) throw bad('Location is not valid');
    patch.lat = lat; patch.lng = lng;
  }
  if (body.city !== undefined) { const c = cleanCity(body.city); if (!c) throw bad('Choose the city of your business'); patch.city = c; }
  await run(sb.from('businesses').update(patch).eq('id', b.id));
  return { ok: true };
});
route('PATCH', '/api/my/business/open', async ({ user, body }) => { /* one tap: open or close the shop */
  need(user, 'owner'); const b = await bizOf(user);
  const open = body.open ? 1 : 0;
  await run(sb.from('businesses').update({ is_open: open }).eq('id', b.id));
  return { is_open: open };
});
route('GET', '/api/my/competitors', async ({ user }) => { /* other approved shops in the same category, with what they sell */
  need(user, 'owner'); const b = await bizOf(user);
  const shops = (await run(sb.from('business_cards').select('id,name,address,category,pickup,hours,rating,review_count,from_price,eco_products,is_open').eq('approved', 1).eq('category', b.category).neq('id', b.id).order('rating', { ascending: false, nullsFirst: false }).limit(30)))
    .map((c) => ({ ...c, rating: c.rating == null ? null : Number(c.rating), products: [] }));
  if (shops.length) {
    const prods = await run(sb.from('products').select('id,business_id,name,price,image,eco').in('business_id', shops.map((c) => c.id)).eq('available', 1).order('id').limit(600));
    const by = {}; shops.forEach((c) => { by[c.id] = c; });
    prods.forEach((p) => { const c = by[p.business_id]; if (c && c.products.length < 8) c.products.push({ id: p.id, name: p.name, price: p.price, image: p.image, eco: p.eco }); });
  }
  return { category: b.category, competitors: shops };
});
route('POST', '/api/my/products', async ({ user, body }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const name = str(body.name, 80, 'Name', true), price = Number(body.price);
  if (!Number.isInteger(price) || price < 1 || price > 1e6) throw bad('Price must be a whole number of at least 1 EGP');
  const pack = str(body.pack, 60, 'Packaging') || 'Other';
  const image = await saveImage(body.image);
  try {
    const p = await run(sb.from('products').insert({ business_id: b.id, name, price, description: str(body.description, 300, 'Description'), pack, eco: ecoOf(pack), image }).select('id').single());
    return { id: p.id };
  } catch (e) { await removeImage(image); throw e; }
});
route('PATCH', '/api/my/products/:id', async ({ user, params, body }) => { /* edit, hide or show a product */
  need(user, 'owner'); const b = await bizOf(user);
  const p = await run(sb.from('products').select('id,image').eq('id', Number(params.id) || 0).eq('business_id', b.id).maybeSingle());
  if (!p) throw nope('Product not found');
  const patch = {};
  if (body.name !== undefined) patch.name = str(body.name, 80, 'Name', true);
  if (body.price !== undefined) { const price = Number(body.price); if (!Number.isInteger(price) || price < 1 || price > 1e6) throw bad('Price must be a whole number of at least 1 EGP'); patch.price = price; }
  if (body.description !== undefined) patch.description = str(body.description, 300, 'Description');
  if (body.pack !== undefined) { patch.pack = str(body.pack, 60, 'Packaging') || 'Other'; patch.eco = ecoOf(patch.pack); }
  if (body.available !== undefined) patch.available = body.available ? 1 : 0;
  let fresh = null;
  if (body.image) { fresh = await saveImage(body.image); patch.image = fresh; } else if (body.remove_image) patch.image = null;
  if (!Object.keys(patch).length) throw bad('Nothing to change');
  try { await run(sb.from('products').update(patch).eq('id', p.id)); } catch (e) { await removeImage(fresh); throw e; }
  if ('image' in patch && p.image) await removeImage(p.image);
  return { ok: true };
});
route('DELETE', '/api/my/products/:id', async ({ user, params }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const gone = await run(sb.from('products').delete().eq('id', Number(params.id) || 0).eq('business_id', b.id).select('image'));
  for (const g of gone) await removeImage(g.image);
  return { ok: true };
});
route('GET', '/api/my/orders', async ({ user }) => {
  need(user, 'owner'); const b = await bizOf(user);
  return { orders: (await run(sb.from('orders').select('*,users!customer_id(name),courier:users!courier_id(name,phone)').eq('business_id', b.id).order('id', { ascending: false }).limit(200))).map(orderOut) };
});
route('PATCH', '/api/orders/:id', async ({ user, params, body }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const o = await run(sb.from('orders').select('*').eq('id', Number(params.id) || 0).eq('business_id', b.id).maybeSingle());
  if (!o) throw nope('Order not found');
  const s = Number(body.status);
  if (!ownerMoves(o).includes(s)) throw bad('This order cannot move to that status');
  const done = await rpc('advance_order', { p_order: o.id, p_from: o.status, p_to: s, p_goal: ECO_GOAL });
  if (!done) throw new HttpError(409, s < o.status && o.mode === 'delivery' && o.status === 2 ? 'A courier already took this order' : 'This order just changed. Refresh the page.');
  notify(o.customer_id, 'Your order #' + o.id + ' ' + statusText(o, s) + (s === 2 && o.mode === 'pickup' && b.address ? ' at ' + b.address : ''), 'orders.html');
  if (s === 2 && o.mode === 'delivery') notifyCouriers(o, b.name);
  return { ok: true };
});

/* ----- courier ----- */
route('GET', '/api/courier/orders', async ({ user }) => {
  need(user, 'courier');
  const mine = RANK.indexOf(user.vehicle);
  /* the street address and phone stay hidden until the courier takes the order */
  const ready = (await run(sb.from('orders').select('id,items,vehicle,courier_pay,distance_km,businesses(name,address)').eq('mode', 'delivery').eq('status', 2).is('courier_id', null).order('id')))
    .filter((o) => RANK.indexOf(o.vehicle) <= mine).map(({ businesses, ...o }) => ({ ...o, items: JSON.parse(o.items), biz: businesses.name, biz_address: businesses.address }));
  const active = (await run(sb.from('orders').select('id,items,address,phone,vehicle,courier_pay,pay,total,businesses(name,address)').eq('courier_id', user.id).eq('status', 2).order('id')))
    .map(({ businesses, ...o }) => ({ ...o, items: JSON.parse(o.items), biz: businesses.name, biz_address: businesses.address }));
  const done = await run(sb.from('orders').select('courier_pay').eq('courier_id', user.id).eq('status', 3));
  return { ready, active, done: done.length, earnings: done.reduce((s, o) => s + o.courier_pay, 0) };
});
route('POST', '/api/courier/orders/:id/take', async ({ user, params }) => {
  need(user, 'courier');
  const o = await run(sb.from('orders').select('*,businesses(name,owner_id)').eq('id', Number(params.id) || 0).maybeSingle());
  if (!o || o.mode !== 'delivery' || o.status !== 2 || o.courier_id) throw new HttpError(409, 'This order is no longer available');
  if (RANK.indexOf(o.vehicle) > RANK.indexOf(user.vehicle)) throw deny('Your vehicle is too small for this order');
  const got = await run(sb.from('orders').update({ courier_id: user.id, picked_at: now() }).eq('id', o.id).eq('status', 2).is('courier_id', null).select('id'));
  if (!got.length) throw new HttpError(409, 'This order is no longer available'); /* another courier was faster */
  notify(o.customer_id, 'Courier ' + user.name + ' picked up your order #' + o.id + ' and is on the way', 'orders.html');
  notify(o.businesses.owner_id, 'Courier ' + user.name + ' took order #' + o.id, 'owner-dashboard.html');
  return { ok: true };
});
route('POST', '/api/courier/orders/:id/release', async ({ user, params }) => { /* a courier can give an order back */
  need(user, 'courier');
  const got = await run(sb.from('orders').update({ courier_id: null, picked_at: null }).eq('id', Number(params.id) || 0).eq('courier_id', user.id).eq('status', 2).select('id,vehicle,courier_pay,businesses(name,owner_id)'));
  if (!got.length) throw bad('You can only give back an order you took');
  notify(got[0].businesses.owner_id, 'The courier gave order #' + got[0].id + ' back. Waiting for another courier.', 'owner-dashboard.html');
  notifyCouriers(got[0], got[0].businesses.name);
  return { ok: true };
});
route('POST', '/api/courier/orders/:id/deliver', async ({ user, params }) => {
  need(user, 'courier');
  const o = await rpc('advance_order', { p_order: Number(params.id) || 0, p_from: 2, p_to: 3, p_goal: ECO_GOAL, p_courier: user.id });
  if (!o) throw bad('You can only deliver orders you took');
  notify(o.customer_id, 'Your order #' + o.id + ' was delivered. Tell others how it was: rate it!', 'orders.html');
  const owner = await run(sb.from('businesses').select('owner_id').eq('id', o.business_id).single());
  notify(owner.owner_id, 'Order #' + o.id + ' was delivered', 'owner-dashboard.html');
  return { ok: true };
});


/* ----- live tracking: the courier shares his position, the customer and the shop owner watch it on a map ----- */
route('POST', '/api/courier/location', async ({ user, body }) => { /* the courier's phone sends this every few seconds while he has an order */
  need(user, 'courier');
  const lat = toCoord(body.lat, 90), lng = toCoord(body.lng, 180);
  if (lat == null || lng == null) throw bad('Location is not valid');
  const got = await run(sb.from('orders').update({ courier_lat: lat, courier_lng: lng, courier_loc_at: now() }).eq('courier_id', user.id).eq('status', 2).select('id'));
  return { ok: true, orders: got.length };
});
route('GET', '/api/orders/:id/track', async ({ user, params }) => { /* customer, shop owner and courier of this order only */
  if (!user) throw new HttpError(401, 'Please log in');
  const o = await run(sb.from('orders').select('id,status,mode,address,phone,lat,lng,customer_id,courier_id,courier_lat,courier_lng,courier_loc_at,picked_at,businesses(name,address,city,lat,lng,owner_id),courier:users!courier_id(name,phone),users!customer_id(name,phone)').eq('id', Number(params.id) || 0).maybeSingle());
  if (!o) throw nope('Order not found');
  const role = o.customer_id === user.id ? 'customer' : o.businesses.owner_id === user.id ? 'owner' : o.courier_id === user.id ? 'courier' : user.role === 'admin' ? 'admin' : null;
  if (!role) throw nope('Order not found');
  const live = o.mode === 'delivery' && o.status === 2 && o.courier_id && o.courier_lat != null;
  return { id: o.id, role, status: o.status, mode: o.mode, picked_at: o.picked_at,
    shop: { name: o.businesses.name, address: o.businesses.address, city: o.businesses.city, lat: o.businesses.lat, lng: o.businesses.lng },
    customer: { name: o.users.name, address: o.address, lat: o.lat, lng: o.lng, phone: role === 'customer' ? null : o.phone },
    courier: o.courier_id ? { name: o.courier.name, phone: o.status === 2 ? o.courier.phone : null, lat: live ? o.courier_lat : null, lng: live ? o.courier_lng : null, at: live ? o.courier_loc_at : null } : null };
});
route('POST', '/api/orders/:id/location', async ({ user, params, body }) => { /* the customer fixes the delivery point of an open order */
  needBuyer(user);
  const lat = toCoord(body.lat, 90), lng = toCoord(body.lng, 180);
  if (lat == null || lng == null) throw bad('Location is not valid');
  const got = await run(sb.from('orders').update({ lat, lng }).eq('id', Number(params.id) || 0).eq('customer_id', user.id).eq('mode', 'delivery').in('status', [0, 1, 2]).select('id'));
  if (!got.length) throw bad('This order is closed or is not a delivery order');
  return { ok: true };
});

/* ----- chat ----- */
route('GET', '/api/messages', async ({ user, url }) => {
  need(user, 'customer');
  const b = Number(url.searchParams.get('business')) || 0;
  return { messages: await run(sb.from('messages').select('sender,text,created').eq('business_id', b).eq('customer_id', user.id).order('id').limit(300)) };
});
route('POST', '/api/messages', async ({ user, body }) => {
  need(user, 'customer');
  if (!limitMessage('m' + user.id)) throw tooMany();
  const b = await run(sb.from('businesses').select('id,owner_id').eq('id', Number(body.business) || 0).eq('approved', 1).maybeSingle());
  if (!b) throw nope('Business not found');
  await run(sb.from('messages').insert({ business_id: b.id, customer_id: user.id, sender: 'customer', text: str(body.text, 1000, 'Message', true), created: now() }));
  notify(b.owner_id, user.name + ' sent you a message', 'owner-dashboard.html');
  return { ok: true };
});
route('GET', '/api/my/messages', async ({ user }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const rows = await run(sb.from('messages').select('customer_id,sender,text,created,users(name)').eq('business_id', b.id).order('id', { ascending: false }).limit(300));
  return { messages: rows.reverse().map(({ users, ...m }) => ({ ...m, customer: users.name })) };
});
route('POST', '/api/my/messages', async ({ user, body }) => {
  need(user, 'owner'); const b = await bizOf(user);
  if (!limitMessage('m' + user.id)) throw tooMany();
  const c = await run(sb.from('users').select('id').eq('id', Number(body.customer) || 0).eq('role', 'customer').maybeSingle());
  if (!c) throw nope('Customer not found');
  const talked = async (table) => (await run(sb.from(table).select('id').eq('business_id', b.id).eq('customer_id', c.id).limit(1))).length > 0;
  if (!(await talked('messages')) && !(await talked('orders'))) throw deny('This customer has not contacted your business');
  await run(sb.from('messages').insert({ business_id: b.id, customer_id: c.id, sender: 'owner', text: str(body.text, 1000, 'Message', true), created: now() }));
  notify(c.id, b.name + ' replied to your message', 'chatbot.html?tab=owner&business=' + b.id);
  return { ok: true };
});

/* ----- favorites (customer) ----- */
route('GET', '/api/favorites', async ({ user }) => {
  need(user, 'customer');
  return { ids: (await run(sb.from('favorites').select('business_id').eq('customer_id', user.id))).map((f) => f.business_id) };
});
route('POST', '/api/favorites/:id', async ({ user, params }) => { /* click the heart again to remove */
  need(user, 'customer'); const bid = Number(params.id) || 0;
  if (!(await run(sb.from('businesses').select('id').eq('id', bid).maybeSingle()))) throw nope('Business not found');
  const had = await run(sb.from('favorites').delete().eq('customer_id', user.id).eq('business_id', bid).select('business_id'));
  if (had.length) return { fav: false };
  await run(sb.from('favorites').insert({ customer_id: user.id, business_id: bid }));
  return { fav: true };
});

/* ----- promo codes: the owner makes them, the customer types one in the cart ----- */
route('GET', '/api/my/promos', async ({ user }) => {
  need(user, 'owner'); const b = await bizOf(user);
  return { promos: await run(sb.from('promos').select('*').eq('business_id', b.id).order('id', { ascending: false })) };
});
route('POST', '/api/my/promos', async ({ user, body }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const code = str(body.code, 20, 'Code', true).toUpperCase().replace(/[^A-Z0-9]/g, ''), percent = Math.floor(Number(body.percent));
  if (code.length < 3) throw bad('Use at least 3 letters or numbers in the code');
  if (!(percent >= 1 && percent <= 90)) throw bad('The discount must be between 1 and 90 percent');
  const max = body.max_uses ? Math.max(1, Math.floor(Number(body.max_uses)) || 1) : null;
  const { error } = await sb.from('promos').insert({ business_id: b.id, code, percent, max_uses: max });
  if (error) { if (error.code === '23505') throw new HttpError(409, 'You already have this code'); throw error; }
  return { ok: true };
});
route('PATCH', '/api/my/promos/:id', async ({ user, params, body }) => { /* turn a code on or off */
  need(user, 'owner'); const b = await bizOf(user);
  await run(sb.from('promos').update({ active: body.active ? 1 : 0 }).eq('id', Number(params.id) || 0).eq('business_id', b.id));
  return { ok: true };
});
route('POST', '/api/promo/check', async ({ user, body }) => { /* preview in the cart; the real discount is worked out again, inside the database, when the order is placed */
  needBuyer(user);
  const p = await findPromo(Number(body.business) || 0, body.code);
  const used = (await run(sb.from('orders').select('id').eq('customer_id', user.id).eq('business_id', p.business_id).eq('promo', p.code).gte('status', 0).limit(1))).length > 0;
  if (used) throw bad('You already used this promo code');
  return { code: p.code, percent: p.percent, discount: Math.floor(Math.max(0, Number(body.subtotal) || 0) * p.percent / 100) };
});

/* ----- reviews: a customer rates a delivered order, the owner can reply ----- */
route('POST', '/api/reviews', async ({ user, body }) => {
  needBuyer(user);
  if (!limitReview('r' + user.id)) throw tooMany();
  const o = await run(sb.from('orders').select('id,business_id,status').eq('id', Number(body.order) || 0).eq('customer_id', user.id).maybeSingle());
  if (!o) throw nope('Order not found');
  if (o.status !== 3) throw bad('You can rate an order after it is delivered');
  const rating = Math.floor(Number(body.rating));
  if (!(rating >= 1 && rating <= 5)) throw bad('Choose 1 to 5 stars');
  const { error } = await sb.from('reviews').insert({ business_id: o.business_id, customer_id: user.id, order_id: o.id, rating, text: str(body.text, 500, 'Review'), created: now() });
  if (error) { if (error.code === '23505') throw new HttpError(409, 'You already rated this order'); throw error; }
  const b = await run(sb.from('businesses').select('owner_id').eq('id', o.business_id).single());
  notify(b.owner_id, user.name + ' rated order #' + o.id + ': ' + rating + ' stars', 'owner-dashboard.html');
  return { ok: true };
});
route('GET', '/api/my/reviews', async ({ user }) => {
  need(user, 'owner'); const b = await bizOf(user);
  return { reviews: (await run(sb.from('reviews').select('id,rating,text,reply,created,users(name)').eq('business_id', b.id).order('id', { ascending: false }).limit(100))).map(({ users, ...r }) => ({ ...r, customer: users.name })) };
});
route('POST', '/api/my/reviews/:id/reply', async ({ user, params, body }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const r = await run(sb.from('reviews').update({ reply: str(body.text, 500, 'Reply', true) }).eq('id', Number(params.id) || 0).eq('business_id', b.id).select('customer_id'));
  if (!r.length) throw nope('Review not found');
  notify(r[0].customer_id, b.name + ' replied to your review', 'business.html?id=' + b.id);
  return { ok: true };
});

/* ----- notifications (every role): the bell ----- */
route('GET', '/api/notifications', async ({ user }) => {
  need(user);
  const items = await run(sb.from('notifications').select('id,text,link,read,created').eq('user_id', user.id).order('id', { ascending: false }).limit(30));
  return { items, unread: items.filter((n) => !n.read).length };
});
route('POST', '/api/notifications/read', async ({ user }) => {
  need(user);
  await run(sb.from('notifications').update({ read: 1 }).eq('user_id', user.id).eq('read', 0));
  return { ok: true };
});

/* ----- owner sales numbers ----- */
route('GET', '/api/my/stats', async ({ user }) => {
  need(user, 'owner'); const b = await bizOf(user);
  const orders = await run(sb.from('orders').select('status,subtotal,discount,items,created').eq('business_id', b.id));
  const reviews = await run(sb.from('reviews').select('rating').eq('business_id', b.id));
  const live = orders.filter((o) => o.status >= 0), done = orders.filter((o) => o.status === 3), sold = {};
  live.forEach((o) => JSON.parse(o.items).forEach((i) => { sold[i.name] = (sold[i.name] || 0) + (i.qty || 1); }));
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return { day: d.toLocaleDateString('en', { weekday: 'short' }), from: d.getTime(), revenue: 0 }; });
  done.forEach((o) => { const d = days.find((x) => o.created >= x.from && o.created < x.from + 86400e3); if (d) d.revenue += o.subtotal - o.discount; });
  return { orders: orders.length, waiting: orders.filter((o) => o.status === 0).length, done: done.length, rejected: orders.length - live.length,
    revenue: done.reduce((t, o) => t + o.subtotal - o.discount, 0), rating: avg(reviews), reviews: reviews.length,
    top: Object.entries(sold).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([name, count]) => ({ name, count })), days: days.map(({ day, revenue }) => ({ day, revenue })) };
});

/* ----- admin: approve shops, remove bad reviews ----- */
const count = async (table, f) => { let q = sb.from(table).select('id', { count: 'exact', head: true }); if (f) q = f(q); const { count: n, error } = await q; if (error) throw error; return n || 0; };
route('GET', '/api/admin/overview', async ({ user }) => {
  need(user, 'admin');
  const [customers, owners, couriers, shops, pending, orders, active] = await Promise.all([
    count('users', (q) => q.eq('role', 'customer')), count('users', (q) => q.eq('role', 'owner')), count('users', (q) => q.eq('role', 'courier')),
    count('businesses', (q) => q.eq('approved', 1)), count('businesses', (q) => q.eq('approved', 0)), count('orders'), count('orders', (q) => q.in('status', [0, 1, 2]))]);
  return { customers, owners, couriers, shops, pending, orders, active };
});
route('GET', '/api/admin/businesses', async ({ user }) => {
  need(user, 'admin');
  return { businesses: (await run(sb.from('businesses').select('id,name,address,category,approved,users(name,email,phone)').order('approved').order('id', { ascending: false }).limit(200))).map(({ users, ...b }) => ({ ...b, owner: users && users.name, email: users && users.email, phone: users && users.phone })) };
});
route('PATCH', '/api/admin/businesses/:id', async ({ user, params, body }) => {
  need(user, 'admin');
  const r = await run(sb.from('businesses').update({ approved: body.approved ? 1 : 0 }).eq('id', Number(params.id) || 0).select('owner_id,name'));
  if (!r.length) throw nope('Business not found');
  notify(r[0].owner_id, body.approved ? r[0].name + ' was approved. Customers can see your shop now.' : r[0].name + ' was hidden by the team.', 'owner-dashboard.html');
  return { ok: true };
});
route('GET', '/api/admin/reviews', async ({ user }) => {
  need(user, 'admin');
  return { reviews: (await run(sb.from('reviews').select('id,rating,text,created,users(name),businesses(name)').order('id', { ascending: false }).limit(100))).map(({ users, businesses, ...r }) => ({ ...r, customer: users.name, biz: businesses.name })) };
});
route('DELETE', '/api/admin/reviews/:id', async ({ user, params }) => {
  need(user, 'admin');
  await run(sb.from('reviews').delete().eq('id', Number(params.id) || 0));
  return { ok: true };
});

route('POST', '/api/bot', async ({ req, user, body }) => ({ reply: await botReply(body.text, user, body.history, clientKey(req, user)) }));

/* ---------- static files + server ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveStatic(pathname, res) {
  let base = PUB, rel = pathname;
  if (pathname.startsWith('/uploads/')) { if (!LOCAL_UPLOADS) { res.writeHead(404); return res.end('Not found'); } base = UP; rel = pathname.slice(8); }
  if (rel === '/') rel = '/welcome.html';
  const file = path.join(base, path.normalize(decodeURIComponent(rel)));
  if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': base === UP ? 'public, max-age=86400' : 'no-cache' });
  fs.createReadStream(file).pipe(res);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 3 * 1024 * 1024) { reject(new HttpError(413, 'Request too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { const j = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}; if (!j || typeof j !== 'object' || Array.isArray(j)) throw 0; resolve(j); } catch (e) { reject(bad('Invalid JSON')); } });
  });
}
/* headers sent with every answer: no framing, no sniffing, scripts only from this site */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://chatling.ai https://*.chatling.ai; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://chatling.ai https://*.chatling.ai https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com https://chatling.ai https://*.chatling.ai; img-src 'self' data: blob: https://*.supabase.co https://*.openstreetmap.org https://cdnjs.cloudflare.com https://chatling.ai https://*.chatling.ai; connect-src 'self' https://nominatim.openstreetmap.org https://chatling.ai https://*.chatling.ai wss://*.chatling.ai; frame-src https://chatling.ai https://*.chatling.ai; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  ...(IS_PROD && { 'Strict-Transport-Security': 'max-age=15552000' })
};
const server = http.createServer(async (req, res) => {
  for (const k in SECURITY_HEADERS) res.setHeader(k, SECURITY_HEADERS[k]);
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    try { return serveStatic(url.pathname, res); } catch (e) { res.writeHead(400); return res.end('Bad request'); }
  }
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  try {
    for (const [m, re, h] of routes) {
      const mt = m === req.method && re.exec(url.pathname);
      if (!mt) continue;
      let body = {};
      if (m !== 'GET' && m !== 'DELETE') { /* DELETE has no body (the owner page sends none) */
        if (!(req.headers['content-type'] || '').startsWith('application/json')) throw bad('Send JSON');
        body = await readBody(req);
      }
      return send(200, await h({ req, res, url, body, params: mt.groups || {}, user: await currentUser(req) }));
    }
    send(404, { error: 'Not found' });
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.message });
    console.error(e); send(500, { error: 'Something went wrong' });
  }
});

/* ---------- background jobs: clean old rows, and nudge when no courier took a ready order ---------- */
async function escalate() {
  const late = await run(sb.from('orders').select('id,vehicle,courier_pay,businesses(name,owner_id)').eq('mode', 'delivery').eq('status', 2).is('courier_id', null).eq('escalated', 0).lt('ready_at', now() - 15 * 60e3));
  for (const o of late) {
    const got = await run(sb.from('orders').update({ escalated: 1 }).eq('id', o.id).eq('escalated', 0).select('id'));
    if (!got.length) continue;
    notify(o.businesses.owner_id, 'No courier took order #' + o.id + ' yet. You can wait, or cancel it from your dashboard.', 'owner-dashboard.html');
    notifyCouriers(o, o.businesses.name);
  }
}
async function housekeeping() {
  try {
    const old = now() - 30 * 86400e3;
    await run(sb.from('sessions').delete().lt('created', old));
    await run(sb.from('email_tokens').delete().lt('expires', now()));
    await run(sb.from('notifications').delete().eq('read', 1).lt('created', old));
    [limitLogin, limitLoginMail, limitRegister, limitMessage, limitOrder, limitReview, limitForgot, limitForgotMail].forEach((l) => l.sweep());
    await escalate();
  } catch (e) { console.error('Housekeeping failed:', e.message || e); }
}

/* ---------- first start: an admin account (from .env) and optional demo data ---------- */
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(), pw = process.env.ADMIN_PASSWORD;
  if (!email || !pw) return;
  if (await run(sb.from('users').select('id').eq('email', email).maybeSingle())) return;
  await newUser('admin', 'Admin', email, '0100000000', pw, null);
  console.log('Admin account created for ' + email);
}
async function seed() {
  if (process.env.SEED_DEMO !== '1') return; /* demo logins use a public password: never on a real site */
  const { count: n, error } = await sb.from('businesses').select('id', { count: 'exact', head: true });
  if (error) throw error;
  if (n) return;
  const demo = [
    ['Dina\'s Cookies', 'Bakery', 'Maadi', 1, [['Chocolate Cookies Box', 120, '12 cookies, baked fresh', 'Recycled paper box'], ['Oat & Raisin Cookies', 100, '10 cookies, less sugar', 'Recycled paper box'], ['Custom Name Cookies', 180, 'Your name on every cookie', 'Cardboard box'], ['Cookie Gift Jar', 220, 'Glass jar you can reuse', 'Reusable container']]],
    ['Handmade by Salma', 'Gifts', 'Nasr City', 0, [['Macrame Plant Hanger', 150, 'Cotton rope, handmade', 'Recycled paper'], ['Scented Soy Candle', 90, 'Lavender, 8 hours of light', 'Reusable container']]],
    ['Plant Nest', 'Plants', 'Dokki', 1, [['Mini Succulent Set', 130, 'Three small succulents', 'Cardboard box'], ['Pothos in Clay Pot', 110, 'Easy to care for', 'Plastic wrap']]],
    ['Dina\'s Custom Cakes', 'Cakes', 'Maadi', 1, [['Birthday Cake (1 kg)', 350, 'Your design, your flavor', 'Recycled paper box']]],
    ['Sugar Art', 'Cakes', 'Heliopolis', 1, [['Fondant Cake (1.5 kg)', 500, 'Custom figures', 'Cardboard box']]],
    ['Cake Studio', 'Cakes', 'Dokki', 0, [['Naked Cake (1 kg)', 400, 'Fresh fruit topping', 'Recycled paper box']]],
    ['Elegant Rentals', 'Dresses', 'Maadi', 1, [['Evening Dress (3 days)', 600, 'Free fitting', 'Reusable garment bag']]],
    ['Dress Me Up', 'Dresses', 'Nasr City', 1, [['Prom Dress (3 days)', 450, 'Sizes 34 to 44', 'Plastic cover']]],
    ['Bride & Co', 'Dresses', 'Zamalek', 1, [['Bridal Gown (5 days)', 1800, 'Alterations included', 'Reusable garment bag']]],
    ['Party Magic', 'Decor', 'Maadi', 0, [['Balloon Arch Setup', 700, 'Setup included', 'Reusable decor']]],
    ['Balloon Boutique', 'Decor', 'Nasr City', 0, [['Birthday Balloon Set', 400, 'Setup included', 'Plastic']]],
    ['Event Nest', 'Decor', 'Zamalek', 0, [['Table Centerpieces (x6)', 550, 'Dried flowers, reusable', 'Reusable decor']]],
  ];
  const customer = await newUser('customer', 'Demo Customer', 'customer@demo.test', '01000000001', 'demo1234', null, true);
  const bizIds = [];
  for (const [i, [name, cat, addr, pickup, prods]] of demo.entries()) {
    const uid = await newUser('owner', 'Demo Owner ' + (i + 1), `owner${i + 1}@demo.test`, '01000000000', 'demo1234', null, true);
    const biz = await run(sb.from('businesses').insert({ owner_id: uid, name, address: addr, category: cat, pickup, hours: '10 AM to 8 PM', approved: 1 }).select('id').single());
    bizIds.push(biz.id);
    await run(sb.from('products').insert(prods.map(([n, p, d, k]) => ({ business_id: biz.id, name: n, price: p, description: d, pack: k, eco: ecoOf(k) }))));
  }
  await newUser('courier', 'Demo Courier', 'courier@demo.test', '01000000002', 'demo1234', 'Motorcycle', true);
  await run(sb.from('promos').insert(bizIds.map((id) => ({ business_id: id, code: 'WELCOME10', percent: 10 }))));
  const reviews = [];
  bizIds.slice(0, 4).forEach((id) => reviews.push({ business_id: id, customer_id: customer, rating: 5, text: 'Lovely quality and fast delivery. Will order again!', created: now() }));
  bizIds.slice(0, 2).forEach((id) => reviews.push({ business_id: id, customer_id: customer, rating: 4, text: 'Very good, packaging was recycled which I liked.', created: now() }));
  await run(sb.from('reviews').insert(reviews));
  console.log('Demo data created. Logins (password demo1234): customer@demo.test, owner1@demo.test, courier@demo.test');
}
ensureAdmin().then(seed).then(() => {
  if (require.main === module) server.listen(PORT, '0.0.0.0', () => {
    console.log(`Le'Aglak running at http://localhost:${PORT}`);
    housekeeping(); setInterval(housekeeping, 5 * 60e3).unref();
  });
}).catch((e) => { console.error('Could not start:', e.message || e); process.exit(1); });
