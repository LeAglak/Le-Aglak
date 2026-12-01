const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../lib/rules');

test('pickVehicle grows with distance and size', () => {
  assert.equal(R.pickVehicle(1, 2), 'Bicycle');
  assert.equal(R.pickVehicle(1, 5), 'E-bike');
  assert.equal(R.pickVehicle(5, 3), 'Scooter');
  assert.equal(R.pickVehicle(9, 3), 'Motorcycle');
  assert.equal(R.pickVehicle(30, 1), 'Car');
});
test('haversine: Cairo Tahrir to Giza pyramids is about 13 km', () => {
  const km = R.haversineKm(30.0444, 31.2357, 29.9792, 31.1342);
  assert.ok(km > 11 && km < 15, String(km));
});
test('deliveryDistance prefers GPS and ignores a faked dropdown', () => {
  const biz = { lat: 30.0444, lng: 31.2357 };
  const d = R.deliveryDistance(biz, { lat: 29.9792, lng: 31.1342, distance: 1 });
  assert.equal(d.source, 'gps'); assert.ok(d.km > 12);
  const e = R.deliveryDistance({ lat: null, lng: null }, { distance: 0.01 });
  assert.equal(e.source, 'declared'); assert.equal(e.km, 0.5);
  assert.equal(R.deliveryDistance({}, { distance: 'abc' }).km, 12);
});
test('parseCartItems merges, accepts old id lists, rejects bad input', () => {
  assert.deepEqual(R.parseCartItems([3, 3, 4]), [{ id: 3, qty: 2 }, { id: 4, qty: 1 }]);
  assert.deepEqual(R.parseCartItems([{ id: 5, qty: 3 }]), [{ id: 5, qty: 3 }]);
  assert.equal(R.parseCartItems([]), null);
  assert.equal(R.parseCartItems([{ id: 1, qty: 0 }]), null);
  assert.equal(R.parseCartItems([{ id: 1, qty: 21 }]), null);
  assert.equal(R.parseCartItems([{ id: 1.5, qty: 1 }]), null);
  assert.equal(R.parseCartItems([{ id: 1, qty: 20 }, { id: 2, qty: 20 }, { id: 3, qty: 20 }]), null);
});
test('cleanPhone', () => {
  assert.equal(R.cleanPhone('01012345678'), '01012345678');
  assert.equal(R.cleanPhone('+20 101 234 5678'), '+20 101 234 5678');
  assert.equal(R.cleanPhone('abc'), null);
  assert.equal(R.cleanPhone('123'), null);
});
test('cleanSearch removes filter syntax characters', () => {
  assert.equal(R.cleanSearch('cookies),name.eq.x'), 'cookies name.eq.x');
  assert.equal(R.cleanSearch('  a%b*c  '), 'a b c');
});
test('sniffImage reads magic bytes', () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
  assert.equal(R.sniffImage(png), 'png');
  assert.equal(R.sniffImage(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(12)])), 'jpg');
  assert.equal(R.sniffImage(Buffer.from('<svg onload=alert(1)> xxxxxxxxxxxx')), null);
  assert.equal(R.sniffImage(Buffer.from('RIFF....WEBPVP8 ')), 'webp');
});
test('limiter blocks after max and resets', () => {
  const l = R.makeLimiter(2, 1000);
  assert.ok(l('a')); assert.ok(l('a')); assert.ok(!l('a')); assert.ok(l('b'));
  l.reset('a'); assert.ok(l('a'));
});
test('ownerMoves', () => {
  assert.deepEqual(R.ownerMoves({ status: 0, mode: 'delivery' }), [1, -1]);
  assert.deepEqual(R.ownerMoves({ status: 1, mode: 'delivery' }), [2, 0, -1]);
  assert.deepEqual(R.ownerMoves({ status: 2, mode: 'delivery' }), [1, -1]);
  assert.deepEqual(R.ownerMoves({ status: 2, mode: 'delivery', courier_id: 7 }), []);
  assert.deepEqual(R.ownerMoves({ status: 2, mode: 'pickup' }), [3, 1, -1]);
  assert.deepEqual(R.ownerMoves({ status: 3, mode: 'pickup' }), []);
});
test('isToken accepts only 64 hex characters', () => {
  assert.ok(R.isToken('a'.repeat(64)));
  assert.ok(!R.isToken('A'.repeat(64)));
  assert.ok(!R.isToken('a'.repeat(63)));
  assert.ok(!R.isToken(null));
  assert.ok(!R.isToken({ x: 1 }));
});

test('delivery areas: Ismailia is not Cairo, Cairo and Giza are one area', () => {
  assert.equal(R.sameArea('Cairo', 'Ismailia'), false);
  assert.equal(R.sameArea('Cairo', 'Giza'), true);
  assert.equal(R.sameArea('Ismailia', 'Ismailia'), true);
  assert.equal(R.sameArea('Cairo', null), false);
  assert.equal(R.cleanCity('Atlantis'), null);
});
