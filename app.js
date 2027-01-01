(function () {
  'use strict';
  var Core = window.SensiCore;
  var $ = function (id) { return document.getElementById(id); };
  var clone = function (v) { return JSON.parse(JSON.stringify(v)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* Safe storage: sandboxed previews may throw on localStorage access. */
  var memory = {};
  var store = {
    get: function (k, fallback) {
      try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; }
      catch (e) { return k in memory ? memory[k] : fallback; }
    },
    set: function (k, v) {
      memory[k] = v;
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* in-memory only */ }
    }
  };

  var CATEGORIES = [
    { key: 'camera', label: 'Camera Sensitivity' },
    { key: 'ads', label: 'ADS Sensitivity' },
    { key: 'gyro', label: 'Gyroscope' },
    { key: 'adsGyro', label: 'ADS Gyroscope' }
  ];
  /* PUBG settings rows. Core engine stores TPP/FPP combined at index 0;
     the result screen expands it into separate TPP and FPP rows. */
  var ROW_DEFS = [
    { label: 'TPP (No Scope)', index: 0 },
    { label: 'FPP (No Scope)', index: 0, fpp: true },
    { label: 'Red Dot / Holographic', index: 1 },
    { label: '2x Scope', index: 2 },
    { label: '3x Scope', index: 3 },
    { label: '4x Scope', index: 4 },
    { label: '6x Scope', index: 5 },
    { label: '8x Scope', index: 6 },
    { label: 'Vehicle', index: 7 },
    { label: 'Free Look', index: 8 }
  ];
  var POPULAR = ['tecno-camon-18p', 'apple-iphone-13', 'redmi-note-13-pro',
    'samsung-galaxy-a55', 'poco-x6-pro', 'apple-ipad-mini-6'];
  var TRAINING = [
    ['Recoil wall test', 'Training ground: spray a wall with 3x and 4x. Bullets climb: raise ADS Gyroscope by 10. Bullets pull down: lower it by 10.'],
    ['Flick test', 'TDM: flick between two corners. Overshooting heads: Camera (No Scope) down 5. Stopping short: up 5.'],
    ['Scope tracking', 'Track a moving target with 2x and 3x. Shaky aim: ADS down 5. Lagging behind: ADS up 5.'],
    ['Close-range hip fire', 'Close fights in TDM. Turning feels heavy: raise TPP (No Scope) by 10.'],
    ['Sniper stability', '6x and 8x on distant targets. Small movements should stay small; lower 8x ADS if the scope jitters.'],
    ['Real match check', 'Play three matches without changing anything. Judge the setup only after the third match.']
  ];

  var REVIEW_CHIPS = [
    { key: 'recoil-perfect', label: 'Recoil perfect' },
    { key: 'recoil-high', label: 'Recoil too high' },
    { key: 'aim-fast', label: 'Aim too fast' },
    { key: 'aim-slow', label: 'Aim too slow' },
    { key: 'gyro-comfortable', label: 'Gyro comfortable' },
    { key: 'gyro-strong', label: 'Gyro too strong' },
    { key: 'scope-good', label: 'Scope tracking good' }
  ];
  function defaultProfile() {
    return { style: 'balanced', claw: 3, gyroMode: 'always', experience: 'intermediate',
      recoil: 'balanced', scopePref: 'balanced', feel: 0 };
  }
  function defaultReview() {
    return { rating: 0, chips: [], comment: '', submitted: false,
      adjustmentApplied: false, appliedSignature: '', suggestion: null };
  }

  var state = {
    step: 1,
    device: null,          // selected known/custom device object
    deviceName: '',        // typed name (may be unknown, researched in step 2)
    custom: false,
    research: null,        // {mode, fps, confidence, evidence, sources, refresh, screen, gyroLabel}
    fpsOverride: '',
    profile: defaultProfile(),
    preset: null,
    result: null,          // engine result (only after Generate)
    generatedTables: null, // display tables as generated (for reset)
    displayTables: null,   // display tables, user-adjustable
    activeTab: 'camera',
    review: defaultReview(),
    calibration: store.get('sensiforge-calibration', 1),
    saved: store.get('sensiforge-saved', []),
    trainingDone: store.get('sensiforge-training', []),
    cal: null,
    generating: false
  };

  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }
  function backendAvailable() {
    return typeof fetch === 'function' && location.protocol.indexOf('http') === 0;
  }
  function fpsUsed() {
    if (state.fpsOverride) return Number(state.fpsOverride);
    if (state.research) return state.research.fps;
    if (state.device) return state.device.fps || 60;
    return 60;
  }
  function fullProfile() {
    var p = clone(state.profile);
    p.calibration = state.calibration;
    p.fps = fpsUsed();
    return p;
  }

  /* ---------- Navigation / stepper ---------- */
  function switchView(view) {
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + view);
    });
    document.querySelectorAll('[data-action="nav"]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === view);
    });
    updateToolGates();
    if (!/jsdom/i.test(navigator.userAgent)) { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} }
  }
  function resetWizard(keepPreset) {
    var presetName = keepPreset ? state.preset : null;
    var presetProfile = keepPreset ? clone(state.profile) : null;
    state.device = null;
    state.deviceName = '';
    state.custom = false;
    state.research = null;
    state.fpsOverride = '';
    state.profile = presetProfile || defaultProfile();
    state.preset = presetName;
    state.result = null;
    state.generatedTables = null;
    state.displayTables = null;
    state.activeTab = 'camera';
    state.review = defaultReview();
    state.generating = false;
    $('deviceInput').value = '';
    $('fpsOverride').value = '';
    $('customBox').hidden = true;
    $('deviceError').hidden = true;
    $('resultMount').innerHTML = '';
    hideSuggestions();
    renderSelected();
    syncOptions();
    updateToolGates();
    switchView('lab');
    goStep(1);
  }
  function buildAnotherDevice() {
    resetWizard(false);
    toast('Build another device sensi — what is your device?');
  }
  function goStep(step) {
    state.step = step;
    for (var i = 1; i <= 5; i++) {
      var panel = $('step-' + i);
      if (panel) panel.hidden = i !== step;
    }
    document.querySelectorAll('[data-step-indicator]').forEach(function (li) {
      var n = Number(li.dataset.stepIndicator);
      li.classList.toggle('active', n === step);
      li.classList.toggle('done', n < step);
      li.querySelector('.step-num').textContent = n < step ? '✓' : String(n);
    });
    if (!/jsdom/i.test(navigator.userAgent)) { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} }
  }
  function updateToolGates() {
    var unlocked = !!state.result;
    $('compareGate').hidden = unlocked;
    $('compareTool').hidden = !unlocked;
    $('savedGate').hidden = unlocked;
    $('savedTool').hidden = !unlocked;
  }
  function clearResult() {
    state.result = null;
    state.generatedTables = null;
    state.displayTables = null;
    state.activeTab = 'camera';
    state.review = defaultReview();
    $('resultMount').innerHTML = '';
    updateToolGates();
  }

  /* ---------- Step 1: device ---------- */
  function renderPopular() {
    $('popularChips').innerHTML = POPULAR.map(function (id) {
      var d = Core.DEVICES.find(function (x) { return x.id === id; });
      return d ? '<button type="button" class="chip" data-action="popular-device" data-id="' + d.id + '">' + esc(d.name) + '</button>' : '';
    }).join('');
  }
  function renderSelected() {
    var box = $('selectedDevice');
    if (state.device) {
      var d = state.device;
      box.hidden = false;
      box.innerHTML = '<strong>' + esc(d.name) + '</strong><br><span>' +
        d.screen + '" display · ' + d.refresh + 'Hz · ' + d.ram + 'GB RAM · ' +
        esc(d.tier) + ' tier · gyroscope: ' + esc(d.gyro) + '</span>';
    } else if (state.deviceName) {
      box.hidden = false;
      box.innerHTML = '<strong>' + esc(state.deviceName) + '</strong><br><span>Not in the built-in database. We will research its PUBG Mobile FPS in the next step.</span>';
    } else {
      box.hidden = true;
      box.innerHTML = '';
    }
    $('toResearchBtn').disabled = !(state.device || state.deviceName.trim().length >= 2);
  }
  function selectDevice(device, custom) {
    state.device = device ? clone(device) : null;
    state.deviceName = device ? device.name : state.deviceName;
    state.custom = !!custom;
    state.research = null;
    state.fpsOverride = '';
    $('fpsOverride').value = '';
    $('deviceInput').value = state.deviceName;
    $('deviceError').hidden = true;
    hideSuggestions();
    if (state.result) clearResult();
    renderSelected();
  }
  function hideSuggestions() {
    var s = $('suggestions');
    s.hidden = true;
    s.innerHTML = '';
  }
  function renderSuggestions(query) {
    var box = $('suggestions');
    var q = query.trim();
    if (q.length < 2) { hideSuggestions(); return; }
    var matches = Core.searchDevices(q).slice(0, 8);
    if (!matches.length) { hideSuggestions(); return; }
    box.innerHTML = matches.map(function (d) {
      return '<button type="button" data-action="suggest-device" data-id="' + d.id + '">' +
        '<span>' + esc(d.name) + '</span><small>' + d.refresh + 'Hz · ' + esc(d.tier) + ' tier</small></button>';
    }).join('');
    box.hidden = false;
  }
  function onDeviceInput(value) {
    var name = value.trim();
    state.deviceName = name;
    var exact = Core.DEVICES.find(function (d) { return d.name.toLowerCase() === name.toLowerCase(); });
    if (exact) {
      state.device = clone(exact);
      state.custom = false;
    } else if (state.device && state.device.name.toLowerCase() !== name.toLowerCase()) {
      state.device = null;
      state.custom = false;
    }
    state.research = null;
    $('deviceError').hidden = true;
    renderSuggestions(value);
    renderSelected();
  }

  /* ---------- Step 2: research ---------- */
  function modeLabel(mode) {
    return { 'live-web': 'Live web research', 'local-database': 'Local database',
      'offline-estimate': 'Offline estimate', 'custom-device': 'Your custom specs' }[mode] || mode;
  }
  function renderResearch() {
    var r = state.research;
    if (!r) return;
    $('researchTitle').textContent = state.device ? state.device.name : state.deviceName;
    $('specFps').textContent = fpsUsed() + ' FPS';
    $('specRefresh').textContent = (r.refresh || (state.device && state.device.refresh) || '—') + 'Hz';
    $('specScreen').textContent = (r.screen || (state.device && state.device.screen) || '—') + '"';
    $('specGyro').textContent = r.gyroLabel || '—';
    $('specConfidence').textContent = r.confidence + '%';
    $('specMode').textContent = modeLabel(r.mode);
    $('researchEvidence').textContent = r.evidence;
    $('researchSources').innerHTML = (r.sources || []).map(function (src) {
      return '<a href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(src.title) +
        '<small>' + esc(src.snippet || '') + '</small></a>';
    }).join('');
    $('fpsUsed').textContent = 'Using ' + fpsUsed() + ' FPS for your sensitivity';
    $('researchStatus').hidden = true;
    $('researchBody').hidden = false;
    $('toPlayerBtn').disabled = false;
  }
  function localResearch() {
    var name = state.deviceName.trim();
    var found = state.device ||
      Core.DEVICES.find(function (d) { return d.name.toLowerCase() === name.toLowerCase(); }) ||
      (name.length >= 4 ? Core.searchDevices(name)[0] : null);
    if (state.custom && state.device) {
      var est = Core.estimateFps(state.device);
      return { device: state.device, research: {
        mode: 'custom-device', fps: state.device.fps || est.fps, confidence: 55,
        refresh: state.device.refresh, screen: state.device.screen,
        gyroLabel: state.device.gyro,
        evidence: 'Using the specifications you entered. Estimated PUBG Mobile support for a ' +
          state.device.tier + ' tier device is ' + (state.device.fps || est.fps) + ' FPS. Correct it below if you know better.',
        sources: [] } };
    }
    if (found) {
      var device = clone(found);
      return { device: device, research: {
        mode: 'local-database', fps: device.fps || 60, confidence: 84,
        refresh: device.refresh, screen: device.screen, gyroLabel: device.gyro,
        evidence: 'Matched ' + device.name + ' in the SensiForge device database. Estimated PUBG Mobile support is ' +
          (device.fps || 60) + ' FPS on ' + device.graphics + ' graphics.',
        sources: [] } };
    }
    var unknown = { id: null, brand: 'Unknown', model: name, name: name, screen: 6.7,
      refresh: 120, ram: 8, tier: 'mid', gyro: 'good', fps: 60,
      graphics: 'Smooth + 60 FPS target' };
    return { device: unknown, research: {
      mode: 'offline-estimate', fps: 60, confidence: 35, refresh: 120, screen: 6.7,
      gyroLabel: 'unknown (assumed good)',
      evidence: '"' + name + '" is not in the built-in database and live web research needs the SensiForge backend running. ' +
        'This is an honest offline 60 FPS estimate — set the correct FPS below if you know it.',
      sources: [] } };
  }
  async function runResearch() {
    goStep(2);
    $('researchTitle').textContent = 'Analysing ' + (state.device ? state.device.name : state.deviceName);
    $('researchStatus').hidden = false;
    $('researchStatusText').textContent = 'Checking PUBG Mobile FPS support…';
    $('researchBody').hidden = true;
    $('toPlayerBtn').disabled = true;

    if (!state.custom && backendAvailable()) {
      try {
        var res = await fetch('/api/devices/research', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_name: state.deviceName })
        });
        if (res.ok) {
          var data = await res.json();
          if (data.device) {
            state.device = data.device;
          } else {
            state.device = { id: null, brand: 'Researched', model: state.deviceName,
              name: data.device_name, screen: data.screen || 6.7,
              refresh: data.refresh || 120, ram: 8, tier: 'mid',
              gyro: data.gyro_mentioned ? 'good' : 'basic', fps: data.fps,
              graphics: 'Smooth + ' + data.fps + ' FPS target' };
          }
          state.device.fps = data.fps;
          state.deviceName = state.device.name;
          state.research = { mode: data.mode, fps: data.fps, confidence: data.confidence,
            refresh: data.refresh, screen: data.screen,
            gyroLabel: state.device.gyro, evidence: data.evidence, sources: data.sources || [] };
          $('engineStatus').textContent = 'FastAPI backend connected';
          renderResearch();
          return;
        }
      } catch (e) { /* fall through to local research */ }
    }
    var local = localResearch();
    state.device = local.device;
    state.deviceName = local.device.name;
    state.research = local.research;
    renderResearch();
  }

  /* ---------- Step 3: player ---------- */
  function syncOptions() {
    document.querySelectorAll('[data-action="option"]').forEach(function (btn) {
      var field = btn.dataset.field;
      var value = field === 'claw' ? Number(btn.dataset.value) : btn.dataset.value;
      btn.classList.toggle('active', state.profile[field] === value);
    });
    $('feel').value = state.profile.feel;
    updateFeelLabel();
    var styleNotes = {
      rusher: 'Rusher — fast turns, close-range pressure, no fear.',
      balanced: 'Balanced — steady aim with enough speed for every fight.',
      sniper: 'Sniper — calm scoped aim for long-range shots.',
      igl: 'IGL — controlled movement while you call the shots.',
      camper: 'Camper — bushes are your home, patience is your weapon.'
    };
    var styleNote = $('styleNote');
    if (styleNote) styleNote.textContent = styleNotes[state.profile.style] || '';
    document.querySelectorAll('[data-action="preset"]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.preset === state.preset);
    });
  }
  function updateFeelLabel() {
    var v = Number(state.profile.feel);
    $('feelLabel').textContent = (v > 0 ? '+' : '') + v + ' · ' +
      (v > 12 ? 'Fast / Flicky' : v < -12 ? 'Slow / Stable' : 'Balanced');
  }
  function renderPresets() {
    $('presetBox').innerHTML = Object.keys(Core.PRESETS).map(function (name) {
      return '<button type="button" class="chip" data-action="preset" data-preset="' + esc(name) + '">' + esc(name) + '</button>';
    }).join('');
  }
  function renderPlayerSummary() {
    $('playerSummary').textContent = 'Device: ' + (state.device ? state.device.name : state.deviceName) +
      ' · PUBG Mobile ' + fpsUsed() + ' FPS. Now tell us how you play.';
  }

  /* ---------- Step 4/5: generate + result ---------- */
  function expandTables(tables) {
    var out = {};
    CATEGORIES.forEach(function (cat) {
      out[cat.key] = ROW_DEFS.map(function (def) {
        var base = tables[cat.key][def.index].value;
        var value = def.fpp && base > 0
          ? Math.max(1, Math.min(400, Math.round(base * 1.03 / 5) * 5))
          : base;
        return { label: def.label, value: value };
      });
    });
    return out;
  }
  function generate() {
    if (!state.device || state.generating) return;
    state.generating = true;
    goStep(4);
    var items = document.querySelectorAll('[data-gen-item]');
    items.forEach(function (li) { li.classList.remove('done'); });
    $('genProgress').style.width = '0%';
    items.forEach(function (li, i) {
      setTimeout(function () {
        li.classList.add('done');
        $('genProgress').style.width = ((i + 1) / items.length * 100) + '%';
      }, 160 * (i + 1));
    });
    setTimeout(function () { finishGenerate(); }, 160 * items.length + 220);
  }
  async function finishGenerate() {
    var profile = fullProfile();
    var result = Core.calculate(state.device, profile);
    if (backendAvailable()) {
      try {
        var payload = state.device.id
          ? { device_id: state.device.id, device: null, profile: profile }
          : { device_id: null, device: state.device, profile: profile };
        var res = await Promise.race([
          fetch('/api/calculate', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload) }),
          new Promise(function (_, reject) { setTimeout(function () { reject(new Error('timeout')); }, 2500); })
        ]);
        if (res.ok) {
          result = await res.json();
          $('engineStatus').textContent = 'FastAPI backend connected';
        }
      } catch (e) { /* offline engine result stands */ }
    }
    state.result = result;
    state.generatedTables = expandTables(result.tables);
    state.displayTables = clone(state.generatedTables);
    state.activeTab = 'camera';
    state.review = defaultReview();
    state.generating = false;
    renderResult();
    updateToolGates();
    renderSaved();
    goStep(5);
    toast('Sensitivity generated for ' + state.device.name);
  }
  function sliderFill(value) { return Math.max(0, Math.min(100, value / 4)) + '%'; }
  function rowsHtml(tabKey) {
    var gyroOff = (tabKey === 'gyro' || tabKey === 'adsGyro') && state.result && !state.result.gyroEnabled;
    var rows = state.displayTables[tabKey].map(function (row, i) {
      var disabled = gyroOff ? ' disabled' : '';
      return '<div class="sens-row" data-row="' + i + '">' +
        '<span class="sens-label">' + esc(row.label) + '</span>' +
        '<button type="button" class="step-btn minus" data-action="sens-step" data-dir="-5" title="Decrease by 5"' + disabled + '>−</button>' +
        '<input type="range" class="sens-slider" min="0" max="400" step="1" value="' + row.value + '"' +
          ' style="--fill:' + sliderFill(row.value) + '" aria-label="' + esc(row.label) + '"' + disabled + '>' +
        '<button type="button" class="step-btn plus" data-action="sens-step" data-dir="5" title="Increase by 5"' + disabled + '>+</button>' +
        '<input type="number" class="sens-value" min="0" max="400" value="' + row.value + '"' +
          ' aria-label="' + esc(row.label) + ' value"' + disabled + '>' +
        '</div>';
    }).join('');
    if (gyroOff) {
      rows += '<p class="gyro-note">Gyroscope is off in your profile, so these values stay at 0. ' +
        'Enable Always On or Scope On in Edit Inputs to generate gyro values.</p>';
    }
    return rows;
  }
  function profileSummaryText() {
    var p = state.profile;
    var style = { rusher: 'Rusher', balanced: 'Balanced', sniper: 'Sniper', igl: 'IGL', camper: 'Camper' }[p.style];
    var gyro = { always: 'Gyro Always On', scope: 'Gyro Scope On', off: 'Gyro Off' }[p.gyroMode];
    return style + ' · ' + p.claw + '-finger claw · ' + gyro;
  }
  function reviewChipLabel(key) {
    var chip = REVIEW_CHIPS.find(function (c) { return c.key === key; });
    return chip ? chip.label : key;
  }
  function buildReviewSuggestion() {
    var chips = state.review.chips;
    var factors = {};
    var notes = [];
    function multiply(category, factor) {
      factors[category] = (factors[category] || 1) * factor;
    }
    if (chips.includes('aim-fast')) {
      multiply('camera', 0.95); multiply('ads', 0.95);
      notes.push('Reduce Camera and ADS sensitivity by 5% so flicks stop overshooting.');
    }
    if (chips.includes('aim-slow')) {
      multiply('camera', 1.05); multiply('ads', 1.05);
      notes.push('Increase Camera and ADS sensitivity by 5% so turns and flicks arrive sooner.');
    }
    if (chips.includes('recoil-high')) {
      if (state.result && state.result.gyroEnabled) {
        multiply('adsGyro', 1.08);
        notes.push('Increase ADS Gyroscope by 8% for stronger recoil pull-down while scoped.');
      } else {
        multiply('ads', 0.95);
        notes.push('Gyroscope is off, so reduce ADS by 5% for steadier spray control.');
      }
    }
    if (chips.includes('gyro-strong')) {
      if (state.result && state.result.gyroEnabled) {
        multiply('gyro', 0.90); multiply('adsGyro', 0.90);
        notes.push('Reduce Gyroscope and ADS Gyroscope by 10% so tilt movement feels calmer.');
      } else {
        notes.push('Gyroscope is already off in this setup, so no gyro change is needed.');
      }
    }
    if (!notes.length && state.review.rating > 0 && state.review.rating <= 2) {
      multiply('camera', 0.95); multiply('ads', 0.95);
      notes.push('Your rating is low, so try Camera and ADS 5% lower for a calmer starting point, then test three matches.');
    }
    if (!notes.length) {
      notes.push('This setup is working for you. Keep these values for at least three matches before changing anything.');
    }
    var signature = JSON.stringify(factors);
    return { factors: factors, notes: notes, signature: signature,
      hasAdjustment: Object.keys(factors).length > 0 };
  }
  function reviewHtml() {
    var review = state.review;
    if (review.submitted) {
      var suggestion = review.suggestion || buildReviewSuggestion();
      var chipSummary = review.chips.length
        ? review.chips.map(reviewChipLabel).join(' · ') : 'No quick feedback selected';
      var applyButton = suggestion.hasAdjustment
        ? '<button type="button" class="btn primary" data-action="apply-review-adjustment"' +
          (review.adjustmentApplied ? ' disabled' : '') + '>' +
          (review.adjustmentApplied ? 'Adjustment applied' : 'Apply adjustment') + '</button>'
        : '';
      return '<section class="panel review-section" id="reviewSection" aria-label="Review your sensitivity">' +
        '<p class="step-kicker">Review</p><h3>Review your sensitivity</h3>' +
        '<div class="review-thanks"><strong>Thank you for your review.</strong>' +
        '<span>' + review.rating + '/5 · ' + esc(chipSummary) + '</span>' +
        (review.comment ? '<p>“' + esc(review.comment) + '”</p>' : '') + '</div>' +
        '<div class="review-suggestion"><h4>Smart adjustment suggestion</h4><ul>' +
          suggestion.notes.map(function (note) { return '<li>' + esc(note) + '</li>'; }).join('') +
        '</ul><div class="review-actions">' + applyButton +
        '<button type="button" class="btn" data-action="edit-review">Edit review</button></div></div>' +
        '</section>';
    }
    var stars = [1, 2, 3, 4, 5].map(function (rating) {
      return '<button type="button" data-action="review-rate" data-rating="' + rating + '"' +
        ' class="' + (rating <= review.rating ? 'on' : '') + '" aria-label="' + rating + ' star' +
        (rating === 1 ? '' : 's') + '">★</button>';
    }).join('');
    var chips = REVIEW_CHIPS.map(function (chip) {
      return '<button type="button" class="chip review-chip' +
        (review.chips.includes(chip.key) ? ' active' : '') +
        '" data-action="review-chip" data-chip="' + chip.key + '">' + esc(chip.label) + '</button>';
    }).join('');
    return '<section class="panel review-section" id="reviewSection" aria-label="Review your sensitivity">' +
      '<p class="step-kicker">Review</p><h3>Review your sensitivity</h3>' +
      '<p class="hint">Test it in the training ground or a match, then tell SensiForge how it feels. ' +
      'Your review creates a one-tap adjustment suggestion.</p>' +
      '<p class="group-label">Your rating</p>' +
      '<div class="stars review-stars" id="reviewStars">' + stars + '</div>' +
      '<p class="group-label">Quick feedback</p>' +
      '<div class="chip-row" id="reviewChips">' + chips + '</div>' +
      '<label class="review-comment-label" for="reviewComment">Comment <span>(optional)</span></label>' +
      '<textarea id="reviewComment" rows="3" placeholder="Example: 3x spray feels good, but close-range turns are too fast.">' +
        esc(review.comment) + '</textarea>' +
      '<p class="field-error" id="reviewError" role="alert" hidden>Select a star rating before submitting your review.</p>' +
      '<div class="review-actions">' +
        '<button type="button" class="btn primary" data-action="submit-review">Submit Review</button>' +
      '</div>' + '</section>';
  }
  function submitReview() {
    var comment = $('reviewComment');
    if (comment) state.review.comment = comment.value.trim();
    if (!state.review.rating) {
      var error = $('reviewError');
      if (error) error.hidden = false;
      toast('Select a star rating first');
      return;
    }
    state.review.suggestion = buildReviewSuggestion();
    if (state.review.appliedSignature !== state.review.suggestion.signature) {
      state.review.adjustmentApplied = false;
    }
    state.review.submitted = true;
    var record = {
      device: state.device ? state.device.name : state.deviceName,
      deviceId: state.device && state.device.id ? state.device.id : null,
      fps: fpsUsed(), rating: state.review.rating, chips: clone(state.review.chips),
      comment: state.review.comment, profile: clone(state.profile),
      suggestion: clone(state.review.suggestion), createdAt: new Date().toISOString()
    };
    var reviews = store.get('sensiforge-reviews', []);
    reviews.unshift(record);
    store.set('sensiforge-reviews', reviews.slice(0, 50));
    store.set('sensiforge-last-review', record);
    renderResult();
    toast('Thank you — review saved');
    if (backendAvailable()) {
      var note = state.review.chips.map(reviewChipLabel).join(', ') +
        (state.review.comment ? ' — ' + state.review.comment : '');
      fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: record.deviceId, rating: record.rating, note: note }) })
        .catch(function () { /* local review already saved */ });
    }
  }
  function applyReviewAdjustment() {
    var suggestion = state.review.suggestion || buildReviewSuggestion();
    if (!suggestion.hasAdjustment || state.review.adjustmentApplied) return;
    Object.keys(suggestion.factors).forEach(function (category) {
      var factor = suggestion.factors[category];
      state.displayTables[category].forEach(function (row) {
        row.value = row.value === 0 ? 0 :
          Math.max(1, Math.min(400, Math.round(row.value * factor)));
      });
    });
    state.review.adjustmentApplied = true;
    state.review.appliedSignature = suggestion.signature;
    renderResult();
    toast('Adjustment applied — test it in the training ground');
  }
  function renderResult() {
    if (!state.result || !state.displayTables) return;
    var r = state.result;
    var tabs = CATEGORIES.map(function (cat) {
      return '<button type="button" data-action="sens-tab" data-tab="' + cat.key + '"' +
        (state.activeTab === cat.key ? ' class="active"' : '') + '>' + cat.label + '</button>';
    }).join('');
    $('resultMount').innerHTML =
      '<div class="result-head">' +
        '<div><p class="step-kicker">Your sensitivity</p>' +
        '<h2>' + esc(state.device.name) + '</h2>' +
        '<p class="result-summary">PUBG Mobile <strong>' + fpsUsed() + ' FPS</strong> · ' +
          esc(profileSummaryText()) + '<br>Recommended graphics: ' + esc(r.graphics) + '</p></div>' +
        '<div class="confidence-box"><span>Confidence</span><strong>' + r.confidence + '%</strong></div>' +
      '</div>' +
      '<div class="settings-panel">' +
        '<div class="settings-titlebar"><strong>Sensitivity</strong><span>Drag sliders to fine-tune</span></div>' +
        '<div class="settings-tabs" role="tablist">' + tabs + '</div>' +
        '<div class="settings-body" id="settingsBody">' + rowsHtml(state.activeTab) + '</div>' +
      '</div>' +
      '<div class="result-nav-actions">' +
        '<span>Finished with this device?</span>' +
        '<button type="button" class="btn primary" data-action="build-another-device">Build Another Device Sensi</button>' +
      '</div>' +
      '<div class="result-actions">' +
        '<button type="button" class="btn primary" data-action="copy">Copy settings</button>' +
        '<button type="button" class="btn" data-action="export-txt">Export TXT</button>' +
        '<button type="button" class="btn" data-action="export-json">Export JSON</button>' +
        '<button type="button" class="btn" data-action="save-profile">Save profile</button>' +
        '<button type="button" class="btn ghost" data-action="reset-generated">Reset to generated</button>' +
        '<button type="button" class="btn ghost" data-action="edit-inputs">Edit inputs</button>' +
      '</div>' +
      '<div class="result-meta-grid">' +
        '<div class="panel"><h3>Why these values</h3><ul class="reason-list">' +
          r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="panel"><h3>Tuning tips</h3><ul class="tip-list">' +
          r.tips.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '</div>' + reviewHtml() +
      '<div class="build-another-panel">' +
        '<div><h3>Another device, another sensi</h3>' +
        '<p>Start again from the device page and build a fresh setup.</p></div>' +
        '<button type="button" class="btn primary big" data-action="build-another-device">Build Another Device Sensi</button>' +
      '</div>';
  }
  function setSensValue(rowEl, value) {
    var idx = Number(rowEl.dataset.row);
    value = Math.max(0, Math.min(400, Math.round(Number(value) || 0)));
    state.displayTables[state.activeTab][idx].value = value;
    var slider = rowEl.querySelector('.sens-slider');
    var box = rowEl.querySelector('.sens-value');
    slider.value = value;
    slider.style.setProperty('--fill', sliderFill(value));
    box.value = value;
  }
  function settingsText() {
    var lines = ['SensiForge — ' + state.device.name,
      'PUBG Mobile ' + fpsUsed() + ' FPS · ' + profileSummaryText(),
      'Graphics: ' + state.result.graphics,
      'Confidence: ' + state.result.confidence + '%',
      'Unofficial starting point — tune in the training ground.', ''];
    CATEGORIES.forEach(function (cat) {
      lines.push(cat.label.toUpperCase());
      state.displayTables[cat.key].forEach(function (row) {
        lines.push('- ' + row.label + ': ' + row.value + '%');
      });
      lines.push('');
    });
    return lines.join('\n');
  }
  function download(name, text, type) {
    try {
      var blob = new Blob([text], { type: type || 'text/plain' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 800);
    } catch (e) { /* export still confirmed by toast */ }
    toast('Export ready: ' + name);
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (err) { /* noop */ }
      ta.remove();
    }
    toast('Settings copied — paste anywhere');
  }

  /* ---------- Secondary tools ---------- */
  function renderDevices(list) {
    $('deviceCount').textContent = list.length + ' devices';
    $('deviceGrid').innerHTML = list.map(function (d) {
      return '<article class="device-card"><span class="badge">' + esc(d.brand) + '</span>' +
        '<h3>' + esc(d.name) + '</h3><p>' + d.screen + '" · ' + d.refresh + 'Hz · ' + d.ram + 'GB RAM<br>' +
        'Tier: ' + esc(d.tier) + ' · Gyroscope: ' + esc(d.gyro) + '<br>' + esc(d.graphics) + '</p>' +
        '<button type="button" class="btn small primary" data-action="pick-device" data-id="' + d.id + '">Use this device</button></article>';
    }).join('') || '<p class="note">No device found. Try another name, or build a custom device in the Lab.</p>';
  }
  function compare() {
    if (!state.result) { toast('Generate your sensitivity first'); return; }
    var a = Core.DEVICES.find(function (d) { return d.id === $('compareA').value; }) || Core.DEVICES[0];
    var b = Core.DEVICES.find(function (d) { return d.id === $('compareB').value; }) || Core.DEVICES[1];
    var p = fullProfile(); p.fps = null;
    function card(d) {
      var r = Core.calculate(d, p);
      var t = expandTables(r.tables);
      return '<div class="device-card"><span class="badge">' + esc(d.brand) + '</span><h3>' + esc(d.name) + '</h3>' +
        '<p>' + d.screen + '" · ' + d.refresh + 'Hz · PUBG ' + (d.fps || 60) + ' FPS · gyro ' + esc(d.gyro) + '<br>' + esc(d.graphics) + '</p>' +
        '<p>Camera <strong>' + t.camera[0].value + '</strong> · ADS <strong>' + t.ads[0].value + '</strong><br>' +
        'Gyroscope <strong>' + t.gyro[0].value + '</strong> · ADS Gyroscope <strong>' + t.adsGyro[0].value + '</strong><br>' +
        '3x ADS <strong>' + t.ads[4].value + '</strong> · 4x Gyroscope <strong>' + t.gyro[5].value + '</strong><br>' +
        'Confidence <strong>' + r.confidence + '%</strong></p></div>';
    }
    $('compareResult').innerHTML = card(a) + card(b);
    toast('Compared ' + a.name + ' vs ' + b.name);
  }
  function renderSaved() {
    $('savedList').innerHTML = state.saved.length ? state.saved.map(function (s, i) {
      return '<div class="saved-row"><div><strong>' + esc(s.name) + '</strong>' +
        '<span class="note">' + esc(s.device.name) + ' · ' + s.fps + ' FPS · Camera ' +
        s.tables.camera[0].value + ' · ADS ' + s.tables.ads[0].value +
        ' · Gyroscope ' + s.tables.gyro[0].value + '</span></div>' +
        '<span class="saved-actions">' +
        '<button type="button" class="btn small" data-action="load-saved" data-index="' + i + '">Load</button>' +
        '<button type="button" class="btn small ghost" data-action="delete-saved" data-index="' + i + '">Delete</button>' +
        '</span></div>';
    }).join('') : '<p class="note">No saved profiles yet. Generate a setup and tap Save Profile on the result screen.</p>';
  }
  function saveProfile() {
    if (!state.result) return;
    var entry = {
      name: state.device.name + ' · ' + state.profile.style,
      device: clone(state.device),
      profile: clone(state.profile),
      fps: fpsUsed(),
      research: clone(state.research),
      tables: clone(state.displayTables),
      generatedTables: clone(state.generatedTables),
      result: { confidence: state.result.confidence, reasons: state.result.reasons,
        tips: state.result.tips, graphics: state.result.graphics,
        gyroEnabled: state.result.gyroEnabled, pubgFps: state.result.pubgFps }
    };
    state.saved.unshift(entry);
    state.saved = state.saved.slice(0, 30);
    store.set('sensiforge-saved', state.saved);
    renderSaved();
    toast('Profile saved');
    if (backendAvailable()) {
      fetch('/api/profiles', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: entry.name, device: entry.device,
          profile: fullProfile(), result: entry }) }).catch(function () {});
    }
  }
  function loadSaved(index) {
    var s = state.saved[index];
    if (!s) return;
    state.device = clone(s.device);
    state.deviceName = s.device.name;
    state.custom = !s.device.id;
    state.profile = clone(s.profile);
    state.research = s.research ? clone(s.research) : {
      mode: 'local-database', fps: s.fps, confidence: 84,
      refresh: s.device.refresh, screen: s.device.screen,
      gyroLabel: s.device.gyro, evidence: 'Loaded from a saved profile.', sources: [] };
    state.fpsOverride = '';
    $('fpsOverride').value = '';
    state.result = clone(s.result);
    state.generatedTables = clone(s.generatedTables || s.tables);
    state.displayTables = clone(s.tables);
    state.activeTab = 'camera';
    state.review = defaultReview();
    $('deviceInput').value = state.deviceName;
    renderSelected();
    syncOptions();
    renderResult();
    updateToolGates();
    switchView('lab');
    goStep(5);
    toast('Loaded ' + s.name);
  }
  function renderTraining() {
    $('trainingList').innerHTML = TRAINING.map(function (t, i) {
      return '<label class="train"><input type="checkbox" data-action-change="training" data-index="' + i + '"' +
        (state.trainingDone.includes(i) ? ' checked' : '') + '>' +
        '<span><b>' + (i + 1) + '. ' + esc(t[0]) + '</b><span>' + esc(t[1]) + '</span></span></label>';
    }).join('');
    $('trainingProgress').textContent = state.trainingDone.length + '/' + TRAINING.length + ' steps complete';
  }
  function startCalibration() {
    state.cal = { round: 0, total: 8, hits: 0, misses: 0, times: [], started: 0 };
    $('calResult').textContent = 'Round 1/' + state.cal.total + ' — tap the target.';
    spawnTarget();
  }
  function spawnTarget() {
    var arena = $('calArena');
    var x = 10 + Math.random() * 80;
    var y = 14 + Math.random() * 72;
    arena.innerHTML = '<button type="button" class="target" data-action="cal-target" ' +
      'style="left:' + x + '%;top:' + y + '%" aria-label="Calibration target"></button>';
    state.cal.started = performance.now();
  }
  function finishCalibration() {
    var cal = state.cal;
    var avg = cal.times.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, cal.times.length);
    var accuracy = cal.hits / Math.max(1, cal.hits + cal.misses);
    state.calibration = Core.calibrationMultiplier(avg, accuracy);
    store.set('sensiforge-calibration', state.calibration);
    $('calArena').innerHTML = '<span class="arena-empty">Calibration complete</span>';
    $('calResult').textContent = 'Average reaction ' + Math.round(avg) + 'ms · accuracy ' +
      Math.round(accuracy * 100) + '% · feel multiplier x' + state.calibration.toFixed(2) +
      '. It will apply on your next generation.';
    state.cal = null;
    toast('Calibration applied x' + state.calibration.toFixed(2));
  }

  /* ---------- Events (one delegated handler) ---------- */
  document.addEventListener('click', function (event) {
    var el = event.target.closest ? event.target.closest('[data-action]') : null;
    if (!el) {
      if (state.cal && event.target.id === 'calArena') {
        state.cal.misses++;
        toast('Miss — tap the target');
      }
      if (event.target.id !== 'deviceInput') hideSuggestions();
      return;
    }
    var action = el.dataset.action;
    if (action === 'nav') switchView(el.dataset.view);
    else if (action === 'build-another-device') buildAnotherDevice();
    else if (action === 'review-rate') {
      state.review.rating = Number(el.dataset.rating);
      document.querySelectorAll('#reviewStars button').forEach(function (b) {
        b.classList.toggle('on', Number(b.dataset.rating) <= state.review.rating);
      });
      var reviewError = $('reviewError');
      if (reviewError) reviewError.hidden = true;
    }
    else if (action === 'review-chip') {
      var chipKey = el.dataset.chip;
      var commentBox = $('reviewComment');
      if (commentBox) state.review.comment = commentBox.value;
      state.review.chips = state.review.chips.includes(chipKey)
        ? state.review.chips.filter(function (x) { return x !== chipKey; })
        : state.review.chips.concat(chipKey);
      el.classList.toggle('active', state.review.chips.includes(chipKey));
    }
    else if (action === 'submit-review') submitReview();
    else if (action === 'edit-review') {
      state.review.submitted = false;
      renderResult();
      toast('Edit your review and submit again');
    }
    else if (action === 'apply-review-adjustment') applyReviewAdjustment();
    else if (action === 'popular-device' || action === 'suggest-device' || action === 'pick-device') {
      var found = Core.DEVICES.find(function (d) { return d.id === el.dataset.id; });
      if (found) {
        selectDevice(found, false);
        switchView('lab');
        goStep(1);
        toast(found.name + ' selected');
      }
    }
    else if (action === 'toggle-custom') {
      $('customBox').hidden = !$('customBox').hidden;
    }
    else if (action === 'apply-custom') {
      var tier = $('customTier').value;
      var fpsByTier = { low: 40, mid: 60, high: 90, flagship: 120 };
      var name = $('customName').value.trim() || 'Custom Device';
      selectDevice({
        id: null, brand: 'Custom', model: name, name: name,
        screen: Number($('customScreen').value) || 6.7,
        refresh: Number($('customRefresh').value) || 120,
        ram: Number($('customRam').value) || 8,
        tier: tier, gyro: $('customGyro').value,
        fps: fpsByTier[tier] || 60,
        graphics: 'Smooth + highest stable FPS'
      }, true);
      toast(name + ' ready — research it next');
    }
    else if (action === 'to-research') {
      if (!state.device && state.deviceName.trim().length < 2) {
        $('deviceError').hidden = false;
        $('deviceInput').focus();
        return;
      }
      $('deviceError').hidden = true;
      runResearch();
    }
    else if (action === 'back') goStep(Number(el.dataset.to));
    else if (action === 'to-player') {
      renderPlayerSummary();
      syncOptions();
      goStep(3);
    }
    else if (action === 'option') {
      var field = el.dataset.field;
      state.profile[field] = field === 'claw' ? Number(el.dataset.value) : el.dataset.value;
      state.preset = null;
      syncOptions();
    }
    else if (action === 'preset') {
      var preset = Core.PRESETS[el.dataset.preset];
      if (preset) {
        state.profile = { style: preset.style, claw: preset.claw, gyroMode: preset.gyroMode,
          experience: preset.experience, recoil: preset.recoil,
          scopePref: preset.scopePref, feel: preset.feel };
        state.preset = el.dataset.preset;
        syncOptions();
        toast(el.dataset.preset + ' preset applied');
      }
    }
    else if (action === 'generate') generate();
    else if (action === 'sens-tab') {
      state.activeTab = el.dataset.tab;
      document.querySelectorAll('[data-action="sens-tab"]').forEach(function (b) {
        b.classList.toggle('active', b.dataset.tab === state.activeTab);
      });
      $('settingsBody').innerHTML = rowsHtml(state.activeTab);
    }
    else if (action === 'sens-step') {
      var rowEl = el.closest('.sens-row');
      var idx = Number(rowEl.dataset.row);
      setSensValue(rowEl, state.displayTables[state.activeTab][idx].value + Number(el.dataset.dir));
    }
    else if (action === 'reset-generated') {
      state.displayTables = clone(state.generatedTables);
      $('settingsBody').innerHTML = rowsHtml(state.activeTab);
      toast('Reset to generated values');
    }
    else if (action === 'copy') copyText(settingsText());
    else if (action === 'export-txt') {
      download('sensiforge-' + state.device.name.replace(/\s+/g, '-').toLowerCase() + '.txt', settingsText());
    }
    else if (action === 'export-json') {
      download('sensiforge-settings.json', JSON.stringify({
        device: state.device, fps: fpsUsed(), profile: state.profile,
        confidence: state.result.confidence, tables: state.displayTables
      }, null, 2), 'application/json');
    }
    else if (action === 'save-profile') saveProfile();
    else if (action === 'load-saved') loadSaved(Number(el.dataset.index));
    else if (action === 'delete-saved') {
      state.saved.splice(Number(el.dataset.index), 1);
      store.set('sensiforge-saved', state.saved);
      renderSaved();
      toast('Saved profile deleted');
    }
    else if (action === 'clear-saved') {
      state.saved = [];
      store.set('sensiforge-saved', state.saved);
      renderSaved();
      toast('Saved profiles cleared');
    }
    else if (action === 'edit-inputs') {
      clearResult();
      $('deviceInput').value = state.deviceName;
      renderSelected();
      goStep(1);
      toast('Inputs preserved — adjust and generate again');
    }
    else if (action === 'compare') compare();
    else if (action === 'start-calibration') startCalibration();
    else if (action === 'cal-target') {
      if (!state.cal) return;
      state.cal.hits++;
      state.cal.times.push(performance.now() - state.cal.started);
      state.cal.round++;
      if (state.cal.round >= state.cal.total) finishCalibration();
      else {
        $('calResult').textContent = 'Round ' + (state.cal.round + 1) + '/' + state.cal.total + ' — keep going.';
        spawnTarget();
      }
    }
    else if (action === 'reset-training') {
      state.trainingDone = [];
      store.set('sensiforge-training', state.trainingDone);
      renderTraining();
      toast('Training checklist reset');
    }
    else if (action === 'rate') {
      var rating = Number(el.dataset.rating);
      document.querySelectorAll('#stars button').forEach(function (b) {
        b.classList.toggle('on', Number(b.dataset.rating) <= rating);
      });
      $('feedbackNote').textContent = rating >= 4
        ? 'Great — this setup style suits you. Keep it for a few matches before changing anything.'
        : 'Noted — run the tuning routine above and adjust one scope at a time.';
      toast('Thanks for rating ' + rating + '/5');
      if (backendAvailable()) {
        fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_id: state.device && state.device.id ? state.device.id : null,
            rating: rating, note: '' }) }).catch(function () {});
      }
    }
  });

  document.addEventListener('input', function (event) {
    var el = event.target;
    if (el.id === 'deviceInput') onDeviceInput(el.value);
    else if (el.id === 'feel') {
      state.profile.feel = Number(el.value);
      state.preset = null;
      updateFeelLabel();
      document.querySelectorAll('[data-action="preset"]').forEach(function (b) { b.classList.remove('active'); });
    }
    else if (el.id === 'browseSearch') {
      renderDevices(Core.searchDevices(el.value, $('brandFilter').value));
    }
    else if (el.classList && el.classList.contains('sens-slider')) {
      setSensValue(el.closest('.sens-row'), el.value);
    }
    else if (el.id === 'reviewComment') {
      state.review.comment = el.value;
    }
    else if (el.classList && el.classList.contains('sens-value')) {
      setSensValue(el.closest('.sens-row'), el.value);
    }
  });

  document.addEventListener('change', function (event) {
    var el = event.target;
    if (el.id === 'fpsOverride') {
      state.fpsOverride = el.value;
      if (state.research) renderResearch();
      toast(el.value ? 'Manual FPS set to ' + el.value : 'Using researched FPS');
    }
    else if (el.id === 'brandFilter') {
      renderDevices(Core.searchDevices($('browseSearch').value, el.value));
    }
    else if (el.dataset && el.dataset.actionChange === 'training') {
      var i = Number(el.dataset.index);
      state.trainingDone = el.checked
        ? Array.from(new Set(state.trainingDone.concat(i)))
        : state.trainingDone.filter(function (x) { return x !== i; });
      store.set('sensiforge-training', state.trainingDone);
      renderTraining();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && event.target.id === 'deviceInput') {
      event.preventDefault();
      hideSuggestions();
      if (state.device || state.deviceName.trim().length >= 2) runResearch();
      else {
        $('deviceError').hidden = false;
        toast('Select or enter your device first');
      }
    }
  });

  /* ---------- Init (robust in preview panels) ---------- */
  function init() {
    renderPopular();
    renderPresets();
    var brands = ['All'].concat(Array.from(new Set(Core.DEVICES.map(function (d) { return d.brand; }))).sort());
    $('brandFilter').innerHTML = brands.map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('');
    var options = Core.DEVICES.map(function (d) {
      return '<option value="' + d.id + '">' + esc(d.name) + '</option>';
    }).join('');
    $('compareA').innerHTML = options;
    $('compareB').innerHTML = options;
    $('compareA').value = 'tecno-camon-18p';
    $('compareB').value = 'apple-iphone-13';
    renderDevices(Core.DEVICES);
    renderSaved();
    renderTraining();
    syncOptions();
    renderSelected();
    updateToolGates();
    switchView('lab');
    goStep(1);
    if (backendAvailable()) {
      fetch('/api/health').then(function (r) { return r.json(); }).then(function (h) {
        if (h.status === 'ok') $('engineStatus').textContent = 'FastAPI backend connected';
      }).catch(function () { /* offline engine */ });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
