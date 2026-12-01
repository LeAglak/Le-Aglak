/* Shared helpers: talks to the server (server.js) through /api.
   Only the cart is kept in the browser (localStorage); everything else lives in the database. */
var S = {
  get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

/* api('POST', '/api/login', {..}) -> Promise of the JSON answer. On error it rejects with Error(message).
   A 401 (not logged in) sends the visitor to the login page. */
function api(method, url, body) {
  var opt = { method: method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  return fetch(url, opt).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (r.status === 401 && url !== '/api/login') { location.href = 'Login.html'; }
      if (!r.ok) throw new Error(j.error || 'Something went wrong');
      return j;
    });
  });
}
var ME; /* the logged-in user, or null (filled by loadMe) */
function loadMe() {
  return fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
    .then(function (j) { ME = j.user; return ME; }).catch(function () { ME = null; return null; });
}
function home(role) { return role === 'owner' ? 'owner-dashboard.html' : role === 'courier' ? 'courier-dashboard.html' : role === 'admin' ? 'admin.html' : 'home.html'; }
/* Call at the top of a page that needs a given role. Sends others to Login. */
function requireRole(role) {
  return loadMe().then(function (u) {
    if (!u) { location.href = 'Login.html'; return new Promise(function () {}); }
    if (role === 'buyer' ? (u.role !== 'customer' && u.role !== 'owner') : (role && u.role !== role)) { location.href = home(u.role); return new Promise(function () {}); }
    return u;
  });
}
function logout() { try { sessionStorage.removeItem('botLog'); } catch (e) {} api('POST', '/api/logout', {}).then(function () { location.href = 'Login.html'; }); return false; }
/* A small message at the bottom of the screen (use it instead of alert) */
function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }
function fail(e) { toast(e.message || e); }

var ECO_GOAL = 5;
var FEES = { 'Bicycle': 15, 'E-bike': 20, 'Scooter': 20, 'Motorcycle': 30, 'Car': 50 };
/* the cart is a list of lines: { id, name, price, eco, qty, biz, bizName, pickup } */
function cart() { return S.get('cart', []).filter(function (x) { return x && x.id; }).map(function (x) { x.qty = x.qty > 0 ? x.qty : 1; return x; }); }
function cartCount(items) { return (items || cart()).reduce(function (n, x) { return n + x.qty; }, 0); }
function cartTotal(items) { return (items || cart()).reduce(function (n, x) { return n + x.price * x.qty; }, 0); }

/* Choose the vehicle from distance (km) and number of items (same rule as the server) */
function pickVehicle(km, n) {
  if (km <= 2 && n <= 4) return 'Bicycle';
  if (km <= 4 && n <= 6) return 'E-bike';
  if (km <= 6 && n <= 8) return 'Scooter';
  if (km <= 10 && n <= 12) return 'Motorcycle';
  return 'Car';
}

/* Add button on a product card: the button carries data-id, data-name, data-price, data-eco.
   The page <body> carries data-biz (business id), data-bizname and data-pickup. */
function addItem(btn) {
  var b = document.body, items = cart();
  if (items.length && String(items[0].biz) !== String(b.dataset.biz)) {
    if (!confirm('Your cart has items from another business. Start a new cart?')) return;
    items = [];
  }
  var same = items.filter(function (x) { return x.id === +btn.dataset.id; })[0];
  if (same) { if (same.qty >= 20) { toast('You can order at most 20 of the same item.'); return; } same.qty++; }
  else items.push({
    id: +btn.dataset.id, name: btn.dataset.name, price: +btn.dataset.price, eco: btn.dataset.eco === '1', qty: 1,
    biz: +b.dataset.biz, bizName: b.dataset.bizname, pickup: b.dataset.pickup === '1'
  });
  S.set('cart', items);
  refresh();
}

/* Updates cart counters and the eco bar (eco comes from the server) */
function refresh() {
  var items = cart(), total = cartTotal(items), n = cartCount(items);
  var map = { count: n, cc: n, total: total };
  for (var id in map) { var el = document.getElementById(id); if (el) el.textContent = map[id]; }
  var t = document.getElementById('ecoTitle'), p = document.getElementById('ecoText'), bar = document.getElementById('ecoBar');
  if (!t && !p && !bar) return;
  loadMe().then(function (u) {
    var eco = u && u.role === 'customer' ? u.eco : 0, left = Math.max(ECO_GOAL - eco, 0);
    if (t) t.textContent = left ? left + ' more eco items for free delivery' : 'Free delivery unlocked!';
    if (p) p.textContent = Math.min(eco, ECO_GOAL) + ' of ' + ECO_GOAL + ' items collected';
    if (bar) bar.style.width = Math.min(eco / ECO_GOAL * 100, 100) + '%';
  });
}
document.addEventListener('DOMContentLoaded', refresh);

/* Emoji icon per category, used instead of photo placeholders */
var ICONS = { Bakery: '\uD83E\uDD50', Handmade: '\uD83E\uDDF6', Gifts: '\uD83C\uDF81', Plants: '\uD83C\uDF31', Cakes: '\uD83C\uDF82', Dresses: '\uD83D\uDC57', Decor: '\uD83C\uDF88', Other: '\uD83D\uDECD\uFE0F', Party: '\uD83C\uDF89' };
function icon(c) { return ICONS[c] || ICONS.Other; }

