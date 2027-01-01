const test = require('node:test');
const assert = require('node:assert');
const Core = require('../core.js');

test('device database has 60+ devices incl Camon 18P', () => {
  assert.ok(Core.DEVICES.length >= 60);
  assert.ok(Core.DEVICES.some(d => d.name === 'Tecno Camon 18P'));
  const brands = new Set(Core.DEVICES.map(d => d.brand));
  ['Tecno','Infinix','Samsung','Xiaomi','Realme','Apple','Asus','Nubia'].forEach(b => assert.ok(brands.has(b), b));
});
test('device search and brand filter', () => {
  assert.ok(Core.searchDevices('camon 18p').length >= 1);
  assert.ok(Core.searchDevices('', 'Apple').every(d => d.brand === 'Apple'));
  assert.strictEqual(Core.searchDevices('zzzz-nope').length, 0);
});
test('calculate returns 4 tables x 9 scopes in 1-400', () => {
  const r = Core.calculate(Core.DEVICES[0], {});
  ['camera','ads','gyro','adsGyro'].forEach(k => {
    assert.strictEqual(r.tables[k].length, 9);
    r.tables[k].forEach(row => assert.ok(row.value >= 1 && row.value <= 400, k + ' ' + row.scope));
  });
  assert.ok(r.confidence >= 55 && r.confidence <= 96);
  assert.ok(r.reasons.length >= 5);
});
test('scope falloff: 8x lower than no-scope', () => {
  const r = Core.calculate(Core.DEVICES[0], {});
  assert.ok(r.tables.camera[6].value < r.tables.camera[0].value);
  assert.ok(r.tables.ads[6].value < r.tables.ads[0].value);
  assert.ok(r.tables.gyro[6].value < r.tables.gyro[0].value);
});
test('gyro off zeroes gyro tables but keeps camera/ads', () => {
  const r = Core.calculate(Core.DEVICES[0], { gyroMode: 'off' });
  assert.strictEqual(r.gyroEnabled, false);
  assert.ok(r.tables.gyro.every(x => x.value === 0));
  assert.ok(r.tables.camera[0].value > 0);
});
test('scope-on gyro reduces hip-fire gyro', () => {
  const always = Core.calculate(Core.DEVICES[0], { gyroMode: 'always' });
  const scope = Core.calculate(Core.DEVICES[0], { gyroMode: 'scope' });
  assert.ok(scope.tables.gyro[0].value < always.tables.gyro[0].value);
  assert.strictEqual(scope.tables.gyro[3].value, always.tables.gyro[3].value);
});
test('rusher faster than sniper; feel slider works', () => {
  const rusher = Core.calculate(Core.DEVICES[0], { style: 'rusher', feel: 40 });
  const sniper = Core.calculate(Core.DEVICES[0], { style: 'sniper', feel: -40 });
  assert.ok(rusher.tables.camera[0].value > sniper.tables.camera[0].value);
});
test('tablet gets lower camera than compact phone', () => {
  const ipad = Core.DEVICES.find(d => d.name.includes('iPad Pro'));
  const iphone = Core.DEVICES.find(d => d.name === 'Apple iPhone 13');
  assert.ok(Core.calculate(ipad, {}).tables.camera[0].value < Core.calculate(iphone, {}).tables.camera[0].value);
});
test('presets exist and differ', () => {
  assert.ok(Object.keys(Core.PRESETS).length >= 6);
  const a = Core.calculate(Core.DEVICES[0], Core.PRESETS['Pro Rusher']);
  const b = Core.calculate(Core.DEVICES[0], Core.PRESETS['Beginner Safe']);
  assert.ok(a.tables.camera[0].value > b.tables.camera[0].value);
});
test('calibration multiplier bounded and directional', () => {
  assert.ok(Core.calibrationMultiplier(300, 1) > 1);
  assert.ok(Core.calibrationMultiplier(1100, 0.4) < 1);
  assert.ok(Core.calibrationMultiplier(50, 1) <= 1.14);
});
test('export text contains all tables', () => {
  const text = Core.exportText(Core.calculate(Core.DEVICES[0], {}));
  ['CAMERA', 'ADS SENSITIVITY', 'GYROSCOPE', 'ADS GYROSCOPE', 'Camon 18P'].forEach(s => assert.ok(text.includes(s), s));
});
test('PUBG FPS drives sensitivity: 120 faster than 40', () => {
  const fast = Core.calculate(Core.DEVICES[0], { fps: 120 });
  const slow = Core.calculate(Core.DEVICES[0], { fps: 40 });
  assert.ok(fast.tables.camera[0].value > slow.tables.camera[0].value);
  assert.ok(fast.tables.gyro[0].value > slow.tables.gyro[0].value);
  assert.strictEqual(fast.pubgFps, 120);
  assert.ok(fast.reasons.some(r => r.includes('120 FPS')));
});
test('device fps defaults and offline estimate', () => {
  assert.strictEqual(Core.DEVICES[0].fps, 60);
  assert.strictEqual(Core.estimateFps(Core.DEVICES[0]).mode, 'local-database');
  assert.strictEqual(Core.estimateFps(null).mode, 'offline-estimate');
});

test('camper calmer than rusher with stronger ADS Gyro and funny copy', () => {
  const rusher = Core.calculate(Core.DEVICES[0], { style: 'rusher' });
  const camper = Core.calculate(Core.DEVICES[0], { style: 'camper' });
  assert.ok(camper.tables.camera[0].value < rusher.tables.camera[0].value, 'calmer camera');
  assert.ok(camper.tables.ads[0].value < rusher.tables.ads[0].value, 'stable ADS');
  assert.ok(camper.tables.gyro[0].value < rusher.tables.gyro[0].value, 'calmer gyro');
  assert.ok(camper.tables.adsGyro[0].value > rusher.tables.adsGyro[0].value, 'stronger ADS Gyro');
  assert.ok(camper.reasons.some(r => r.includes('holding your breath in a bush')));
  assert.ok(camper.tips.some(t => t.includes('bush is doing the rushing')));
  assert.strictEqual(Core.PRESETS['Bush Camper'].style, 'camper');
  const text = Core.exportText(camper);
  assert.ok(text.includes('Style: Camper'));
  assert.ok(text.includes('bushes are your home, patience is your weapon'));
});
