const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { ({ JSDOM } = require('../../cognivia-ai/node_modules/jsdom')); }

const root = path.join(__dirname, '..');
function load(htmlFile) {
  const html = fs.readFileSync(htmlFile || path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true });
  if (!htmlFile) {
    dom.window.eval(fs.readFileSync(path.join(root, 'core.js'), 'utf8'));
    dom.window.eval(fs.readFileSync(path.join(root, 'app.js'), 'utf8'));
  }
  return dom;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const click = (dom, sel) => {
  const el = dom.window.document.querySelector(sel);
  assert.ok(el, 'missing ' + sel);
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  return el;
};
function type(dom, sel, value) {
  const el = dom.window.document.querySelector(sel);
  assert.ok(el, 'missing ' + sel);
  el.value = value;
  el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  return el;
}
async function toPlayerStep(dom) {
  const doc = dom.window.document;
  click(dom, '[data-action="popular-device"][data-id="tecno-camon-18p"]');
  click(dom, '#toResearchBtn');
  await wait(40);
  assert.strictEqual(doc.getElementById('step-2').hidden, false, 'research step visible');
  click(dom, '#toPlayerBtn');
  assert.strictEqual(doc.getElementById('step-3').hidden, false, 'player step visible');
}
async function toResult(dom) {
  const doc = dom.window.document;
  await toPlayerStep(dom);
  click(dom, '[data-action="generate"]');
  assert.strictEqual(doc.getElementById('step-4').hidden, false, 'analysing step visible');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'no sensitivity during generation');
  await wait(1100);
  assert.strictEqual(doc.getElementById('step-5').hidden, false, 'result step visible');
}

test('wizard gating: no sensitivity anywhere before generation', () => {
  const dom = load();
  const doc = dom.window.document;
  assert.strictEqual(doc.getElementById('step-1').hidden, false);
  assert.strictEqual(doc.getElementById('step-5').hidden, true);
  assert.strictEqual(doc.getElementById('resultMount').innerHTML.trim(), '');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0);
  assert.strictEqual(doc.querySelectorAll('.settings-panel').length, 0);
  assert.strictEqual(doc.querySelectorAll('[data-action="sens-tab"]').length, 0, 'no category tabs before result');
  assert.strictEqual(doc.querySelectorAll('.sens-label').length, 0, 'no scope rows before result');
  // Continue is disabled until a device is chosen or entered.
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, true);
  type(dom, '#deviceInput', 'X');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, true, 'one character is not a device');
  type(dom, '#deviceInput', 'Unknown Phone Z9');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, false, 'entered name enables continue');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'still no sensitivity');
});

test('stepper shows progress and step 1 is active first', () => {
  const dom = load();
  const doc = dom.window.document;
  const active = doc.querySelector('[data-step-indicator].active');
  assert.strictEqual(active.dataset.stepIndicator, '1');
  assert.strictEqual(doc.querySelectorAll('[data-step-indicator]').length, 5);
});

test('autocomplete suggestion selects device and enables continue', () => {
  const dom = load();
  const doc = dom.window.document;
  type(dom, '#deviceInput', 'camon 18');
  const suggestion = doc.querySelector('[data-action="suggest-device"][data-id="tecno-camon-18p"]');
  assert.ok(suggestion, 'suggestion rendered');
  suggestion.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  assert.strictEqual(doc.getElementById('deviceInput').value, 'Tecno Camon 18P');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, false);
  assert.ok(doc.getElementById('selectedDevice').textContent.includes('Tecno Camon 18P'));
});