/* ===== v2 helpers ===== */
function stars(n) { var h = ''; for (var i = 1; i <= 5; i++) h += i <= Math.round(n) ? '\u2605' : '<span class="off">\u2605</span>'; return '<span class="stars">' + h + '</span>'; }
function when(ts) { return new Date(ts).toLocaleString(window.LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
function ago(ts) {
  var m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : when(ts);
}

/* Top bar for every page: <div class="box row" id="nav"></div> then nav(). It changes with the role. */
function nav() {
  var el = document.getElementById('nav'); if (!el) return;
  loadMe().then(function (u) {
    var r = u && u.role, shop = r === 'customer' || !u;
    el.innerHTML = '<h2><a href="' + (u ? home(r) : 'welcome.html') + '">Le\'Aglak</a></h2><span class="grow"></span>' +
      (shop ? '<a href="chatbot.html">Chat</a>' : '') + (r === 'owner' ? '<a href="owner-shop.html">My shop &amp; competitors</a><a href="home.html">All shops</a><a href="orders.html">My orders</a>' : '') + (r === 'customer' ? '<a href="orders.html">Orders</a>' : '') + '<a href="about.html">About</a>' + (u ? '<a href="profile.html">' + esc(u.name.split(' ')[0]) + '</a>' : '') +
      (u ? '<a href="notifications.html" class="bell" title="Notifications">\uD83D\uDD14<span id="nc"></span></a>' : '') +
      (window.themeButtonHTML ? themeButtonHTML() : '') + (window.langButtonHTML ? langButtonHTML() : '') + ((shop || r === 'owner') ? '<a href="cart.html" class="btn white">Cart (<span id="cc">0</span>)</a>' : '') +
      (u ? '<a href="#" class="btn" onclick="return logout()">Log out</a>' : '<a href="Login.html" class="btn">Log in</a>');
    if (shop && !document.querySelector('.tabbar')) { var f = window.__PAGE ? window.__PAGE + '.html' : location.pathname.split('/').pop() || 'home.html', t = document.createElement('div'); t.className = 'tabbar';
      t.innerHTML = [['\uD83C\uDFE0', 'Home', u ? home(r) : 'welcome.html', 'home.html'], ['\uD83D\uDCE6', 'Orders', 'orders.html', 'orders.html'], ['\uD83D\uDED2', 'Cart', 'cart.html', 'cart.html'], ['\uD83D\uDC64', u ? 'Account' : 'Log in', u ? 'profile.html' : 'Login.html', 'profile.html']]
        .map(function (x) { return '<a href="' + x[2] + '"' + (f === x[3] ? ' class="on"' : '') + '><i>' + x[0] + '</i>' + x[1] + '</a>'; }).join(''); document.body.appendChild(t); }
    decorate(u); refresh(); if (u) { bell(); setInterval(bell, 20000); }
  });
}
/* the red number on the bell */
function bell() {
  fetch('/api/notifications', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
    .then(function (j) { var n = document.getElementById('nc'); if (n) n.textContent = j.unread || ''; }).catch(function () {});
}

/* Saved shops (hearts). FAV = ids of the shops this customer saved. */
var FAV = [];
function loadFavs() {
  return loadMe().then(function (u) {
    if (!u || u.role !== 'customer') return;
    return api('GET', '/api/favorites').then(function (r) { FAV = r.ids; });
  });
}
function toggleFav(e, id, btn) {
  e.preventDefault(); e.stopPropagation();
  api('POST', '/api/favorites/' + id, {}).then(function (r) {
    btn.classList.toggle('on', r.fav);
    var i = FAV.indexOf(id); if (r.fav && i < 0) FAV.push(id); if (!r.fav && i > -1) FAV.splice(i, 1);
    if (window.draw) draw();
  }).catch(fail);
}
/* One shop card, used on the home page and the category pages */
function shopCard(b) {
  var heart = ME && ME.role === 'customer' ? '<button class="fav' + (FAV.indexOf(b.id) > -1 ? ' on' : '') + '" onclick="toggleFav(event,' + b.id + ',this)" title="Save this shop">\u2665</button>' : '';
  var closed = b.is_open === 0 || b.is_open === false;
  if (closed) return '<div class="card shop closed" aria-disabled="true"><div class="photo c-' + String(b.category).replace(/\W/g, '') + '">' + icon(b.category) + '<span class="closedbadge">Closed</span></div><div class="info"><div class="top"><h3>' + esc(b.name) + '</h3></div>' +
    '<p class="meta">' + esc(b.category) + ' \u00B7 ' + esc(b.address || '') + '</p><span class="tag red">Closed right now</span>' + (b.hours ? '<p class="meta">Hours: ' + esc(b.hours) + '</p>' : '') + '</div></div>';
  var rate = b.rating ? '<span class="rate">\u2605 ' + b.rating + '</span>' : '<span class="rate new">New</span>';
  return '<a href="business.html?id=' + b.id + '" class="card shop"><div class="photo c-' + String(b.category).replace(/\W/g, '') + '">' + icon(b.category) + heart + '</div><div class="info"><div class="top"><h3>' + esc(b.name) + '</h3>' + rate + '</div>' +
    '<p class="meta">' + esc(b.category) + ' \u00B7 ' + esc(b.address || '') + (b.review_count ? ' \u00B7 ' + b.review_count + ' reviews' : '') + '</p>' +
    '<p class="meta" style="margin-top:0">Delivery from <b>EGP 15</b>' + (b.from_price != null ? ' \u00B7 Items from <b>EGP ' + b.from_price + '</b>' : '') + '</p>' +
    (b.eco_products ? '<span class="tag green">Eco packaging</span>' : '') + (b.pickup ? '<span class="tag">Pick-up</span>' : '') + '</div></a>';
}

/* scroll reveal: add class="reveal" to any block */
document.addEventListener('DOMContentLoaded', function () {
  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (l) { l.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: .15 });
  els.forEach(function (e) { io.observe(e); });
});

/* hero spotlight that follows the pointer, and a soft 3D tilt on cards (pointer devices only) */
document.addEventListener('DOMContentLoaded', function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches) return;
  var w = document.querySelector('.wow');
  if (w) w.addEventListener('mousemove', function (e) { var r = w.getBoundingClientRect(); w.style.setProperty('--mx', (e.clientX - r.left) + 'px'); w.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  document.addEventListener('mousemove', function (e) {
    var c = e.target.closest && e.target.closest('.shop, .how > div, .role'); if (!c) return;
    var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = 'perspective(800px) rotateY(' + x * 8 + 'deg) rotateX(' + -y * 8 + 'deg) translateY(-4px)';
  });
  document.addEventListener('mouseout', function (e) { var c = e.target.closest && e.target.closest('.shop, .how > div, .role'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
});

/* big faded emoji in each page header, and one shared footer */
var DECO = { 'cart': '\uD83D\uDED2', 'orders': '\uD83D\uDCE6', 'profile': '\uD83D\uDC64', 'notifications': '\uD83D\uDD14', 'chatbot': '\uD83D\uDCAC', 'owner-dashboard': '\uD83C\uDFEA', 'owner-shop': '\uD83D\uDC40', 'courier-dashboard': '\uD83D\uDEB4', 'admin': '\uD83D\uDEE1\uFE0F', 'about': '\uD83C\uDF31', 'Party': '\uD83C\uDF89', 'category': '\uD83C\uDF88', 'business': '\uD83D\uDECD\uFE0F' };
function decorate(u) {
  var h = document.querySelector('.pagehead'), f = (window.__PAGE || location.pathname.split('/').pop() || '').replace('.html', '');
  if (h && !h.querySelector('.phdeco') && DECO[f]) h.insertAdjacentHTML('afterbegin', '<span class="phdeco">' + DECO[f] + '</span>');
  if (document.querySelector('.foot')) return;
  var r = u && u.role, links = r === 'owner' ? '<a href="owner-dashboard.html">Dashboard</a><a href="owner-shop.html">My shop &amp; competitors</a><a href="home.html">All shops</a><a href="orders.html">My orders</a><a href="notifications.html">Notifications</a>' : r === 'courier' ? '<a href="courier-dashboard.html">Deliveries</a>' : r === 'admin' ? '<a href="admin.html">Admin</a>' : '<a href="home.html">Browse shops</a><a href="orders.html">My orders</a><a href="chatbot.html">Help and chat</a>';
  document.body.insertAdjacentHTML('beforeend', '<footer class="foot"><div class="box"><div><b>Le\'Aglak</b>A marketplace for home and small businesses.</div><div>' + links + '</div><div><a href="about.html">About</a>' + (u ? '' : '<a href="Owner Register.html">Sell on Le\'Aglak</a><a href="Delivery Register.html">Deliver with us</a>') + '</div><div class="copy">\u00A9 Le\'Aglak. Made for local makers.</div></div></footer>');
}




/* Show / hide password: every password box on every page gets an eye button */
document.addEventListener('DOMContentLoaded', function () {
  var EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-7 0-11-7-11-7a19.8 19.8 0 0 1 5.06-5.94M9.9 4.24A10.9 10.9 0 0 1 12 5c7 0 11 7 11 7a19.9 19.9 0 0 1-3.17 4.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/></svg>';
  [].forEach.call(document.querySelectorAll('input[type="password"]'), function (inp) {
    var wrap = document.createElement('span'); wrap.className = 'pw';
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pw-eye'; b.innerHTML = EYE;
    b.setAttribute('aria-label', 'Show password'); b.setAttribute('aria-pressed', 'false'); b.title = 'Show password';
    b.addEventListener('click', function () {
      var show = inp.type === 'password'; inp.type = show ? 'text' : 'password';
      b.innerHTML = show ? EYE_OFF : EYE; b.setAttribute('aria-pressed', show ? 'true' : 'false');
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.title = show ? 'Hide password' : 'Show password';
      inp.focus();
    });
    wrap.appendChild(b);
  });
});
