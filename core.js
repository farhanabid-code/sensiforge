(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SensiCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function D(brand, model, screen, refresh, tier, gyro, ram, graphics) {
    const fpsByTier = { low: 40, mid: 60, high: 90, flagship: 120 };
    return { id: (brand + '-' + model).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      brand, model, name: brand + ' ' + model, screen, refresh, tier, gyro, ram, graphics,
      fps: fpsByTier[tier] || 60 };
  }
  // Specs are approximate consumer specs for tuning guidance, not benchmarks.
  const DEVICES = [
    D('Tecno','Camon 18P',6.8,120,'mid','good',8,'Smooth + Ultra / Balanced + High'),
    D('Tecno','Camon 30',6.78,120,'mid','good',8,'Smooth + Ultra'),
    D('Tecno','Camon 20 Pro',6.67,120,'mid','good',8,'Smooth + Ultra'),
    D('Tecno','Pova 6 Pro',6.78,120,'mid','good',12,'Smooth + Ultra'),
    D('Tecno','Pova 5 Pro',6.78,120,'mid','good',8,'Smooth + Ultra'),
    D('Tecno','Spark 20 Pro',6.78,120,'low','basic',8,'Smooth + High/Ultra'),
    D('Infinix','Note 40 Pro',6.78,120,'mid','good',12,'Smooth + Ultra'),
    D('Infinix','Note 30',6.78,120,'mid','good',8,'Smooth + Ultra'),
    D('Infinix','GT 20 Pro',6.78,144,'high','excellent',12,'Smooth + Extreme'),
    D('Infinix','Hot 40 Pro',6.78,120,'low','basic',8,'Smooth + High'),
    D('Infinix','Zero 30',6.78,120,'mid','good',8,'Smooth + Ultra'),
    D('Samsung','Galaxy S24 Ultra',6.8,120,'flagship','excellent',12,'Smooth + Extreme / HDR + Ultra'),
    D('Samsung','Galaxy S23',6.1,120,'flagship','excellent',8,'Smooth + Extreme'),
    D('Samsung','Galaxy A55',6.6,120,'mid','good',8,'Smooth + Ultra'),
    D('Samsung','Galaxy A35',6.6,120,'mid','good',8,'Smooth + Ultra'),
    D('Samsung','Galaxy A15',6.5,90,'low','basic',6,'Smooth + High'),
    D('Samsung','Galaxy Tab S9',11,120,'flagship','excellent',12,'Smooth + Extreme'),
    D('Xiaomi','14',6.36,120,'flagship','excellent',12,'Smooth + Extreme'),
    D('Xiaomi','13T Pro',6.67,144,'high','excellent',12,'Smooth + Extreme'),
    D('Redmi','Note 13 Pro',6.67,120,'mid','good',8,'Smooth + Ultra'),
    D('Redmi','Note 12',6.67,120,'mid','good',6,'Smooth + Ultra'),
    D('Redmi','13C',6.74,90,'low','basic',6,'Smooth + High'),
    D('Poco','X6 Pro',6.67,120,'high','excellent',12,'Smooth + Extreme'),
    D('Poco','F6',6.67,120,'high','excellent',12,'Smooth + Extreme'),
    D('Poco','M6 Pro',6.67,120,'mid','good',8,'Smooth + Ultra'),
    D('Realme','GT 6',6.78,120,'flagship','excellent',12,'Smooth + Extreme'),
    D('Realme','12 Pro+',6.7,120,'mid','good',8,'Smooth + Ultra'),
    D('Realme','Narzo 70 Pro',6.67,120,'mid','good',8,'Smooth + Ultra'),
    D('Realme','C67',6.72,90,'low','basic',6,'Smooth + High'),
    D('Vivo','V30',6.78,120,'mid','good',12,'Smooth + Ultra'),
    D('Vivo','V29',6.78,120,'mid','good',8,'Smooth + Ultra'),
    D('Vivo','Y100',6.67,120,'low','basic',8,'Smooth + High/Ultra'),
    D('iQOO','Neo 9 Pro',6.78,144,'high','excellent',12,'Smooth + Extreme'),
    D('iQOO','Z9',6.67,120,'mid','good',8,'Smooth + Ultra'),
    D('Oppo','Reno 11',6.7,120,'mid','good',12,'Smooth + Ultra'),
    D('Oppo','A79',6.72,90,'low','basic',8,'Smooth + High'),
    D('Oppo','Find X7',6.78,120,'flagship','excellent',16,'Smooth + Extreme'),
    D('OnePlus','12',6.82,120,'flagship','excellent',16,'Smooth + Extreme'),
    D('OnePlus','12R',6.78,120,'high','excellent',8,'Smooth + Extreme'),
    D('OnePlus','Nord CE4',6.7,120,'mid','good',8,'Smooth + Ultra'),
    D('Apple','iPhone 15 Pro Max',6.7,120,'flagship','excellent',8,'Smooth + Extreme'),
    D('Apple','iPhone 15',6.1,60,'flagship','excellent',6,'Smooth + Extreme'),
    D('Apple','iPhone 14',6.1,60,'high','excellent',6,'Smooth + Extreme'),
    D('Apple','iPhone 13',6.1,60,'high','excellent',4,'Smooth + Extreme'),
    D('Apple','iPhone 12',6.1,60,'mid','excellent',4,'Smooth + Ultra/Extreme'),
    D('Apple','iPhone 11',6.1,60,'mid','good',4,'Smooth + Ultra'),
    D('Apple','iPhone XR',6.1,60,'low','good',3,'Smooth + Ultra'),
    D('Apple','iPad Pro 11 M4',11,120,'flagship','excellent',8,'Smooth + Extreme'),
    D('Apple','iPad Air 5',10.9,60,'high','excellent',8,'Smooth + Extreme'),
    D('Apple','iPad 10th Gen',10.9,60,'mid','good',4,'Smooth + Ultra'),
    D('Apple','iPad Mini 6',8.3,60,'high','excellent',4,'Smooth + Extreme'),
    D('Google','Pixel 8 Pro',6.7,120,'flagship','excellent',12,'Smooth + Extreme'),
    D('Google','Pixel 8',6.2,120,'high','excellent',8,'Smooth + Extreme'),
    D('Google','Pixel 7a',6.1,90,'mid','good',8,'Smooth + Ultra'),
    D('Asus','ROG Phone 8 Pro',6.78,165,'flagship','excellent',16,'Smooth + Extreme'),
    D('Asus','ROG Phone 7',6.78,165,'flagship','excellent',16,'Smooth + Extreme'),
    D('Nubia','RedMagic 9 Pro',6.8,120,'flagship','excellent',16,'Smooth + Extreme'),
    D('Nubia','RedMagic 8S Pro',6.8,120,'flagship','excellent',12,'Smooth + Extreme'),
    D('Motorola','Edge 50 Pro',6.7,144,'high','excellent',12,'Smooth + Extreme'),
    D('Motorola','Moto G84',6.55,120,'mid','good',12,'Smooth + Ultra'),
    D('Honor','200 Pro',6.78,120,'high','excellent',12,'Smooth + Extreme'),
    D('Honor','X9b',6.78,120,'mid','good',12,'Smooth + Ultra'),
    D('Nothing','Phone 2a',6.7,120,'mid','good',8,'Smooth + Ultra'),
    D('Sony','Xperia 1 V',6.5,120,'flagship','excellent',12,'Smooth + Extreme')
  ];
  const FPS_OVERRIDES = { 'tecno-camon-18p': 60, 'apple-iphone-15': 60, 'apple-iphone-14': 60,
    'apple-iphone-13': 60, 'apple-iphone-12': 60, 'apple-iphone-11': 60, 'apple-iphone-xr': 40,
    'apple-ipad-air-5': 60, 'apple-ipad-10th-gen': 60, 'apple-ipad-mini-6': 60,
    'samsung-galaxy-a15': 40, 'redmi-13c': 40, 'realme-c67': 40, 'oppo-a79': 40 };
  DEVICES.forEach(d => { if (FPS_OVERRIDES[d.id]) d.fps = FPS_OVERRIDES[d.id]; });
  const SCOPES = ['TPP/FPP No Scope','Red Dot / Holo','2x Scope','3x Scope','4x Scope','6x Scope','8x Scope','Vehicle','Free Look'];
  const PRESETS = {
    'Pro Rusher': { style:'rusher', claw:4, gyroMode:'always', experience:'advanced', recoil:'flick', scopePref:'close', feel:28 },
    'Zero Recoil': { style:'balanced', claw:4, gyroMode:'always', experience:'intermediate', recoil:'stable', scopePref:'balanced', feel:-18 },
    'Sniper Stable': { style:'sniper', claw:3, gyroMode:'scope', experience:'advanced', recoil:'stable', scopePref:'long', feel:-30 },
    'Beginner Safe': { style:'balanced', claw:2, gyroMode:'scope', experience:'beginner', recoil:'stable', scopePref:'balanced', feel:-22 },
    'iPad / Tablet': { style:'balanced', claw:5, gyroMode:'always', experience:'advanced', recoil:'balanced', scopePref:'balanced', feel:5 },
    'Low-End Smooth': { style:'balanced', claw:3, gyroMode:'scope', experience:'intermediate', recoil:'stable', scopePref:'close', feel:-10 },
    'Bush Camper': { style:'camper', claw:3, gyroMode:'scope', experience:'intermediate', recoil:'stable', scopePref:'long', feel:-25 }
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round5 = v => clamp(Math.round(v / 5) * 5, 1, 400);
  function searchDevices(q, brand) {
    q = String(q || '').toLowerCase().trim(); brand = String(brand || 'All');
    return DEVICES.filter(d => (brand === 'All' || d.brand === brand) &&
      (!q || d.name.toLowerCase().includes(q) || d.brand.toLowerCase().includes(q)));
  }
  function calculate(device, profile) {
    device = device || DEVICES[0];
    const p = Object.assign({ style:'balanced', claw:3, gyroMode:'always', experience:'intermediate',
      recoil:'balanced', scopePref:'balanced', feel:0, calibration:1, fps:null }, profile || {});
    const reasons = [];
    let cam = 1, ads = 1, gyro = 1;
    const screenAdj = clamp((6.7 - Number(device.screen || 6.7)) * 0.055, -0.22, 0.08);
    cam += screenAdj; ads += screenAdj * 0.7; gyro += screenAdj * 0.4;
    reasons.push(device.screen >= 8 ? 'Large tablet screen: lower swipe sensitivity for control' :
      device.screen < 6.3 ? 'Compact screen: slightly faster camera turns' : 'Standard phone screen baseline');
    const refreshAdj = device.refresh >= 144 ? 0.07 : device.refresh >= 120 ? 0.045 : device.refresh >= 90 ? 0.02 : 0;
    cam += refreshAdj; gyro += refreshAdj;
    reasons.push(device.refresh + 'Hz display: ' + (refreshAdj ? 'smoother tracking allows a small speed boost' : '60Hz-safe stable values'));
    const pubgFps = Number(p.fps || device.fps || 60);
    const fpsAdj = pubgFps >= 120 ? [0.1, 0.04, 0.09] : pubgFps >= 90 ? [0.06, 0.02, 0.06] :
      pubgFps >= 60 ? [0, 0, 0] : pubgFps >= 40 ? [-0.09, -0.04, -0.07] :
      pubgFps >= 30 ? [-0.14, -0.06, -0.1] : [-0.18, -0.08, -0.13];
    cam += fpsAdj[0]; ads += fpsAdj[1]; gyro += fpsAdj[2];
    reasons.push('PUBG Mobile ' + pubgFps + ' FPS: ' + (pubgFps >= 90 ? 'high-FPS flick/gyro boost' :
      pubgFps >= 60 ? 'stable 60 FPS baseline' : 'low-FPS smoothness protection, calmer camera'));
    const tierAdj = { low:-0.05, mid:0, high:0.03, flagship:0.05 }[device.tier] || 0;
    cam += tierAdj; ads += tierAdj * 0.6; gyro += tierAdj;
    reasons.push(device.tier + ' performance tier adjustment applied');
    const styleAdj = { rusher:[0.13,0.05,0.08], balanced:[0,0,0], sniper:[-0.1,-0.09,-0.05],
      igl:[-0.03,-0.02,0], camper:[-0.12,-0.04,-0.02] }[p.style] || [0,0,0];
    cam += styleAdj[0]; ads += styleAdj[1]; gyro += styleAdj[2];
    // Camper: calm camera/gyro, stable ADS, but extra ADS Gyro for holding angles and spray control.
    const adsGyroBoost = p.style === 'camper' ? 0.14 : 0;
    reasons.push(p.style === 'camper'
      ? 'Camper mode: sensitivity tuned for holding angles... and holding your breath in a bush'
      : p.style + ' play style profile');
    const clawAdj = { 2:-0.05, 3:0, 4:0.05, 5:0.08 }[p.claw] || 0;
    cam += clawAdj; ads += clawAdj * 0.6;
    reasons.push(p.claw + '-finger claw control factor');
    const expAdj = { beginner:-0.12, intermediate:0, advanced:0.06, pro:0.1 }[p.experience] || 0;
    cam += expAdj; ads += expAdj * 0.7; gyro += expAdj * 0.6;
    reasons.push(p.experience + ' experience safety margin');
    if (p.recoil === 'stable') { ads -= 0.09; gyro -= 0.07; reasons.push('Zero-recoil preference lowers ADS/gyro'); }
    if (p.recoil === 'flick') { ads += 0.07; gyro += 0.06; reasons.push('Flick preference raises ADS/gyro response'); }
    if (p.scopePref === 'close') { cam += 0.05; reasons.push('Close-range scope preference boosts camera'); }
    if (p.scopePref === 'long') { ads -= 0.05; gyro -= 0.03; reasons.push('Long-range preference calms scoped aim'); }
    const feelAdj = clamp(Number(p.feel || 0), -50, 50) / 260;
    cam += feelAdj; ads += feelAdj * 0.7; gyro += feelAdj * 0.8;
    reasons.push('Feel slider ' + (p.feel > 0 ? '+' : '') + p.feel + ' (' + (p.feel > 12 ? 'fast/flicky' : p.feel < -12 ? 'slow/stable' : 'balanced') + ')');
    const cal = clamp(Number(p.calibration || 1), 0.85, 1.18);
    if (cal !== 1) reasons.push('Calibration test multiplier x' + cal.toFixed(2));
    const gyroQualityAdj = { none:0, basic:-0.16, good:0, excellent:0.05 }[device.gyro] || 0;
    gyro += gyroQualityAdj;
    reasons.push('Gyro quality: ' + device.gyro);
    const gyroEnabled = p.gyroMode !== 'off' && device.gyro !== 'none';
    const fall = {
      camera:[1,0.94,0.84,0.74,0.64,0.52,0.44,0.88,1.08],
      ads:[1,0.92,0.8,0.7,0.6,0.48,0.4,0.72,0.9],
      gyro:[1,0.99,0.94,0.88,0.8,0.68,0.57,0.62,0.92],
      adsGyro:[1,0.98,0.92,0.85,0.77,0.65,0.54,0.6,0.9]
    };
    function table(base, mult, falls, enabled) {
      return SCOPES.map((scope, i) => ({ scope, value: enabled === false ? 0 : round5(base * mult * cal * falls[i]) }));
    }
    let gyroTable = table(288, gyro, fall.gyro, gyroEnabled);
    let adsGyroTable = table(262, gyro + adsGyroBoost, fall.adsGyro, gyroEnabled);
    if (gyroEnabled && p.gyroMode === 'scope') {
      gyroTable[0].value = round5(gyroTable[0].value * 0.45);
      gyroTable[7].value = round5(gyroTable[7].value * 0.6);
      reasons.push('Scope-On gyro: hip-fire gyro reduced');
    }
    if (!gyroEnabled) reasons.push('Gyro disabled: use ADS/camera tables only');
    const confidence = clamp(Math.round(72 + (device.id ? 10 : 2) + (device.gyro === 'excellent' ? 8 : device.gyro === 'good' ? 5 : 0) +
      (device.tier === 'flagship' || device.tier === 'high' ? 5 : 0) + (cal !== 1 ? 4 : 0)), 55, 96);
    return {
      device, profile: p, confidence, reasons, gyroEnabled, pubgFps,
      graphics: device.graphics || 'Smooth + highest stable FPS',
      tables: {
        camera: table(122, cam, fall.camera),
        ads: table(64, ads, fall.ads),
        gyro: gyroTable,
        adsGyro: adsGyroTable
      },
      tips: (p.style === 'camper' ? [
        'Camper check: hold one angle for 10 seconds. If your crosshair drifts, lower ADS slightly — the bush is doing the rushing for you.'
      ] : []).concat([
        'Test 3x/4x spray on a wall for 2 minutes; if crosshair rises, raise ADS Gyro by 10-15.',
        'If flicks overshoot heads, lower Camera No Scope by 5-10 before touching ADS.',
        'Change one scope at a time and play 3 TDM matches before judging.',
        'Keep the same graphics/FPS while tuning; frame drops feel like sensitivity changes.'
      ])
    };
  }
  function calibrationMultiplier(avgMs, accuracy) {
    const speed = clamp((650 - Number(avgMs || 650)) / 650, -0.5, 0.7);
    const acc = clamp(Number(accuracy || 0.7), 0, 1);
    return clamp(1 + speed * 0.1 + (acc - 0.75) * 0.12, 0.88, 1.14);
  }
  function exportText(result) {
    const styleName = result.profile && result.profile.style
      ? result.profile.style.charAt(0).toUpperCase() + result.profile.style.slice(1) : 'Balanced';
    const lines = ['SensiForge — ' + result.device.name,
      'Style: ' + styleName + (result.profile && result.profile.style === 'camper'
        ? ' (bushes are your home, patience is your weapon)' : ''),
      'Graphics: ' + result.graphics,
      'Confidence: ' + result.confidence + '%', 'Unofficial starting point — tune in training ground.', ''];
    const names = { camera:'CAMERA SENSITIVITY', ads:'ADS SENSITIVITY', gyro:'GYROSCOPE', adsGyro:'ADS GYROSCOPE' };
    Object.keys(names).forEach(k => {
      lines.push(names[k]);
      result.tables[k].forEach(r => lines.push('- ' + r.scope + ': ' + r.value + '%'));
      lines.push('');
    });
    return lines.join('\n');
  }
  function estimateFps(device) {
    if (!device) return { fps: 60, confidence: 35, mode: 'offline-estimate' };
    return { fps: device.fps || 60, confidence: device.id ? 78 : 45,
      mode: device.id ? 'local-database' : 'offline-estimate' };
  }
  return { DEVICES, SCOPES, PRESETS, searchDevices, calculate, calibrationMultiplier, exportText, estimateFps, clamp };
});
