/* =========================================================
   DELTA FORCE : ZERO DAM  —  界面 / HUD / 改装台
   ========================================================= */
window.DF = window.DF || {};

DF.UI = (function () {
  const el = (id) => document.getElementById(id);
  const DEGd = 180 / Math.PI;

  const state = {
    screen: 'menu',
    mode: 'extract',
    operatorId: 'honglang',
    loadout: null,
    settings: { sens: 1.0, fov: 78, vol: 0.7 }
  };

  let game = null;
  let gs = null;
  let compassBuilt = false;
  let lastBearing = 0;
  let bearingCont = 0;
  let mmTimer = 0;
  let mmBase = null;
  let mmBounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  let toastTimer = null;

  /* ==================== 配装数据 ==================== */
  function defaultLoadout() {
    const att = {};
    DF.WEAPON_ORDER.concat(['g17']).forEach(id => {
      const def = DF.WEAPONS[id] || DF.PISTOL;
      att[id] = DF.defaultAttachments(def);
    });
    att.m4a1.optic = 'reddot';
    att.m4a1.grip = 'vertical';
    att.m4a1.muzzle = 'comp';
    return {
      operatorId: 'honglang',
      primaryId: 'm4a1',
      att: att,
      ammoTier: 3,
      armorLevel: 4,
      helmetLevel: 4,
      meds: 2,
      plates: 2,
      grenades: 2
    };
  }
  function loadSaved() {
    try {
      const raw = localStorage.getItem('df_zero_dam_loadout');
      if (raw) {
        const o = JSON.parse(raw);
        const base = defaultLoadout();
        return Object.assign(base, o, { att: Object.assign(base.att, o.att || {}) });
      }
    } catch (e) { }
    return defaultLoadout();
  }
  function saveLoadout() {
    try { localStorage.setItem('df_zero_dam_loadout', JSON.stringify(state.loadout)); } catch (e) { }
  }

  /* ==================== 初始化 ==================== */
  function init(g) {
    game = g;
    state.loadout = loadSaved();
    state.operatorId = state.loadout.operatorId;
    buildOperatorCards();
    bindMenu();
    bindSettings();
    renderBrief();
    initGunsmith();
    // 默认选中模式
    document.querySelectorAll('.mode-card').forEach(c => {
      c.classList.toggle('active', c.dataset.mode === state.mode);
    });
  }

  function buildOperatorCards() {
    const host = el('operator-list');
    host.innerHTML = '';
    DF.OPERATORS.forEach(op => {
      const d = document.createElement('div');
      d.className = 'op-card' + (op.id === state.operatorId ? ' active' : '');
      d.dataset.op = op.id;
      d.style.setProperty('--c', op.color);
      d.innerHTML = '<div class="op-avatar"></div><b>' + op.name + '</b><span>' + op.role + ' · ' + op.codename + '</span><p>' + op.desc + '</p>';
      d.addEventListener('click', () => {
        state.operatorId = op.id;
        state.loadout.operatorId = op.id;
        document.querySelectorAll('.op-card').forEach(c => c.classList.toggle('active', c.dataset.op === op.id));
        el('menu-operator').textContent = op.name;
        saveLoadout();
        game.audio.uiClick();
      });
      host.appendChild(d);
    });
    const op = DF.OPERATORS.filter(o => o.id === state.operatorId)[0] || DF.OPERATORS[0];
    el('menu-operator').textContent = op.name;
  }

  function bindMenu() {
    document.querySelectorAll('.mode-card').forEach(card => {
      card.addEventListener('click', () => {
        state.mode = card.dataset.mode;
        state.loadout.mode = state.mode;
        document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('active', c === card));
        game.audio.uiClick();
      });
    });
    el('btn-loadout').addEventListener('click', () => openLoadout(true));
    el('btn-loadout-top').addEventListener('click', () => openLoadout(true));
    el('btn-loadout-back').addEventListener('click', () => openLoadout(false));
    el('btn-loadout-ok').addEventListener('click', () => { saveLoadout(); openLoadout(false); });
    el('btn-start').addEventListener('click', () => {
      saveLoadout();
      hideScreen('menu');
      game.startMatch(state.mode, state.loadout);
    });
    el('btn-settings').addEventListener('click', () => {
      if (state.screen === 'menu') {
        el('pause').classList.remove('hidden');
        state.screen = 'pause';
      }
    });
    el('btn-resume').addEventListener('click', () => {
      if (game.state === 'playing') {
        el('pause').classList.add('hidden');
        state.screen = 'hud';
        game.requestLock();
      } else {
        el('pause').classList.add('hidden');
        state.screen = 'menu';
      }
    });
    el('btn-abandon').addEventListener('click', () => {
      el('pause').classList.add('hidden');
      game.abandonMatch();
    });
    el('btn-again').addEventListener('click', () => {
      hideScreen('result');
      game.startMatch(state.mode, state.loadout);
    });
    el('btn-back-menu').addEventListener('click', () => {
      hideScreen('result');
      showMenu();
    });
  }

  function bindSettings() {
    try {
      const s = JSON.parse(localStorage.getItem('df_zero_dam_settings') || 'null');
      if (s) Object.assign(state.settings, s);
    } catch (e) { }
    const sens = el('sens'), fov = el('fov'), vol = el('vol');
    sens.value = state.settings.sens;
    fov.value = state.settings.fov;
    vol.value = state.settings.vol;
    const apply = () => {
      state.settings.sens = parseFloat(sens.value);
      state.settings.fov = parseFloat(fov.value);
      state.settings.vol = parseFloat(vol.value);
      if (game) {
        game.baseFov = state.settings.fov;
        game.settings.sens = state.settings.sens;
        if (game.audio && game.audio.setVolume) game.audio.setVolume(state.settings.vol);
      }
      try { localStorage.setItem('df_zero_dam_settings', JSON.stringify(state.settings)); } catch (e) { }
    };
    sens.addEventListener('input', apply);
    fov.addEventListener('input', apply);
    vol.addEventListener('input', apply);
    apply();
    // 画质预设
    const qHost = el('chips-quality');
    if (qHost) {
      const cur = (function () { try { return localStorage.getItem('df_quality') || 'high'; } catch (e) { return 'high'; } })();
      qHost.querySelectorAll('button').forEach(b => {
        b.classList.toggle('on', b.dataset.q === cur);
        b.addEventListener('click', () => {
          qHost.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
          if (game && game.setQuality) game.setQuality(b.dataset.q);
        });
      });
    }
  }

  /* ==================== 大厅简报 ==================== */
  function renderBrief() {
    const def = DF.WEAPONS[state.loadout.primaryId] || DF.WEAPONS.m4a1;
    const att = state.loadout.att[def.id] || DF.defaultAttachments(def);
    el('brief-gun').textContent = def.name;
    el('brief-sub').textContent = def.cat + ' · ' + DF.CALIBERS[def.caliber].name;
    const bars = DF.statBars(def, att).bars;
    const host = el('brief-bars');
    host.innerHTML = '';
    ['伤害', '控制', '精准'].forEach(k => {
      const b = bars.filter(x => x.key === k)[0];
      const d = document.createElement('div');
      d.className = 'bb';
      d.innerHTML = '<span>' + k + '</span><i style="--w:' + Math.round(b.v) + '%"></i>';
      host.appendChild(d);
    });
    el('brief-ammo').textContent = DF.AMMO_TIERS[state.loadout.ammoTier - 1].name;
    el('brief-armor').textContent = DF.ARMOR_LEVELS[state.loadout.armorLevel].name;
    el('brief-helmet').textContent = DF.ARMOR_LEVELS[state.loadout.helmetLevel].name.replace('甲', '盔');
    el('brief-supply').textContent = '急救包 ×' + state.loadout.meds + ' · 护甲片 ×' + state.loadout.plates;
    const ops = el('menu-operator');
    ops.textContent = (DF.OPERATORS.filter(o => o.id === state.operatorId)[0] || {}).name || '红狼';
  }

  /* ==================== 屏幕切换 ==================== */
  function hideScreen(id) { el(id).classList.add('hidden'); }
  function showMenu() {
    state.screen = 'menu';
    el('menu').classList.remove('hidden');
    el('hud').classList.add('hidden');
    el('result').classList.add('hidden');
    el('pause').classList.add('hidden');
    document.exitPointerLock && document.exitPointerLock();
    game.toMenuCamera();
    renderBrief();
  }
  function openLoadout(open) {
    if (open) {
      state.screen = 'loadout';
      el('menu').classList.add('hidden');
      el('loadout').classList.remove('hidden');
      renderWeaponList();
      renderAttachments();
      renderPrep();
      rebuildPreview();
      gs.active = true;
      gs.lastT = performance.now();
      game.audio.uiClick();
    } else {
      state.screen = 'menu';
      el('loadout').classList.add('hidden');
      el('menu').classList.remove('hidden');
      gs.active = false;
      renderBrief();
      game.audio.uiClick();
    }
  }

  /* ==================== 改装台 3D ==================== */
  function initGunsmith() {
    const canvas = el('preview-canvas');
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1.6, 0.01, 40);
    scene.add(new THREE.HemisphereLight(0xcfe0ea, 0x2a2a24, 1.0));
    const key = new THREE.DirectionalLight(0xfff3dd, 2.2);
    key.position.set(2.5, 4, 3.5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fc0e0, 1.6);
    rim.position.set(-3, 1.5, -2.5);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.6);
    fill.position.set(-1, -2, 2);
    scene.add(fill);
    // 环境贴图
    try {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const x = c.getContext('2d');
      const g2 = x.createLinearGradient(0, 0, 0, 64);
      g2.addColorStop(0, '#cfdce4');
      g2.addColorStop(0.45, '#8c99a2');
      g2.addColorStop(0.55, '#4c545a');
      g2.addColorStop(1, '#1a1d1f');
      x.fillStyle = g2; x.fillRect(0, 0, 128, 64);
      x.fillStyle = 'rgba(255,255,255,0.9)';
      x.beginPath(); x.arc(34, 14, 9, 0, Math.PI * 2); x.fill();
      const tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      scene.environment = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
    } catch (e) { }

    const pivot = new THREE.Group();
    scene.add(pivot);

    gs = {
      renderer: renderer, scene: scene, camera: camera, pivot: pivot,
      model: null, active: false, rotY: -0.55, targetRot: -0.55, dist: 2.2,
      dragging: false, lastX: 0, lastY: 0, auto: true, loopId: 0, lastT: 0, tilt: 0.16,
      w: 0, h: 0
    };

    gs.loop = function () {
      gs.loopId = requestAnimationFrame(gs.loop);
      if (!gs.active) return;
      const t = performance.now();
      const dt = Math.min(0.05, (t - (gs.lastT || t)) / 1000);
      gs.lastT = t;
      const canvasEl = renderer.domElement;
      const w = canvasEl.clientWidth, h = canvasEl.clientHeight;
      if (w > 4 && h > 4 && (w !== gs.w || h !== gs.h)) {
        gs.w = w; gs.h = h;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      if (gs.auto && !gs.dragging) gs.targetRot += dt * 0.22;
      gs.rotY += (gs.targetRot - gs.rotY) * Math.min(1, dt * 9);
      const d = gs.dist;
      camera.position.set(d * 0.42, d * (0.12 + gs.tilt * 0.75), d * 0.92);
      camera.lookAt(0, 0, 0);
      gs.pivot.rotation.set(0, gs.rotY, 0);
      renderer.render(scene, camera);
    };
    gs.loop();

    canvas.addEventListener('mousedown', (e) => {
      gs.dragging = true; gs.auto = false; gs.lastX = e.clientX; gs.lastY = e.clientY;
    });
    window.addEventListener('mouseup', () => { gs.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!gs.dragging) return;
      gs.targetRot += (e.clientX - gs.lastX) * 0.01;
      gs.tilt = Math.max(-0.5, Math.min(0.7, gs.tilt + (e.clientY - gs.lastY) * 0.004));
      gs.lastX = e.clientX; gs.lastY = e.clientY;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      gs.dist = Math.max(1.0, Math.min(4.2, gs.dist + e.deltaY * 0.0015));
    }, { passive: false });
    canvas.addEventListener('mouseleave', () => { gs.dragging = false; });
  }

  function rebuildPreview() {
    if (!gs) return;
    if (gs.model) { gs.pivot.remove(gs.model); gs.model = null; }
    const def = DF.WEAPONS[state.loadout.primaryId] || DF.WEAPONS.m4a1;
    const att = state.loadout.att[def.id] || DF.defaultAttachments(def);
    const model = DF.Models.buildGun(def, att, { detail: 'high', arms: false });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    model.position.sub(center);
    model.position.y += 0.02;
    gs.model = model;
    gs.pivot.add(model);
    gs.maxDim = Math.max(size.x, size.y, size.z);
    gs.dist = gs.maxDim * 1.85;
    gs.pivot.rotation.set(0, -0.55, 0);
    gs.targetRot = -0.55;
    gs.tilt = 0.16;
    el('pv-name').textContent = def.name;
    el('pv-desc').textContent = def.desc;
    el('pv-tags').innerHTML = '<span>' + def.cat + '</span><span>' + DF.CALIBERS[def.caliber].name + '</span><span>' + (def.auto ? '全自动' : (def.bolt ? '栓动' : '半自动')) + '</span>';
    renderStats();
  }

  function renderStats() {
    const def = DF.WEAPONS[state.loadout.primaryId];
    const att = state.loadout.att[def.id] || DF.defaultAttachments(def);
    state.loadout.att[def.id] = att;
    const res = DF.statBars(def, att);
    const host = el('stat-bars');
    host.innerHTML = '';
    res.bars.forEach(b => {
      const d = document.createElement('div');
      d.className = 'sb';
      d.innerHTML = '<span>' + b.key + '</span><div><i style="width:' + b.v.toFixed(1) + '%"></i></div><b>' + Math.round(b.v) + '</b>';
      host.appendChild(d);
    });
    // 弹药 / 护甲提示
    const magEl = host.parentElement.querySelector('.pv-tags');
    if (magEl) {
      const s = res.stats;
      const last = magEl.querySelectorAll('span');
      if (last.length > 2) last[2].textContent = (def.auto ? '全自动' : (def.bolt ? '栓动' : '半自动')) + ' · ' + s.mag + '发';
    }
  }

  function renderWeaponList() {
    const host = el('weapon-list');
    host.innerHTML = '';
    DF.WEAPON_ORDER.forEach(id => {
      const def = DF.WEAPONS[id];
      const d = document.createElement('div');
      d.className = 'wp-item' + (id === state.loadout.primaryId ? ' active' : '');
      d.innerHTML = '<div class="wi-ico"></div><div class="wi-body"><b>' + def.name + '</b><span>' + def.cat + ' · ' + DF.CALIBERS[def.caliber].short + '</span></div><em>' + def.mag + '</em>';
      d.addEventListener('click', () => {
        state.loadout.primaryId = id;
        renderWeaponList();
        renderAttachments();
        rebuildPreview();
        game.audio.uiClick();
      });
      host.appendChild(d);
    });
  }

  function renderAttachments() {
    const def = DF.WEAPONS[state.loadout.primaryId];
    if (!state.loadout.att[def.id]) state.loadout.att[def.id] = DF.defaultAttachments(def);
    const att = state.loadout.att[def.id];
    const host = el('attach-panel');
    host.innerHTML = '';
    def.slots.forEach(slot => {
      const opts = DF.ATTACHMENTS[slot];
      if (!opts) return;
      const cur = DF.getAttachment(slot, att[slot]);
      const block = document.createElement('div');
      block.className = 'att-slot';
      const head = document.createElement('div');
      head.className = 'att-head';
      head.innerHTML = '<span>' + DF.SLOT_NAMES[slot] + '</span><b>' + cur.name + '</b>';
      block.appendChild(head);
      const wrap = document.createElement('div');
      wrap.className = 'att-opts';
      opts.forEach(o => {
        const b = document.createElement('button');
        b.className = 'att-opt' + (o.id === att[slot] ? ' active' : '');
        b.textContent = o.name;
        b.addEventListener('click', () => {
          att[slot] = o.id;
          renderAttachments();
          renderStats();
          rebuildPreviewAtts();
          game.audio.uiClick();
        });
        wrap.appendChild(b);
      });
      block.appendChild(wrap);
      const desc = document.createElement('div');
      desc.className = 'att-desc';
      desc.textContent = cur.desc || '';
      block.appendChild(desc);
      host.appendChild(block);
    });
  }

  function rebuildPreviewAtts() {
    if (!gs) return;
    if (gs.model) { gs.pivot.remove(gs.model); gs.model = null; }
    const def = DF.WEAPONS[state.loadout.primaryId];
    const att = state.loadout.att[def.id];
    const model = DF.Models.buildGun(def, att, { detail: 'high', arms: false });
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.sub(center);
    model.position.y += 0.02;
    gs.model = model;
    gs.pivot.add(model);
    const size = box.getSize(new THREE.Vector3());
    gs.maxDim = Math.max(size.x, size.y, size.z);
  }

  function renderPrep() {
    const L = state.loadout;
    const mk = (host, items, cur, cb) => {
      host.innerHTML = '';
      items.forEach(it => {
        const b = document.createElement('button');
        b.textContent = it.label;
        b.className = it.value === cur ? 'active' : '';
        b.addEventListener('click', () => { cb(it.value); game.audio.uiClick(); });
        host.appendChild(b);
      });
    };
    mk(el('chips-ammo'), DF.AMMO_TIERS.map(t => ({ label: t.name, value: t.tier })), L.ammoTier, (v) => {
      L.ammoTier = v; renderPrep();
    });
    mk(el('chips-armor'), [3, 4, 5, 6].map(v => ({ label: DF.ARMOR_LEVELS[v].name, value: v })), L.armorLevel, (v) => {
      L.armorLevel = v; renderPrep();
    });
    mk(el('chips-helmet'), [3, 4, 5, 6].map(v => ({ label: DF.ARMOR_LEVELS[v].name.replace('甲', '盔'), value: v })), L.helmetLevel, (v) => {
      L.helmetLevel = v; renderPrep();
    });
    mk(el('chips-supply'), [
      { label: '轻装 1/1', value: 1 }, { label: '标准 2/2', value: 2 }, { label: '强袭 3/3', value: 3 }
    ], L.meds, (v) => {
      L.meds = v; L.plates = v; L.grenades = v; renderPrep();
    });
  }

  /* ==================== 游戏中 HUD ==================== */
  function buildCompass() {
    if (compassBuilt) return;
    const strip = el('compass-strip');
    strip.innerHTML = '';
    const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    for (let deg = -720; deg <= 1440; deg += 15) {
      const tick = document.createElement('div');
      const norm = ((deg % 360) + 360) % 360;
      const cardinal = names[norm];
      tick.className = 'cmp-tick' + (cardinal ? ' major card' : (norm % 45 === 0 ? ' major' : ''));
      tick.innerHTML = cardinal ? '<span>' + cardinal + '</span>' : (norm % 45 === 0 ? '<span>' + norm + '</span>' : '<span></span>');
      if (cardinal) tick.style.color = '#d9a441';
      strip.appendChild(tick);
    }
    strip.style.width = ((1440 + 720) / 15 * 40) + 'px';
    compassBuilt = true;
    // 狙击镜密位点
    const dots = el('scope-mildots');
    dots.innerHTML = '';
    for (let i = 1; i <= 6; i++) {
      const d = document.createElement('i');
      d.style.top = (50 + i * 4) + '%';
      d.style.width = (i % 2 ? 5 : 9) + 'px';
      dots.appendChild(d);
    }
  }

  function setCrosshair(spread, ads, visible) {
    const ch = el('crosshair');
    ch.classList.toggle('ads', ads);
    if (!visible) { ch.classList.add('hide'); return; }
    ch.classList.remove('hide');
    const gap = Math.round(5 + spread * 520);
    ch.style.setProperty('--gap', gap + 'px');
  }

  function updateHUD(p, g) {
    if (!p) return;
    buildCompass();
    // 血 / 甲 / 耐力
    el('hp-num').textContent = Math.ceil(p.health);
    el('hp-bar').style.width = Math.max(0, p.health) + '%';
    el('armor-bar').style.width = (p.armor.dur / p.armor.max * 100) + '%';
    el('armor-num').textContent = Math.ceil(p.armor.dur);
    el('armor-lv').textContent = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][p.armor.level] || 'IV';
    el('stamina-bar').style.width = p.stamina + '%';
    el('sup-med').textContent = p.meds;
    el('sup-plate').textContent = p.plates;
    el('sup-nade').textContent = p.grenades;
    if (DF.Inv) {
      const wN = el('sup-weight');
      if (wN) wN.textContent = DF.Inv.bagWeight(DF.Inv.state.raid).toFixed(0);
    }
    if (p.bleed > 0) {
      el('hp-bleed').style.width = '100%';
      el('hp-bleed').style.opacity = 0.35 + Math.sin(g.time * 8) * 0.2;
    } else {
      el('hp-bleed').style.width = '0%';
    }
    // 武器
    const w = p.weapon;
    if (w) {
      el('wp-name').textContent = w.def.name;
      el('wp-caliber').textContent = DF.CALIBERS[w.def.caliber].short;
      el('wp-fire').textContent = w.def.bolt ? '栓动' : (w.def.auto ? '全自动' : '半自动');
      el('wp-mag').textContent = w.ammo;
      el('wp-reserve').textContent = w.reserve;
      el('wp-ammo-type').textContent = DF.AMMO_TIERS[p.ammoTier - 1].name;
      const attNames = [];
      ['optic', 'muzzle', 'grip', 'magazine'].forEach(s => {
        if (!w.def.slots.includes(s)) return;
        const a = DF.getAttachment(s, w.att[s]);
        if (a && a.id !== 'none' && a.id !== 'std' && a.id !== 'iron') attNames.push(a.name);
      });
      el('wp-att').innerHTML = attNames.slice(0, 4).map(n => '<span>' + n + '</span>').join('');
      el('wp-reload').classList.toggle('hidden', !p.reloading);
      if (p.reloading) {
        const b = el('wp-reload').querySelector('i');
        el('wp-reload').querySelector('span').textContent = '换弹中 ' + Math.round(p.reloadTimer / p.reloadDur * 100) + '%';
      }
    }
    // 罗盘
    const bearing = ((-p.yaw * DEGd) % 360 + 360) % 360;
    let delta = bearing - lastBearing;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    bearingCont += delta;
    lastBearing = bearing;
    const b = ((bearingCont % 360) + 360) % 360;
    const w2 = el('compass').clientWidth || 520;
    const x = w2 / 2 - ((b + 360) / 15) * 40 - 20;
    el('compass-strip').style.transform = 'translateX(' + x.toFixed(1) + 'px)';
    el('compass-deg').textContent = ('00' + Math.round(bearing)).slice(-3);
    // 准星
    setCrosshair(p.getSpread(), p.adsT > 0.6, !p.drop);
    // 开镜遮罩
    const showScope = w && w.stats.scopeView && p.adsT > 0.9;
    el('scope').classList.toggle('hidden', !showScope);
    if (showScope) {
      // 倍率越低，镜筒视野越大
      const z = w.stats.zoom || 1;
      const rv = z >= 6 ? 31.5 : (z >= 3.5 ? 36 : 43);
      el('scope').style.setProperty('--scope-r', rv + 'vmin');
      el('crosshair').classList.add('hide');
    }
    // 坐标
    el('mm-coord').textContent = 'X ' + Math.round(p.pos.x) + ' / Z ' + Math.round(p.pos.z);
    // 目标信息
    updateObjective(p, g);
    // 小地图
    mmTimer -= g.dt || 0.016;
    if (mmTimer <= 0) { mmTimer = 0.09; drawMinimap(p, g); }
    // 高度
    if (p.drop) {
      el('altitude').classList.remove('hidden');
      el('alt-val').textContent = Math.round(p.pos.y);
    } else {
      el('altitude').classList.add('hidden');
    }
  }

  function updateObjective(p, g) {
    const objBody = el('obj-body');
    const prog = el('obj-progress');
    if (g.mode === 'br') {
      el('sb-mode').textContent = '生存竞技';
      el('sb-alive').textContent = '存活 ' + g.aliveCount();
      el('sb-timer').textContent = fmtTime(g.time);
      const z = g.zone;
      if (z.inZone) {
        el('sb-zone').textContent = '信号区';
        el('sb-zone').style.color = '#5fbf7a';
      } else {
        el('sb-zone').textContent = '区外 ' + Math.ceil(z.dps) + '/s';
        el('sb-zone').style.color = '#d9463a';
      }
      el('obj-title').textContent = '生存竞技';
      objBody.textContent = z.state === 'wait' ? '安全区将在 ' + Math.ceil(z.timer) + ' 秒后收缩' : '安全区正在收缩，立刻转移';
      prog.classList.add('hidden');
    } else {
      el('sb-mode').textContent = '烽火地带';
      el('sb-alive').textContent = '敌人 ' + g.enemiesAlive();
      el('sb-timer').textContent = fmtTime(g.time);
      el('obj-title').textContent = '撤离行动';
      const ex = g.activeExtraction();
      const holding = g.extractionProgress();
      if (holding !== null && holding > 0) {
        objBody.textContent = '撤离中… 保持在区域内';
        prog.classList.remove('hidden');
        prog.querySelector('i').style.width = (holding * 100).toFixed(0) + '%';
        el('sb-zone').textContent = '撤离 ' + Math.round(holding * 100) + '%';
        el('sb-zone').style.color = '#d9a441';
      } else if (ex) {
        objBody.textContent = '前往撤离点：' + ex.name;
        prog.classList.add('hidden');
        el('sb-zone').textContent = '撤离点开放';
        el('sb-zone').style.color = '#5fbf7a';
      } else {
        objBody.textContent = '搜索补给 · 撤离点 ' + Math.ceil(g.extractionOpenIn()) + ' 秒后开放';
        prog.classList.add('hidden');
        el('sb-zone').textContent = '准备阶段';
        el('sb-zone').style.color = '#8d979c';
      }
    }
  }

  function fmtTime(t) {
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2);
  }

  /* -------------------- 小地图 -------------------- */
  function buildMinimapBase(world) {
    const b = world.bounds || { minX: -178, maxX: 178, minZ: -99, maxZ: 178 };
    mmBounds = b;
    const W = Math.round(b.maxX - b.minX), H = Math.round(b.maxZ - b.minZ);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#131a1d';
    x.fillRect(0, 0, W, H);
    // 20m 网格
    x.strokeStyle = 'rgba(255,255,255,0.06)';
    x.lineWidth = 1;
    for (let i = 0; i <= W; i += 20) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke();
    }
    for (let i = 0; i <= H; i += 20) {
      x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke();
    }
    const toMapX = (v) => v - b.minX;
    const toMapZ = (v) => v - b.minZ;
    // 道路
    x.fillStyle = 'rgba(150,158,150,0.16)';
    x.fillRect(toMapX(-4.5), toMapZ(-99), 9, H);
    x.fillRect(0, toMapZ(0), W, 8);
    x.fillRect(toMapX(20.5), toMapZ(92), 7, 78);
    world.colliders.forEach(col => {
      const w = col.maxX - col.minX, d = col.maxZ - col.minZ;
      if (w < 1.2 || d < 1.2) return;
      const h = col.maxY - col.minY;
      if (h < 0.8) return;
      const mx = toMapX(col.minX), my = toMapZ(col.minZ);
      const mw = Math.max(1, w), mh = Math.max(1, d);
      if (h > 3) {
        x.fillStyle = 'rgba(158,174,180,0.5)';
        x.fillRect(mx, my, mw, mh);
        x.strokeStyle = 'rgba(190,206,212,0.4)';
        x.strokeRect(mx + 0.5, my + 0.5, mw - 1, mh - 1);
      } else {
        x.fillStyle = 'rgba(150,164,170,0.34)';
        x.fillRect(mx, my, mw, mh);
      }
    });
    mmBase = c;
  }

  function drawMinimap(p, g) {
    const canvas = el('minimap');
    const ctx = canvas.getContext('2d');
    if (!mmBase) buildMinimapBase(g.world);
    const scale = 1.6; // 屏幕像素 / 世界米（视野约 137m）
    const cx = 110, cy = 110;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 220, 220);
    ctx.fillStyle = '#0e1416';
    ctx.fillRect(0, 0, 220, 220);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-p.pos.x, -p.pos.z);
    ctx.globalAlpha = 0.92;
    const b = mmBounds;
    ctx.drawImage(mmBase, b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
    ctx.globalAlpha = 1;
    // 安全区
    if (g.mode === 'br' && g.zone) {
      const z = g.zone;
      ctx.beginPath();
      ctx.arc(z.center.x, z.center.z, z.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(217,164,65,0.9)';
      ctx.lineWidth = 1.4 / scale;
      ctx.stroke();
      if (z.nextCenter) {
        ctx.beginPath();
        ctx.arc(z.nextCenter.x, z.nextCenter.z, z.nextRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.setLineDash([3 / scale, 3 / scale]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    // 撤离点
    if (g.mode === 'extract') {
      g.extraction.forEach(e => {
        ctx.beginPath();
        ctx.arc(e.x, e.z, e.radius, 0, Math.PI * 2);
        ctx.fillStyle = e.active ? 'rgba(95,191,122,0.28)' : 'rgba(140,150,155,0.14)';
        ctx.fill();
        ctx.strokeStyle = e.active ? 'rgba(120,230,150,0.9)' : 'rgba(140,150,155,0.5)';
        ctx.lineWidth = 1.1 / scale;
        ctx.stroke();
      });
    }
    // 战利品
    if (g.loot) {
      g.loot.forEach(l => {
        if (l.opened) return;
        if (Math.hypot(l.x - p.pos.x, l.z - p.pos.z) > 40) return;
        ctx.fillStyle = l.quality >= 3 ? 'rgba(217,164,65,0.95)' : 'rgba(160,170,175,0.7)';
        ctx.fillRect(l.x - 0.7, l.z - 0.7, 1.4, 1.4);
      });
    }
    // 空投
    if (g.airdrops) {
      g.airdrops.forEach(a => {
        ctx.strokeStyle = 'rgba(217,70,58,0.95)';
        ctx.lineWidth = 1.4 / scale;
        ctx.beginPath();
        ctx.rect(a.x - 2.6, a.z - 2.6, 5.2, 5.2);
        ctx.stroke();
      });
    }
    // 敌人
    if (g.bots) {
      g.bots.forEach(b => {
        if (!b.alive || b.spottedTimer <= 0) return;
        ctx.beginPath();
        ctx.arc(b.pos.x, b.pos.z, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(217,70,58,0.95)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 0.7 / scale;
        ctx.stroke();
      });
    }
    ctx.restore();
    // 玩家箭头
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-p.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fillStyle = '#f0c469';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    // 视野扇形
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-p.yaw);
    const grd = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    grd.addColorStop(0, 'rgba(240,196,105,0.16)');
    grd.addColorStop(1, 'rgba(240,196,105,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // 外圈
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, 219, 219);
  }

  /* -------------------- 提示 / 反馈 -------------------- */
  function toast(text, ms) {
    const host = el('toast');
    const d = document.createElement('div');
    d.className = 'toast-item';
    d.textContent = text;
    host.appendChild(d);
    if (host.children.length > 4) host.removeChild(host.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 1600);
  }

  function banner(text, sub) {
    const host = el('banner');
    const d = document.createElement('div');
    d.className = 'banner-item';
    d.innerHTML = text + (sub ? '<small>' + sub + '</small>' : '');
    host.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 2700);
    if (host.children.length > 2) host.removeChild(host.firstChild);
  }

  function hitmarker(head, kill) {
    const h = el('hitmarker');
    h.classList.remove('show', 'head', 'kill');
    void h.offsetWidth;
    if (kill) h.classList.add('kill');
    else if (head) h.classList.add('head');
    h.classList.add('show');
  }

  function addKillFeed(killer, victim, weapon, head, mine) {
    const host = el('killfeed');
    const d = document.createElement('div');
    d.className = 'kf' + (head ? ' head' : '') + (mine ? ' me' : '');
    d.innerHTML = '<span class="kf-k">' + killer + '</span><span class="kf-w">' + (weapon || '') + '</span><span class="kf-v">' + victim + '</span>';
    host.appendChild(d);
    if (host.children.length > 6) host.removeChild(host.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 7000);
  }

  function markEnemy(bot) {
    bot.spottedTimer = Math.max(bot.spottedTimer || 0, 4);
  }

  function worldToScreen(pos) {
    const v = pos.clone().project(game.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  function damageNumber(pos, dmg, head) {
    const s = worldToScreen(pos);
    if (!s) return;
    const host = el('dmg-numbers');
    const d = document.createElement('div');
    d.className = 'dnum' + (head ? ' head' : '');
    d.textContent = Math.round(dmg);
    d.style.left = s.x + 'px';
    d.style.top = s.y + 'px';
    host.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 900);
    if (host.children.length > 20) host.removeChild(host.firstChild);
  }

  function hitDirection(fromPos, dmg) {
    if (!fromPos) return;
    const p = game.player;
    const dx = fromPos.x - p.pos.x;
    const dz = fromPos.z - p.pos.z;
    const ang = Math.atan2(dx, dz);
    const rel = (ang - (-p.yaw)) * 180 / Math.PI;
    const host = el('dmg-layer');
    const d = document.createElement('div');
    d.className = 'dmg-ind';
    d.style.transform = 'rotate(' + (-rel) + 'deg)';
    host.appendChild(d);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1250);
    const vg = el('vignette');
    vg.classList.remove('hurt');
    void vg.offsetWidth;
    vg.classList.add('hurt');
  }

  function showInteract(text) {
    const e = el('interact');
    if (!text) { e.classList.add('hidden'); return; }
    e.classList.remove('hidden');
    e.querySelector('span').textContent = text;
  }

  /* -------------------- 结算 -------------------- */
  function showResult(data) {
    state.screen = 'result';
    el('result').classList.remove('hidden');
    el('hud').classList.add('hidden');
    document.exitPointerLock && document.exitPointerLock();
    el('result-tag').textContent = data.tag || '行动结束';
    const t = el('result-title');
    t.textContent = data.title;
    t.className = data.win ? 'win' : 'lose';
    el('result-sub').textContent = data.sub || '';
    const grid = el('result-grid');
    grid.innerHTML = '';
    (data.stats || []).forEach(s => {
      const d = document.createElement('div');
      d.innerHTML = '<span>' + s.k + '</span><b>' + s.v + '</b>';
      grid.appendChild(d);
    });
    el('result-score').textContent = data.score || 0;
  }

  function showHUD() {
    el('hud').classList.remove('hidden');
    el('menu').classList.add('hidden');
    el('loadout').classList.add('hidden');
    el('result').classList.add('hidden');
    el('pause').classList.add('hidden');
    state.screen = 'hud';
  }

  function toggleScoreboard(show) {
    const sb = el('scoreboard');
    sb.classList.toggle('hidden', !show);
    if (!show || !game) return;
    const p = game.player;
    const acc = p.stats.shots ? Math.round(p.stats.hits / p.stats.shots * 100) : 0;
    el('sb-grid').innerHTML =
      '<div><span>击杀</span><b>' + p.stats.kills + '</b></div>' +
      '<div><span>伤害</span><b>' + Math.round(p.stats.damage) + '</b></div>' +
      '<div><span>爆头</span><b>' + p.stats.headshots + '</b></div>' +
      '<div><span>命中率</span><b>' + acc + '%</b></div>' +
      '<div><span>战利品</span><b>' + fmtMoney(p.stats.loot) + '</b></div>' +
      '<div><span>存活</span><b>' + fmtTime(game.time) + '</b></div>';
  }

  function fmtMoney(v) {
    if (v >= 10000) return (v / 10000).toFixed(1) + '万';
    return Math.round(v);
  }

  function pauseStats() {
    if (!game || !game.player) return;
    const p = game.player;
    el('pause-stats').innerHTML =
      '<div><span>击杀</span><b>' + p.stats.kills + '</b></div>' +
      '<div><span>伤害</span><b>' + Math.round(p.stats.damage) + '</b></div>' +
      '<div><span>存活</span><b>' + fmtTime(game.time) + '</b></div>' +
      '<div><span>战利品</span><b>' + fmtMoney(p.stats.loot) + '</b></div>';
  }

  return {
    init: init,
    state: state,
    showMenu: showMenu,
    showHUD: showHUD,
    showResult: showResult,
    updateHUD: updateHUD,
    toast: toast,
    banner: banner,
    hitmarker: hitmarker,
    addKillFeed: addKillFeed,
    markEnemy: markEnemy,
    damageNumber: damageNumber,
    hitDirection: hitDirection,
    showInteract: showInteract,
    toggleScoreboard: toggleScoreboard,
    pauseStats: pauseStats,
    hideScreen: hideScreen,
    openLoadout: openLoadout,
    fmtTime: fmtTime,
    fmtMoney: fmtMoney,
    setCrosshair: setCrosshair
  };
})();