test('research step shows FPS chain, still no sensitivity', async () => {
  const dom = load();
  const doc = dom.window.document;
  click(dom, '[data-action="popular-device"][data-id="tecno-camon-18p"]');
  click(dom, '#toResearchBtn');
  await wait(40);
  assert.strictEqual(doc.getElementById('step-2').hidden, false);
  assert.ok(doc.getElementById('specFps').textContent.includes('60 FPS'));
  assert.ok(doc.getElementById('specMode').textContent.includes('Local database'));
  assert.ok(doc.getElementById('researchEvidence').textContent.includes('60 FPS'));
  assert.strictEqual(doc.getElementById('toPlayerBtn').disabled, false);
  assert.strictEqual(dom.window.getComputedStyle(doc.getElementById('researchStatus')).display, 'none',
    'research spinner actually hidden after completion');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0);
  const active = doc.querySelector('[data-step-indicator].active');
  assert.strictEqual(active.dataset.stepIndicator, '2');
});

test('unknown device offline estimate is honest and FPS correction works', async () => {
  const dom = load();
  const doc = dom.window.document;
  type(dom, '#deviceInput', 'Unknown Phone Z9');
  click(dom, '#toResearchBtn');
  await wait(40);
  assert.ok(doc.getElementById('specMode').textContent.includes('Offline estimate'));
  assert.ok(doc.getElementById('researchEvidence').textContent.includes('offline 60 FPS estimate'));
  const select = doc.getElementById('fpsOverride');
  select.value = '120';
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.ok(doc.getElementById('specFps').textContent.includes('120 FPS'));
  assert.ok(doc.getElementById('fpsUsed').textContent.includes('120 FPS'));
});

test('back buttons preserve entered data', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toPlayerStep(dom);
  click(dom, '[data-action="option"][data-field="style"][data-value="rusher"]');
  click(dom, '#step-3 [data-action="back"]');
  assert.strictEqual(doc.getElementById('step-2').hidden, false);
  click(dom, '#step-2 [data-action="back"]');
  assert.strictEqual(doc.getElementById('step-1').hidden, false);
  assert.strictEqual(doc.getElementById('deviceInput').value, 'Tecno Camon 18P');
  click(dom, '#toResearchBtn');
  await wait(40);
  click(dom, '#toPlayerBtn');
  const rusher = doc.querySelector('[data-action="option"][data-field="style"][data-value="rusher"]');
  assert.ok(rusher.classList.contains('active'), 'play style preserved after back/forward');
});

test('player options, presets and feel slider update state', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toPlayerStep(dom);
  click(dom, '[data-action="preset"][data-preset="Pro Rusher"]');
  assert.ok(doc.querySelector('[data-action="option"][data-field="style"][data-value="rusher"]').classList.contains('active'));
  assert.ok(doc.querySelector('[data-action="option"][data-field="claw"][data-value="4"]').classList.contains('active'));
  assert.ok(doc.getElementById('feelLabel').textContent.includes('Fast'));
  click(dom, '[data-action="option"][data-field="gyroMode"][data-value="off"]');
  assert.ok(doc.querySelector('[data-action="option"][data-field="gyroMode"][data-value="off"]').classList.contains('active'));
  const feel = doc.getElementById('feel');
  feel.value = '-40';
  feel.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.ok(doc.getElementById('feelLabel').textContent.includes('Slow'));
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'no sensitivity on player step');
});

test('generate reveals PUBG-style settings panel with exact tabs and rows', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toResult(dom);
  const tabs = [...doc.querySelectorAll('[data-action="sens-tab"]')].map(b => b.textContent.trim());
  assert.deepStrictEqual(tabs, ['Camera Sensitivity', 'ADS Sensitivity', 'Gyroscope', 'ADS Gyroscope']);
  const labels = [...doc.querySelectorAll('.sens-label')].map(el => el.textContent.trim());
  assert.deepStrictEqual(labels, [
    'TPP (No Scope)', 'FPP (No Scope)', 'Red Dot / Holographic', '2x Scope',
    '3x Scope', '4x Scope', '6x Scope', '8x Scope', 'Vehicle', 'Free Look'
  ]);
  // Every row has slider + numeric box + steppers, values in range.
  doc.querySelectorAll('.sens-row').forEach(row => {
    const slider = row.querySelector('.sens-slider');
    const box = row.querySelector('.sens-value');
    assert.ok(slider && box, 'slider and value box present');
    assert.strictEqual(Number(slider.value), Number(box.value));
    assert.ok(Number(box.value) >= 1 && Number(box.value) <= 400);
    assert.ok(row.querySelector('.step-btn.minus') && row.querySelector('.step-btn.plus'));
  });
  // Header summary and confidence.
  assert.ok(doc.querySelector('.result-head').textContent.includes('Tecno Camon 18P'));
  assert.ok(doc.querySelector('.result-head').textContent.includes('60 FPS'));
  assert.ok(doc.querySelector('.confidence-box').textContent.includes('%'));
  const active = doc.querySelector('[data-step-indicator].active');
  assert.strictEqual(active.dataset.stepIndicator, '5');
});

