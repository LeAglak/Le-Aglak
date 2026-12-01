/* Invoices and order history for the Orders page (orders.html).
   It uses the order data already on the page, so nothing new is needed on the server.
   "PDF" = the browser's Print window: choose "Save as PDF" there (this also works with Arabic).
   The looks (paper, table, print rules) are at the end of style.css. */
var MY_ORDERS = [];   /* orders.html puts the loaded orders here */

function money(n) { return 'EGP ' + (n || 0); }
function fullDate(ts, noTime) {
  var f = { year: 'numeric', month: 'short', day: 'numeric' };
  if (!noTime) { f.hour = 'numeric'; f.minute = '2-digit'; }
  return new Date(ts).toLocaleString(window.LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en', f);
}
function invNo(o) { return 'INV-' + String(o.id).padStart(6, '0'); }
function typeName(o) { return o.mode === 'pickup' ? 'Pick-up' : 'Delivery'; }
/* short status text (DEL and PICK are the step names defined in orders.html) */
function statusName(o) {
  if (o.status === -2) return 'Cancelled by you';
  if (o.status < 0) return 'Rejected or cancelled by the shop';
  if (o.mode === 'pickup') return PICK[o.status];
  return DEL[o.status === 3 ? 4 : o.status === 2 && o.courier_id ? 3 : o.status];
}

/* one invoice */
function invoiceHTML(o) {
  var rows = o.items.map(function (x) {
    return '<tr><td>' + esc(x.name) + '</td><td>' + x.qty + '</td><td>' + money(x.price) + '</td><td>' + money(x.price * x.qty) + '</td></tr>';
  }).join('');
  return '<div class="invoice">' +
    '<div class="inv-head"><div><b class="inv-logo">L</b><b>Le\'Aglak</b></div><div class="inv-no"><h2>Invoice</h2>' + invNo(o) + '</div></div>' +
    (o.status < 0 ? '<p class="inv-void">' + statusName(o) + '</p>' : '') +
    '<div class="inv-cols">' +
      '<div><small>From</small><b>' + esc(o.biz) + '</b>' + esc([o.biz_address, o.biz_city].filter(Boolean).join(', ')) + '</div>' +
      '<div><small>Billed to</small><b>' + esc(ME.name) + '</b>' + esc(o.phone || '') + (o.mode === 'delivery' && o.address ? '<br>' + esc(o.address) : '') + '</div>' +
      '<div><small>Order</small><b>#' + o.id + '</b>' + fullDate(o.created) + '<br>' + typeName(o) + ' · ' + esc(o.pay) + '</div>' +
    '</div>' +
    '<table class="inv-table"><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>' + rows + '</table>' +
    '<div class="inv-sum">' +
      '<p><span>Subtotal</span><span>' + money(o.subtotal) + '</span></p>' +
      (o.discount ? '<p><span>Discount <i>(' + esc(o.promo) + ')</i></span><span>-' + money(o.discount) + '</span></p>' : '') +
      '<p><span>Delivery fee</span><span>' + money(o.fee) + '</span></p>' +
      '<p class="inv-total"><span>Total</span><span>' + money(o.total) + '</span></p>' +
    '</div>' +
    '<p class="inv-thanks">Thank you for ordering from Le\'Aglak.</p></div>';
}

/* the whole order history on one page */
function historyHTML() {
  var spent = 0;
  var rows = MY_ORDERS.map(function (o) {
    if (o.status >= 0) spent += o.total;   /* cancelled and rejected orders are not counted */
    var its = o.items.map(function (x) { return (x.qty > 1 ? x.qty + ' × ' : '') + esc(x.name); }).join(', ');
    return '<tr><td>#' + o.id + '</td><td>' + fullDate(o.created, true) + '</td><td>' + esc(o.biz) + '</td><td>' + its + '</td><td>' + typeName(o) + '</td><td>' + statusName(o) + '</td><td>' + money(o.total) + '</td></tr>';
  }).join('');
  return '<div class="invoice">' +
    '<div class="inv-head"><div><b class="inv-logo">L</b><b>Le\'Aglak</b></div><div class="inv-no"><h2>Order history</h2>' + esc(ME.name) + '<br>' + fullDate(Date.now(), true) + '</div></div>' +
    '<table class="inv-table"><tr><th>Order</th><th>Date</th><th>Shop</th><th>Items</th><th>Type</th><th>Status</th><th>Total</th></tr>' + rows + '</table>' +
    '<div class="inv-sum"><p><span>Orders</span><span>' + MY_ORDERS.length + '</span></p><p class="inv-total"><span>Total spent</span><span>' + money(spent) + '</span></p></div></div>';
}

/* the page that gets printed: #printArea is hidden on screen and is the only thing shown when printing */
function printHTML(html) {
  document.getElementById('printArea').innerHTML = html;
  setTimeout(function () { window.print(); }, 150);   /* short wait so the Arabic translation is done first */
}
function exportHistory() {
  if (!MY_ORDERS.length) return toast('No orders to export yet.');
  toast('Choose Save as PDF in the print window.');
  printHTML(historyHTML());
}

/* the invoice window */
function showInvoice(id) {
  var o = MY_ORDERS.filter(function (x) { return x.id === id; })[0]; if (!o) return;
  document.querySelector('#invModal .invbody').innerHTML = invoiceHTML(o);
  document.getElementById('invModal').hidden = false;
}
function closeInvoice() { document.getElementById('invModal').hidden = true; }
function printInvoice() { printHTML(document.querySelector('#invModal .invbody').innerHTML); }
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeInvoice(); });
document.body.insertAdjacentHTML('beforeend',
  '<div id="printArea"></div>' +
  '<div id="invModal" class="invoverlay" hidden onclick="if (event.target === this) closeInvoice()"><div class="invbox">' +
    '<div class="invbtns"><button class="btn dark" onclick="printInvoice()">Print / Save as PDF</button><button class="btn light" onclick="closeInvoice()">Close</button></div>' +
    '<div class="invbody"></div></div></div>');