test('category tabs switch rows and values', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toResult(dom);
  const cameraFirst = doc.querySelector('.sens-row .sens-value').value;
  click(dom, '[data-action="sens-tab"][data-tab="ads"]');
  const adsFirst = doc.querySelector('.sens-row .sens-value').value;
  assert.notStrictEqual(adsFirst, cameraFirst, 'ADS values differ from Camera');
  assert.ok(doc.querySelector('[data-action="sens-tab"][data-tab="ads"]').classList.contains('active'));
  click(dom, '[data-action="sens-tab"][data-tab="gyro"]');
  const gyroFirst = Number(doc.querySelector('.sens-row .sens-value').value);
  assert.ok(gyroFirst > 150, 'gyro values are high like in game');
  click(dom, '[data-action="sens-tab"][data-tab="adsGyro"]');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 10);
});

test('slider drag, value box and +/- update live; reset restores generated', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toResult(dom);
  const row = doc.querySelector('.sens-row');
  const generated = Number(row.querySelector('.sens-value').value);
  const slider = row.querySelector('.sens-slider');
  slider.value = '200';
  slider.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.strictEqual(row.querySelector('.sens-value').value, '200', 'slider updates value box');
  click(dom, '.sens-row .step-btn.plus');
  assert.strictEqual(row.querySelector('.sens-value').value, '205', 'plus adds 5');
  click(dom, '.sens-row .step-btn.minus');
  click(dom, '.sens-row .step-btn.minus');
  assert.strictEqual(row.querySelector('.sens-value').value, '195', 'minus subtracts 5');
  const box = row.querySelector('.sens-value');
  box.value = '150';
  box.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.strictEqual(row.querySelector('.sens-slider').value, '150', 'value box updates slider');
  click(dom, '[data-action="reset-generated"]');
  assert.strictEqual(doc.querySelector('.sens-row .sens-value').value, String(generated),
    'reset restores generated value');
});

test('gyro off shows zeroed gyro tab with note', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toPlayerStep(dom);
  click(dom, '[data-action="option"][data-field="gyroMode"][data-value="off"]');
  click(dom, '[data-action="generate"]');
  await wait(1100);
  click(dom, '[data-action="sens-tab"][data-tab="gyro"]');
  const values = [...doc.querySelectorAll('.sens-value')].map(el => Number(el.value));
  assert.ok(values.every(v => v === 0), 'gyro values zero when off');
  assert.ok(doc.querySelector('.gyro-note').textContent.includes('Gyroscope is off'));
  assert.strictEqual(doc.querySelector('.sens-slider').disabled, true);
});

test('copy, export and save work from result; saved load restores panel', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toResult(dom);
  click(dom, '[data-action="export-txt"]');
  assert.ok(doc.getElementById('toast').textContent.includes('Export ready'));
  click(dom, '[data-action="copy"]');
  await wait(40);
  assert.ok(doc.getElementById('toast').textContent.includes('copied'));
  click(dom, '[data-action="save-profile"]');
  assert.ok(doc.querySelectorAll('#savedList .saved-row').length >= 1);
  // Edit inputs clears the panel and returns to step 1 with data preserved.
  click(dom, '[data-action="edit-inputs"]');
  assert.strictEqual(doc.getElementById('step-1').hidden, false);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'panel cleared on edit');
  assert.strictEqual(doc.getElementById('deviceInput').value, 'Tecno Camon 18P');
  // Saved is gated again until a result exists; regenerate then load.
  click(dom, '#toResearchBtn');
  await wait(40);
  click(dom, '#toPlayerBtn');
  click(dom, '[data-action="generate"]');
  await wait(1100);
  click(dom, '[data-action="nav"][data-view="saved"]');
  click(dom, '[data-action="load-saved"]');
  assert.strictEqual(doc.getElementById('step-5').hidden, false);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 10);
  click(dom, '[data-action="nav"][data-view="saved"]');
  click(dom, '[data-action="delete-saved"]');
  assert.ok(doc.getElementById('savedList').textContent.includes('No saved'));
});

test('compare and saved tools are gated before generation, unlock after', async () => {
  const dom = load();
  const doc = dom.window.document;
  click(dom, '[data-action="nav"][data-view="compare"]');
  assert.strictEqual(doc.getElementById('compareGate').hidden, false);
  assert.strictEqual(doc.getElementById('compareTool').hidden, true);
  click(dom, '[data-action="nav"][data-view="saved"]');
  assert.strictEqual(doc.getElementById('savedGate').hidden, false);
  click(dom, '[data-action="nav"][data-view="lab"]');
  await toResult(dom);
  click(dom, '[data-action="nav"][data-view="compare"]');
  assert.strictEqual(doc.getElementById('compareTool').hidden, false);
  click(dom, '[data-action="compare"]');
  assert.strictEqual(doc.querySelectorAll('#compareResult .device-card').length, 2);
});

test('devices browser pick starts wizard with that device', () => {
  const dom = load();
  const doc = dom.window.document;
  assert.ok(doc.querySelectorAll('.device-card').length >= 60);
  click(dom, '[data-action="nav"][data-view="devices"]');
  assert.ok(doc.getElementById('view-devices').classList.contains('active'));
  click(dom, '[data-action="pick-device"][data-id="apple-iphone-13"]');
  assert.ok(doc.getElementById('view-lab').classList.contains('active'));
  assert.strictEqual(doc.getElementById('step-1').hidden, false);
  assert.strictEqual(doc.getElementById('deviceInput').value, 'Apple iPhone 13');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, false);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0);
});

test('custom device builder feeds the wizard', async () => {
  const dom = load();
  const doc = dom.window.document;
  click(dom, '[data-action="toggle-custom"]');
  assert.strictEqual(doc.getElementById('customBox').hidden, false);
  type(dom, '#customName', 'Batman Phone X');
  click(dom, '[data-action="apply-custom"]');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, false);
  click(dom, '#toResearchBtn');
  await wait(40);
  assert.ok(doc.getElementById('specMode').textContent.includes('custom specs'));
  assert.ok(doc.getElementById('researchTitle').textContent.includes('Batman Phone X'));
});

test('calibration, training checklist and rating work', () => {
  const dom = load();
  const doc = dom.window.document;
  click(dom, '[data-action="nav"][data-view="training"]');
  click(dom, '[data-action="start-calibration"]');
  for (let i = 0; i < 8; i++) click(dom, '[data-action="cal-target"]');
  assert.ok(doc.getElementById('calResult').textContent.includes('multiplier'));
  const box = doc.querySelector('[data-action-change="training"]');
  box.checked = true;
  box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.ok(doc.getElementById('trainingProgress').textContent.includes('1/6'));
  click(dom, '[data-action="rate"][data-rating="5"]');
  assert.ok(doc.getElementById('feedbackNote').textContent.includes('Great'));
});

test('first page is device entry, no dashboard anywhere', () => {
  const dom = load();
  const doc = dom.window.document;
  assert.strictEqual(doc.getElementById('view-dashboard'), null, 'dashboard removed');
  assert.strictEqual(doc.querySelector('[data-view="dashboard"]'), null, 'no dashboard nav');
  assert.ok(doc.getElementById('view-lab').classList.contains('active'), 'lab is first page');
  assert.strictEqual(doc.getElementById('step-1').hidden, false, 'step 1 device entry visible');
  assert.ok(doc.getElementById('step-1').textContent.includes('What is your device?'));
  assert.ok(doc.querySelector('[data-action="nav"][data-view="lab"]').classList.contains('active'));
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'no sensitivity on first page');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, true);
});

test('camper style is selectable with funny copy and generates camper sensi', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toPlayerStep(dom);
  const camperBtn = doc.querySelector('[data-action="option"][data-field="style"][data-value="camper"]');
  assert.ok(camperBtn, 'camper option exists');
  assert.strictEqual(camperBtn.textContent.trim(), 'Camper');
  click(dom, '[data-action="option"][data-field="style"][data-value="camper"]');
  assert.ok(camperBtn.classList.contains('active'));
  assert.ok(doc.getElementById('styleNote').textContent.includes(
    'Camper — bushes are your home, patience is your weapon'));
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'still gated before generate');
  click(dom, '[data-action="generate"]');
  await wait(1100);
  assert.strictEqual(doc.getElementById('step-5').hidden, false);
  assert.ok(doc.querySelector('.result-head').textContent.includes('Camper'));
  assert.ok(doc.getElementById('resultMount').textContent.includes('holding your breath in a bush'));
  assert.ok(doc.getElementById('resultMount').textContent.includes('bush is doing the rushing'));
  // Bush Camper preset also selects camper.
  click(dom, '.build-another-panel [data-action="build-another-device"]');
  await toPlayerStep(dom);
  click(dom, '[data-action="preset"][data-preset="Bush Camper"]');
  assert.ok(doc.querySelector('[data-action="option"][data-field="style"][data-value="camper"]').classList.contains('active'));
});

test('review section validates, submits, suggests and applies adjustment; edit resubmits', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toResult(dom);
  const review = doc.getElementById('reviewSection');
  assert.ok(review, 'review section at end of result');
  assert.ok(review.textContent.includes('Review your sensitivity'));
  assert.strictEqual(doc.querySelectorAll('#reviewStars [data-action="review-rate"]').length, 5);
  assert.strictEqual(doc.querySelectorAll('#reviewChips [data-action="review-chip"]').length, 7);
  click(dom, '[data-action="submit-review"]');
  assert.strictEqual(doc.getElementById('reviewError').hidden, false, 'rating required');
  const cameraBefore = Number(doc.querySelector('.sens-row .sens-value').value);
  click(dom, '[data-action="review-rate"][data-rating="4"]');
  click(dom, '[data-action="review-chip"][data-chip="aim-fast"]');
  click(dom, '[data-action="review-chip"][data-chip="recoil-high"]');
  type(dom, '#reviewComment', 'Close range is too fast and 3x spray climbs.');
  click(dom, '[data-action="submit-review"]');
  assert.ok(doc.getElementById('reviewSection').textContent.includes('Thank you for your review'));
  assert.ok(doc.getElementById('reviewSection').textContent.includes('Reduce Camera and ADS sensitivity by 5%'));
  assert.ok(doc.getElementById('reviewSection').textContent.includes('Increase ADS Gyroscope by 8%'));
  assert.ok(doc.getElementById('toast').textContent.includes('review saved'));
  click(dom, '[data-action="apply-review-adjustment"]');
  const cameraAfter = Number(doc.querySelector('.sens-row .sens-value').value);
  assert.ok(cameraAfter < cameraBefore, 'adjustment lowers camera slider');
  assert.ok(doc.querySelector('[data-action="apply-review-adjustment"]').disabled, 'adjustment marked applied');
  click(dom, '[data-action="edit-review"]');
  assert.ok(doc.getElementById('reviewComment').value.includes('Close range'));
  click(dom, '[data-action="review-chip"][data-chip="aim-fast"]');
  click(dom, '[data-action="review-chip"][data-chip="aim-slow"]');
  click(dom, '[data-action="submit-review"]');
  assert.ok(doc.getElementById('reviewSection').textContent.includes('Increase Camera and ADS sensitivity by 5%'));
  assert.strictEqual(doc.querySelector('[data-action="apply-review-adjustment"]').disabled, false,
    'changed review can apply a new adjustment');
});

test('build another device sensi button in header and at very end resets to step 1', async () => {
  const dom = load();
  const doc = dom.window.document;
  await toResult(dom);
  const buttons = [...doc.querySelectorAll('[data-action="build-another-device"]')];
  assert.strictEqual(buttons.length, 2, 'header + final build-another buttons');
  buttons.forEach(b => assert.strictEqual(b.textContent.trim(), 'Build Another Device Sensi'));
  assert.ok(doc.querySelector('.result-nav-actions [data-action="build-another-device"]'),
    'button near result header actions');
  const finalBtn = doc.querySelector('.build-another-panel [data-action="build-another-device"]');
  assert.ok(finalBtn, 'prominent final button');
  // Final panel is after the review section and is the last block in the result.
  const mount = doc.getElementById('resultMount');
  assert.strictEqual(mount.lastElementChild.className, 'build-another-panel');
  assert.ok(doc.getElementById('reviewSection').compareDocumentPosition(finalBtn) &
    dom.window.Node.DOCUMENT_POSITION_FOLLOWING, 'final button after review');
  click(dom, '.build-another-panel [data-action="build-another-device"]');
  assert.ok(doc.getElementById('view-lab').classList.contains('active'));
  assert.strictEqual(doc.getElementById('step-1').hidden, false, 'back to device entry page');
  assert.ok(doc.getElementById('step-1').textContent.includes('What is your device?'));
  assert.strictEqual(doc.getElementById('deviceInput').value, '', 'device cleared');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, true);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'sensitivity hidden after reset');
  assert.strictEqual(doc.getElementById('resultMount').innerHTML.trim(), '', 'result/review cleared');
  // Header button also resets after a fresh generation.
  await toResult(dom);
  click(dom, '.result-nav-actions [data-action="build-another-device"]');
  assert.strictEqual(doc.getElementById('step-1').hidden, false);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0);
});

test('one-file preview inlined, gated and clickable end to end', async () => {
  const preview = path.join(root, '..', 'your_files', 'sensiforge', 'sensiforge-preview.html');
  const html = fs.readFileSync(preview, 'utf8');
  assert.ok(!html.includes('src="core.js"') && !html.includes('src="app.js"') && !html.includes('href="styles.css"'));
  assert.ok(!/https?:\/\//.test(html), 'no external refs');
  assert.ok(!html.toLowerCase().includes('dashboard'), 'no dashboard in preview');
  const dom = load(preview);
  await wait(80);
  const doc = dom.window.document;
  assert.strictEqual(doc.getElementById('view-dashboard'), null, 'preview has no dashboard');
  assert.ok(doc.getElementById('view-lab').classList.contains('active'), 'preview starts on device page');
  assert.strictEqual(doc.getElementById('step-1').hidden, false);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'preview starts gated');
  assert.strictEqual(doc.getElementById('toResearchBtn').disabled, true);
  await toPlayerStep(dom);
  click(dom, '[data-action="option"][data-field="style"][data-value="camper"]');
  assert.ok(doc.getElementById('styleNote').textContent.includes('bushes are your home'));
  click(dom, '[data-action="generate"]');
  await wait(1100);
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 10);
  assert.ok(doc.getElementById('reviewSection'), 'preview review section present');
  click(dom, '[data-action="sens-tab"][data-tab="adsGyro"]');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 10);
  click(dom, '.build-another-panel [data-action="build-another-device"]');
  assert.strictEqual(doc.getElementById('step-1').hidden, false, 'preview resets to device page');
  assert.strictEqual(doc.querySelectorAll('.sens-row').length, 0, 'preview hides sensitivity after reset');
});
