/* =========================================================
   DELTA FORCE : ZERO DAM  —  主程序
   ========================================================= */
(function () {
  const DEG = Math.PI / 180;
  const canvas = document.getElementById('game');
  const PARAMS = new URLSearchParams(location.search);
  const DEMO = !!PARAMS.get('demo') || !!PARAMS.get('sim');
  window.__DFERRORS = [];
  function diag(msg) {
    const d = document.getElementById('diag');
    if (d) d.textContent = msg;
  }
  window.addEventListener('error', (e) => {
    window.__DFERRORS.push((e.message || 'error') + ' @' + (e.filename || '') + ':' + (e.lineno || 0));
    diag('ERR: ' + window.__DFERRORS.join(' | '));
  });

  /* ------------------------- 音效 ------------------------- */
  const Audio = {
    ctx: null, master: null, noiseBuf: null, volume: 0.7, ready: false,
    init() {
      if (this.ready) return;
      try {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
        const len = Math.floor(this.ctx.sampleRate * 0.4);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        this.noiseBuf = buf;
        // 环境风声
        const amb = this.ctx.createBufferSource();
        amb.buffer = buf; amb.loop = true;
        const af = this.ctx.createBiquadFilter();
        af.type = 'lowpass'; af.frequency.value = 320;
        const ag = this.ctx.createGain(); ag.gain.value = 0.05;
        amb.connect(af); af.connect(ag); ag.connect(this.master);
        amb.start();
        this.ready = true;
      } catch (e) { }
    },
    setVolume(v) {
      this.volume = v;
      if (this.master) this.master.gain.value = v;
    },
    noise(dur, freq, gain, type, pan) {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.playbackRate.value = 1 + Math.random() * 0.15;
      const f = this.ctx.createBiquadFilter();
      f.type = type || 'lowpass';
      f.frequency.setValueAtTime(freq, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.28), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur + 0.02);
    },
    tone(freq, dur, gain, type) {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.55), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    shot(st, def) {
      if (!this.ready) return;
      const heavy = def.cat === '狙击步枪' || def.cat === '精确射手步枪' || def.cat === '轻机枪';
      const vol = (st.silenced ? 0.16 : (heavy ? 0.85 : 0.55)) * (st.silenced ? 1 : 1);
      this.noise(st.silenced ? 0.1 : (heavy ? 0.26 : 0.16), st.silenced ? 900 : (heavy ? 2600 : 3400), vol, 'lowpass');
      this.tone(st.silenced ? 90 : (heavy ? 70 : 120), st.silenced ? 0.08 : 0.13, vol * 0.6, 'triangle');
      if (!st.silenced) this.noise(0.05, 6000, 0.12, 'highpass');
    },
    shotAt(pos, def, suppressed) {
      if (!this.ready || !game.player) return;
      const d = Math.hypot(pos.x - game.player.pos.x, pos.z - game.player.pos.z);
      if (d > 90) return;
      const v = Math.max(0, 1 - d / 90) * (suppressed ? 0.18 : 0.5);
      if (v < 0.02) return;
      this.noise(suppressed ? 0.08 : 0.2, suppressed ? 800 : 2000, v * 0.7, 'lowpass');
    },
    reload() { this.noise(0.05, 1800, 0.18, 'bandpass'); const s = this; setTimeout(() => s.noise(0.06, 1200, 0.16, 'bandpass'), 160); },
    reloadDone() { this.noise(0.04, 2600, 0.2, 'bandpass'); this.tone(320, 0.05, 0.05, 'square'); },
    switchWeapon() { this.noise(0.05, 1400, 0.12, 'bandpass'); },
    dryFire() { this.tone(880, 0.03, 0.08, 'square'); },
    footstep(pos, crouch) {
      if (!this.ready || !game.player) return;
      const d = Math.hypot(pos.x - game.player.pos.x, pos.z - game.player.pos.z);
      if (d > 26) return;
      this.noise(crouch ? 0.05 : 0.08, crouch ? 600 : 900, crouch ? 0.04 : 0.09, 'lowpass');
    },
    jump() { this.noise(0.08, 700, 0.07, 'lowpass'); },
    land() { this.noise(0.14, 420, 0.2, 'lowpass'); },
    hurt() { this.noise(0.12, 900, 0.14, 'lowpass'); this.tone(140, 0.16, 0.08); },
    whizz(pos) { this.noise(0.08, 4200, 0.1, 'bandpass'); },
    explosion() { this.noise(0.6, 700, 0.85, 'lowpass'); this.tone(52, 0.5, 0.5); },
    medUse() { this.noise(0.16, 520, 0.12, 'lowpass'); },
    healDone() { this.tone(660, 0.1, 0.07); setTimeout(() => this.tone(880, 0.12, 0.06), 90); },
    chute() { this.noise(0.4, 900, 0.18, 'lowpass'); },
    throwGrenade() { this.noise(0.07, 1100, 0.1, 'bandpass'); },
    uiClick() { this.tone(1200, 0.03, 0.05, 'square'); },
    kill() { this.tone(420, 0.06, 0.1, 'square'); setTimeout(() => this.tone(720, 0.09, 0.08, 'square'), 60); },
    pickup() { this.tone(760, 0.06, 0.08); setTimeout(() => this.tone(1140, 0.08, 0.06), 70); },
    denied() { this.tone(180, 0.09, 0.09, 'square'); }
  };

  /* ------------------------- 渲染基础 ------------------------- */
  let renderer, scene, camera, viewScene, viewCamera;
  let sun, sunTarget;
  const clock = { last: 0 };
  let locked = false;
  let menuAngle = 0;

  const game = {
    state: 'boot',
    mode: 'extract',
    time: 0,
    dt: 0.016,
    baseFov: 78,
    settings: { sens: 1.0 },
    player: null,
    bots: [],
    loot: [],
    grenades: [],
    airdrops: [],
    extraction: [],
    world: null,
    camera: null,
    viewScene: null,
    viewCamera: null,
    shakeT: 0,
    mouseDX: 0,
    mouseDY: 0,
    stats: { armorBroken: 0 },
    fps: 60
  };
  window.DF.game = game;

  /* ------------------------- 输入 ------------------------- */
  const keys = Object.create(null);
  const input = {
    forward: 0, right: 0, jump: false, sprint: false, crouch: false,
    fire: false, firePressed: false, ads: false, lean: 0
  };
  let mouseFireDown = false;
  let pendingFirePressed = false;

  /* ------------------------- 特效 ------------------------- */
  const Effects = (function () {
    let tracerPool = [], impactPool = [], shellPool = [], particlePool = [];
    let tracerTex = null;
    function spriteTex() {
      if (tracerTex) return tracerTex;
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,255,255,.55)');
      g.addColorStop(0.7, 'rgba(255,255,255,.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      tracerTex = new THREE.CanvasTexture(c);
      return tracerTex;
    }
    function init(sc) {
      for (let i = 0; i < 24; i++) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
        const mat = new THREE.LineBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        line.visible = false;
        sc.add(line);
        tracerPool.push({ line: line, life: 0, max: 0.06 });
      }
      for (let i = 0; i < 26; i++) {
        const mat = new THREE.SpriteMaterial({ map: spriteTex(), color: 0xffd08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        sp.visible = false;
        sc.add(sp);
        impactPool.push({ sp: sp, life: 0, max: 0.22, size: 0.4 });
      }
      for (let i = 0; i < 12; i++) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.024),
          new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.3 }));
        mesh.visible = false;
        sc.add(mesh);
        shellPool.push({ mesh: mesh, v: new THREE.Vector3(), life: 0, spin: new THREE.Vector3() });
      }
      for (let i = 0; i < 40; i++) {
        const mat = new THREE.SpriteMaterial({ map: spriteTex(), color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
        const sp = new THREE.Sprite(mat);
        sp.visible = false;
        sc.add(sp);
        particlePool.push({ sp: sp, v: new THREE.Vector3(), life: 0, max: 0.5 });
      }
    }
    function tracer(a, b, color, time) {
      const t = tracerPool.find(x => !x.line.visible);
      if (!t) return;
      const pos = t.line.geometry.attributes.position.array;
      pos[0] = a.x; pos[1] = a.y; pos[2] = a.z;
      pos[3] = b.x; pos[4] = b.y; pos[5] = b.z;
      t.line.geometry.attributes.position.needsUpdate = true;
      t.line.material.color.setHex(color || 0xffe6b0);
      t.line.material.opacity = 0.95;
      t.line.visible = true;
      t.life = time || 0.06;
      t.max = t.life;
    }
    function impact(point, type) {
      const col = type === 'blood' ? 0xa8201a : (type === 'spark' ? 0xffd08a : 0xcfc6b4);
      const it = impactPool.find(x => !x.sp.visible) || impactPool[0];
      it.sp.position.copy(point);
      it.sp.material.color.setHex(col);
      it.sp.material.opacity = 0.9;
      it.sp.scale.setScalar(type === 'blood' ? 0.5 : 0.34);
      it.sp.visible = true;
      it.life = 0.2;
      it.max = 0.2;
      it.size = type === 'blood' ? 0.5 : 0.34;
      if (type !== 'blood') {
        for (let i = 0; i < 3; i++) {
          const p = particlePool.find(x => !x.sp.visible);
          if (!p) break;
          p.sp.position.copy(point);
          p.sp.material.color.setHex(0xffc98a);
          p.sp.material.opacity = 0.85;
          p.sp.scale.setScalar(0.06);
          p.sp.visible = true;
          p.v.set((Math.random() - 0.5) * 4, Math.random() * 3.5, (Math.random() - 0.5) * 4);
          p.life = 0.28 + Math.random() * 0.2;
          p.max = p.life;
        }
      }
    }
    function shell(pos, right, up) {
      const s = shellPool.find(x => !x.mesh.visible);
      if (!s) return;
      s.mesh.position.copy(pos);
      s.mesh.visible = true;
      s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.v.copy(right).multiplyScalar(2.2 + Math.random()).addScaledVector(up, 1.6 + Math.random());
      s.v.z += 0.8;
      s.spin.set(Math.random() * 12, Math.random() * 12, Math.random() * 12);
      s.life = 1.1;
    }
    function muzzleLight(pos) {
      const it = impactPool.find(x => !x.sp.visible);
      if (!it) return;
      it.sp.position.copy(pos);
      it.sp.material.color.setHex(0xffcf7a);
      it.sp.material.opacity = 0.55;
      it.sp.scale.setScalar(0.6);
      it.sp.visible = true;
      it.life = 0.06;
      it.max = 0.06;
      it.size = 0.6;
    }
    function muzzleFlash(pos, scale) {
      const it = impactPool.find(x => !x.sp.visible);
      if (!it) return;
      it.sp.position.copy(pos);
      it.sp.material.color.setHex(0xffcf7a);
      it.sp.material.opacity = 0.75;
      it.sp.scale.setScalar(scale || 0.45);
      it.sp.visible = true;
      it.life = 0.05;
      it.max = 0.05;
      it.size = scale || 0.45;
    }
    function explosion(pos) {
      const it = impactPool[0];
      it.sp.position.copy(pos);
      it.sp.material.color.setHex(0xffa040);
      it.sp.material.opacity = 1;
      it.sp.scale.setScalar(3.2);
      it.sp.visible = true;
      it.life = 0.42;
      it.max = 0.42;
      it.size = 3.2;
      for (let i = 0; i < 8; i++) {
        const p = particlePool.find(x => !x.sp.visible);
        if (!p) break;
        p.sp.position.copy(pos);
        p.sp.material.color.setHex(i % 2 ? 0xffc070 : 0x808080);
        p.sp.material.opacity = 0.9;
        p.sp.scale.setScalar(0.3 + Math.random() * 0.4);
        p.sp.visible = true;
        p.v.set((Math.random() - 0.5) * 12, Math.random() * 9, (Math.random() - 0.5) * 12);
        p.life = 0.6 + Math.random() * 0.5;
        p.max = p.life;
      }
    }
    function update(dt) {
      tracerPool.forEach(t => {
        if (!t.line.visible) return;
        t.life -= dt;
        t.line.material.opacity = Math.max(0, t.life / t.max) * 0.95;
        if (t.life <= 0) t.line.visible = false;
      });
      impactPool.forEach(it => {
        if (!it.sp.visible) return;
        it.life -= dt;
        const k = 1 - it.life / it.max;
        it.sp.material.opacity = Math.max(0, 1 - k) * 0.9;
        it.sp.scale.setScalar(it.size * (1 + k * 1.2));
        if (it.life <= 0) it.sp.visible = false;
      });
      shellPool.forEach(s => {
        if (!s.mesh.visible) return;
        s.life -= dt;
        s.v.y -= 12 * dt;
        s.mesh.position.addScaledVector(s.v, dt);
        if (s.mesh.position.y < 0.02) { s.mesh.position.y = 0.02; s.v.y *= -0.32; s.v.x *= 0.6; s.v.z *= 0.6; }
        s.mesh.rotation.x += s.spin.x * dt;
        s.mesh.rotation.y += s.spin.y * dt;
        if (s.life <= 0) s.mesh.visible = false;
      });
      particlePool.forEach(p => {
        if (!p.sp.visible) return;
        p.life -= dt;
        p.v.y -= 9 * dt;
        p.sp.position.addScaledVector(p.v, dt);
        p.sp.material.opacity = Math.max(0, p.life / p.max) * 0.9;
        if (p.life <= 0) p.sp.visible = false;
      });
    }
    return {
      init: init, update: update, tracer: tracer, impact: impact, shell: shell,
      muzzleLight: muzzleLight, muzzleFlash: muzzleFlash, explosion: explosion
    };
  })();

  /* ------------------------- 射线工具 ------------------------- */
  const _ray = new THREE.Raycaster();
  const _origin = new THREE.Vector3();
  const _dir = new THREE.Vector3();

  function rayAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ) {
    let tmin = 0, tmax = 1e9;
    const axes = [[ox, dx, minX, maxX], [oy, dy, minY, maxY], [oz, dz, minZ, maxZ]];
    for (let i = 0; i < 3; i++) {
      const o = axes[i][0], d = axes[i][1], mn = axes[i][2], mx = axes[i][3];
      if (Math.abs(d) < 1e-7) {
        if (o < mn || o > mx) return -1;
      } else {
        let t1 = (mn - o) / d, t2 = (mx - o) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return -1;
      }
    }
    return tmin;
  }

  game.hasLOS = function (from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.2) return true;
    _ray.set(from, new THREE.Vector3(dx / dist, dy / dist, dz / dist));
    _ray.far = dist - 0.15;
    const hits = _ray.intersectObjects(game.world.blockers, false);
    return hits.length === 0;
  };

  game.hitscan = function (origin, dir, maxDist) {
    let best = null;
    // AI 命中盒
    for (let i = 0; i < game.bots.length; i++) {
      const b = game.bots[i];
      if (!b.alive) continue;
      const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z,
        b.pos.x - 0.35, b.pos.y + 0.02, b.pos.z - 0.35,
        b.pos.x + 0.35, b.pos.y + 1.94, b.pos.z + 0.35);
      if (t >= 0 && t < maxDist && (!best || t < best.distance)) {
        const y = origin.y + dir.y * t;
        let zone = 'body';
        if (y > b.pos.y + 1.58) zone = 'head';
        else if (y < b.pos.y + 1.0) zone = 'limb';
        best = {
          type: 'bot', bot: b, distance: t, zone: zone,
          point: new THREE.Vector3(origin.x + dir.x * t, y, origin.z + dir.z * t)
        };
      }
    }
    // 世界阻挡
    _ray.set(origin, dir);
    _ray.far = maxDist;
    const hits = _ray.intersectObjects(game.world.blockers, false);
    if (hits.length) {
      const h = hits[0];
      if (!best || h.distance < best.distance) {
        best = { type: 'world', distance: h.distance, point: h.point.clone(), surface: 'concrete' };
      }
    }
    // 地面
    if (dir.y < -0.001) {
      const t = -origin.y / dir.y;
      if (t > 0 && t < maxDist && (!best || t < best.distance)) {
        best = { type: 'world', distance: t, point: new THREE.Vector3(origin.x + dir.x * t, 0.01, origin.z + dir.z * t), surface: 'dirt' };
      }
    }
    return best;
  };

  /* ------------------------- 地图 / 初始化 ------------------------- */
  let initialized = false;

  function initRenderer() {
    const dpr = window.devicePixelRatio || 1;
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: dpr < 1.5, powerPreference: 'high-performance', stencil: false });
    renderer.setPixelRatio(Math.min(1.25, dpr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.shadowMap.enabled = !PARAMS.get('fast');
    renderer.shadowMap.type = THREE.PCFShadowMap;
    if (PARAMS.get('fast')) renderer.setPixelRatio(0.7);
    renderer.autoClear = false;

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xb2bab2, 190, 470);

    camera = new THREE.PerspectiveCamera(game.baseFov, window.innerWidth / window.innerHeight, 0.03, 900);
    camera.rotation.order = 'YXZ';
    game.camera = camera;
    game.renderer = renderer;

    viewScene = new THREE.Scene();
    viewCamera = new THREE.PerspectiveCamera(game.baseFov, window.innerWidth / window.innerHeight, 0.01, 8);
    game.viewScene = viewScene;
    game.viewCamera = viewCamera;
    viewScene.add(new THREE.HemisphereLight(0xdfe9f0, 0x35352c, 0.55));
    const vk = new THREE.DirectionalLight(0xfff3e0, 1.1);
    vk.position.set(1.2, 2.2, 1.6);
    viewScene.add(vk);
    const vr = new THREE.DirectionalLight(0x9dc4e2, 0.55);
    vr.position.set(-1.6, 0.6, -1.2);
    viewScene.add(vr);

    // 环境反射
    try {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#c3d2da');
      g.addColorStop(0.42, '#9aa7ae');
      g.addColorStop(0.55, '#5a5f5c');
      g.addColorStop(1, '#22241f');
      x.fillStyle = g; x.fillRect(0, 0, 256, 128);
      x.fillStyle = 'rgba(255,250,235,0.95)';
      x.beginPath(); x.arc(196, 30, 14, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(120,140,120,0.5)';
      x.fillRect(0, 78, 256, 50);
      const tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.encoding = THREE.sRGBEncoding;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const env = pmrem.fromEquirectangular(tex).texture;
      scene.environment = env;
      viewScene.environment = env;
      tex.dispose();
    } catch (e) { }

    // 光照
    scene.add(new THREE.HemisphereLight(0xd2e2ef, 0x5a5940, 0.62));
    sun = new THREE.DirectionalLight(0xfff2da, 2.75);
    sun.position.set(70, 95, 45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 220;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    // 关键：改完正交范围必须重算投影矩阵，否则阴影相机还停在默认 ±5
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun);
    sunTarget = new THREE.Object3D();
    scene.add(sunTarget);
    sun.target = sunTarget;
    const fill = new THREE.DirectionalLight(0xa9c8de, 0.45);
    fill.position.set(-70, 40, -60);
    scene.add(fill);

    window.addEventListener('resize', onResize);
    onResize();
    let q = 'high';
    try { q = localStorage.getItem('df_quality') || 'high'; } catch (e) { }
    game.pendingQuality = q;
  }

  function onResize() {
    if (!renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewCamera.aspect = w / h;
    viewCamera.updateProjectionMatrix();
  }

  function init() {
    initRenderer();
    const bar = document.getElementById('load-bar');
    const step = document.getElementById('load-step');
    const setProgress = (p, t) => {
      bar.style.width = p + '%';
      step.textContent = t;
    };
    setProgress(12, '生成零号大坝地形…');
    game.world = DF.World.build(scene);
    game.world.makeSky(scene);
    const waterMat = game.world.mats.water;
    scene.traverse(o => {
      if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
        o.material.envMapIntensity = (o.material === waterMat) ? 1.0 : 0.26;
      }
    });
    setProgress(45, '装配动能武器系统…');
    game.player = new DF.Player(game);
    Effects.init(scene);
    setProgress(66, '部署战术人机…');
    // 玩家放入场景（不可见，仅用于第一人称）
    buildZoneVisual();
    setProgress(82, '校准 HUD 与弹道…');

    DF.UI.init(game);
    DF.Meta.init(game);
    game.consumeBagItem = DF.Meta.consume;
    game.audio = Audio;
    game.effects = Effects;
    game.ui = DF.UI;

    setProgress(100, '部署完成');
    setTimeout(() => {
      document.getElementById('loading').classList.add('done');
      game.state = 'menu';
      toMenuCamera();
    }, 320);

    if (game.pendingQuality) game.setQuality(game.pendingQuality);
    bindEvents();
    clock.last = performance.now();
    requestAnimationFrame(animate);
    initialized = true;
  }

  /* ------------------------- 菜单相机 ------------------------- */
  function toMenuCamera() {
    game.state = 'menu';
    const cx = 32, cz = 172;
    camera.position.set(cx, 26, cz);
    camera.lookAt(0, 4, 0);
    camera.fov = 62;
    camera.updateProjectionMatrix();
    if (game.player && game.player.viewGroup) game.player.viewGroup.visible = false;
  }

  function updateMenuCamera(dt) {
    menuAngle += dt * 0.045;
    const r = 168;
    camera.position.set(Math.cos(menuAngle) * r, 62 + Math.sin(menuAngle * 0.6) * 9, Math.sin(menuAngle) * r + 34);
    camera.lookAt(0, 8, 40);
    camera.fov = 58;
    camera.updateProjectionMatrix();
    if (sun) {
      sun.position.set(camera.position.x + 60, 95, camera.position.z + 50);
      sunTarget.position.set(camera.position.x, 0, camera.position.z);
    }
  }

  /* ------------------------- 缩圈 ------------------------- */
  let zoneMesh = null, zoneRing = null;

  function buildZoneVisual() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(120,190,255,0.0)');
    g.addColorStop(0.62, 'rgba(120,190,255,0.06)');
    g.addColorStop(0.88, 'rgba(150,210,255,0.20)');
    g.addColorStop(1, 'rgba(200,235,255,0.42)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 256);
    x.strokeStyle = 'rgba(200,235,255,0.35)';
    for (let i = 0; i < 256; i += 22) {
      x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 1);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.5, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    zoneMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 48, 96, 1, true), mat);
    zoneMesh.position.y = 24;
    zoneMesh.visible = false;
    zoneMesh.frustumCulled = false;
    scene.add(zoneMesh);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    zoneRing = new THREE.Mesh(new THREE.RingGeometry(0.995, 1.0, 96), ringMat);
    zoneRing.rotation.x = -Math.PI / 2;
    zoneRing.position.y = 0.08;
    zoneRing.visible = false;
    zoneRing.frustumCulled = false;
    scene.add(zoneRing);
  }

  function resetZone() {
    const zc = game.world.zoneCenter || { x: 0, z: 6 };
    game.zone = {
      center: new THREE.Vector3(zc.x, 0, zc.z),
      radius: 205,
      nextCenter: null,
      nextRadius: 0,
      state: 'wait',
      timer: 46,
      phase: 0,
      dps: 2,
      inZone: true,
      shrinkTime: 24,
      radii: [205, 152, 108, 72, 42, 15]
    };
    if (zoneMesh) {
      zoneMesh.visible = game.mode === 'br' && !PARAMS.get('nozone');
      zoneRing.visible = game.mode === 'br' && !PARAMS.get('nozone');
    }
  }

  function updateZone(dt) {
    const z = game.zone;
    if (!z || game.mode !== 'br') return;
    z.timer -= dt;
    if (z.state === 'wait') {
      if (z.timer <= 0) {
        const idx = Math.min(z.radii.length - 1, z.phase + 1);
        z.nextRadius = z.radii[idx];
        const maxOff = Math.max(0, z.radius - z.nextRadius) * 0.6;
        const a = Math.random() * Math.PI * 2;
        const off = Math.random() * maxOff;
        z.nextCenter = new THREE.Vector3(z.center.x + Math.cos(a) * off, 0, z.center.z + Math.sin(a) * off);
        z.nextCenter.x = Math.max(-150, Math.min(150, z.nextCenter.x));
        z.nextCenter.z = Math.max(-70, Math.min(155, z.nextCenter.z));
        z.state = 'shrink';
        z.timer = z.shrinkTime;
        DF.UI.banner('安全区收缩', '立即转移至白圈内');
      }
    } else {
      const t = 1 - Math.max(0, z.timer) / z.shrinkTime;
      z.radius = z.radius + (z.nextRadius - z.radius) * Math.min(1, dt / Math.max(0.001, (z.shrinkTime * (1 - t) + 0.001)) * 0.5 + dt * 0.4);
      z.center.lerp(z.nextCenter, Math.min(1, dt * 0.12));
      if (z.timer <= 0) {
        z.radius = z.nextRadius;
        z.center.copy(z.nextCenter);
        z.nextCenter = null;
        z.phase++;
        z.state = 'wait';
        z.timer = 38;
        z.dps = 2 + z.phase * 2.4;
      }
    }
    if (zoneMesh) {
      // 高空（跳伞）时隐藏光墙，避免俯视遮挡地图
      const inAir = game.player.pos.y > 55;
      zoneMesh.visible = !inAir && !PARAMS.get('nozone');
      zoneMesh.position.set(z.center.x, 24, z.center.z);
      zoneMesh.scale.set(z.radius, 1, z.radius);
      zoneRing.visible = !PARAMS.get('nozone');
      zoneRing.position.set(z.center.x, 0.08, z.center.z);
      zoneRing.scale.set(z.radius, z.radius, 1);
    }
    const pd = Math.hypot(game.player.pos.x - z.center.x, game.player.pos.z - z.center.z);
    z.inZone = pd <= z.radius;
    if (!z.inZone && game.player.alive && !game.player.drop) {
      game.player.health -= z.dps * dt;
      game.player.damagePulse = Math.max(game.player.damagePulse, 0.4);
      if (game.player.health <= 0) {
        game.player.health = 0;
        game.player.die('安全区', '辐射');
      }
    }
  }

  /* ------------------------- 生成战斗 ------------------------- */
  function clearMatch() {
    game.bots.forEach(b => { if (b.root && b.root.parent) b.root.parent.remove(b.root); });
    game.bots = [];
    game.loot.forEach(l => { if (l.root && l.root.parent) l.root.parent.remove(l.root); });
    game.loot = [];
    game.grenades.forEach(g => { if (g.mesh && g.mesh.parent) g.mesh.parent.remove(g.mesh); });
    game.grenades = [];
    game.airdrops.forEach(a => { if (a.root && a.root.parent) a.root.parent.remove(a.root); });
    game.airdrops = [];
    if (game.extractionGroup) {
      game.extractionGroup.children.slice().forEach(c => game.extractionGroup.remove(c));
    }
  }

  function startMatch(mode, loadout) {
    Audio.init();
    clearMatch();
    game.mode = mode;
    game.time = 0;
    game.state = 'playing';
    game.stats = { armorBroken: 0 };
    game.shakeT = 0;
    game.dt = 0.016;
    game.baseFov = DF.UI.state.settings.fov;

    game.player.applyLoadout(loadout);
    DF.Meta.startRaid(loadout);
    // 干员后勤加成
    const perk = game.player.operator.perk || {};
    DF.Inv.state.valueMul = perk.valueMul || 1;
    if (perk.ammoCap) {
      game.player.slots.forEach(sl => { sl.reserve = Math.round(sl.reserve * perk.ammoCap); });
    }
    game.player.stats = { kills: 0, damage: 0, shots: 0, hits: 0, headshots: 0, loot: 0 };
    game.player.extracted = false;

    // 撤离点
    game.extraction = game.world.extraction.map(e => ({
      x: e.x, z: e.z, name: e.name, radius: e.radius, active: false, progress: 0
    }));
    buildExtractionVisuals();

    // 战利品
    game.world.lootPoints.forEach(p => spawnLoot(p.x, p.z, p.q || 2));

    // 玩家出生
    const pts = (game.world.spawnPoints && game.world.spawnPoints.length) ? game.world.spawnPoints : [{ x: 0, z: 40 }];
    let spawn;
    if (mode === 'br') {
      const a = Math.random() * Math.PI * 2;
      const r = 80 + Math.random() * 70;
      spawn = { x: Math.cos(a) * r, z: Math.sin(a) * r + 34 };
      game.player.spawn(spawn.x, spawn.z);
      game.player.startDrop(spawn.x, spawn.z, 240);
      DF.UI.banner('跳伞阶段', '按空格提前开伞 · 落地后搜集装备');
    } else {
      spawn = pts[Math.floor(Math.random() * pts.length)];
      game.player.spawn(spawn.x, spawn.z, { yaw: Math.atan2(-spawn.x, -spawn.z) });
      DF.UI.banner('零号大坝', '搜索补给 · 清剿武装分子');
    }

    // AI
    const botCount = mode === 'br' ? 26 : 15;
    const names = DF.Bots.NAMES;
    for (let i = 0; i < botCount; i++) {
      const b = new DF.Bots.Bot(game, i, { skill: mode === 'br' ? Math.floor(Math.random() * 4) : Math.floor(Math.random() * 3) });
      let bx = 0, bz = 0, ok = false;
      for (let tries = 0; tries < 70; tries++) {
        const a = Math.random() * Math.PI * 2;
        const r = 40 + Math.random() * 120;
        const px = Math.cos(a) * r;
        const pz = Math.sin(a) * r + 34;
        if (px < -170 || px > 170 || pz < -92 || pz > 172) continue;
        const d = Math.hypot(px - game.player.pos.x, pz - game.player.pos.z);
        if (d < (mode === 'br' ? 38 : 28)) continue;
        if (game.world.nav.isBlockedXY(px, pz)) continue;
        let tooClose = false;
        for (let k = 0; k < game.bots.length; k++) {
          const o = game.bots[k];
          if (Math.hypot(o.pos.x - px, o.pos.z - pz) < 14) { tooClose = true; break; }
        }
        if (tooClose) continue;
        bx = px; bz = pz; ok = true; break;
      }
      if (!ok) {
        for (let tries = 0; tries < 30 && !ok; tries++) {
          const p = game.world.spawnPoints[Math.floor(Math.random() * game.world.spawnPoints.length)];
          const d = Math.hypot(p.x - game.player.pos.x, p.z - game.player.pos.z);
          if (d > (mode === 'br' ? 35 : 28)) { bx = p.x; bz = p.z; ok = true; }
        }
      }
      if (!ok) { bx = (Math.random() - 0.5) * 300; bz = (Math.random() - 0.5) * 240 + 34; }
      b.spawn(bx, bz);
      scene.add(b.root);
      game.bots.push(b);
    }

    resetZone();
    game.nextAirdrop = mode === 'br' ? 65 : 9999;
    game.simKillTimer = 22;

    DF.UI.showHUD();
    document.getElementById('lock-tip').classList.remove('hidden');
    requestLock();
    game.player.updateCamera(0);
    game.state = 'playing';
  }

  function spawnLoot(x, z, quality) {
    const pool = ['toolbox', 'toolbox', 'medbag', 'safe', 'ammo', 'weapon'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    const modelKind = kind === 'ammo' ? 'toolbox' : (kind === 'weapon' ? 'wood' : kind);
    const root = new THREE.Group();
    const mesh = DF.Models.buildCrate(modelKind);
    root.add(mesh);
    const y = 0;
    root.position.set(x, y, z);
    root.rotation.y = Math.random() * Math.PI * 2;
    // 标记
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const cx = c.getContext('2d');
    cx.strokeStyle = '#d9a441';
    cx.lineWidth = 2;
    cx.beginPath(); cx.arc(16, 16, 9, 0, Math.PI * 2); cx.stroke();
    cx.beginPath(); cx.moveTo(16, 4); cx.lineTo(16, 10); cx.stroke();
    const tex = new THREE.CanvasTexture(c);
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }));
    marker.position.y = 1.15;
    marker.scale.setScalar(0.3);
    root.add(marker);
    scene.add(root);
    const item = {
      x: x, z: z, y: y, root: root, mesh: mesh, marker: marker,
      opened: false, quality: quality, kind: kind, radius: 2.4,
      label: (DF.CONTAINER_DEFS[kind] || {}).name || '补给容器',
      items: DF.rollContainer(kind, quality),
      searched: false
    };
    game.loot.push(item);
    return item;
  }

  /* 敌人尸体：可搜索的战术战利品 */
  function spawnCorpse(bot) {
    if (!bot || !bot.pos) return;
    const root = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color: 0x3b4034, roughness: 0.96, metalness: 0.03 });
    const gearM = new THREE.MeshStandardMaterial({ color: 0x272b24, roughness: 0.9, metalness: 0.1 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.3, 0.72), cloth);
    torso.position.set(0, 0.16, 0);
    root.add(torso);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.5), gearM);
    vest.position.set(0, 0.3, 0.02);
    root.add(vest);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.26), gearM);
    pack.position.set(0, 0.24, 0.44);
    root.add(pack);
    // 头盔滚落
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), gearM);
    helm.position.set(0.42, 0.1, -0.34);
    helm.rotation.set(Math.PI * 0.5, 0, 0.6);
    root.add(helm);
    root.position.set(bot.pos.x, 0, bot.pos.z);
    root.rotation.y = bot.yaw + Math.PI * 0.5;
    scene.add(root);
    const items = DF.rollContainer('corpse', 2);
    if (Math.random() < 0.3) items.push({ id: 'w_' + bot.weapon.id, qty: 1 });
    const cal = bot.weapon.caliber;
    const ammoId = cal === '5.56' ? 'ammo_556' : cal === '7.62' ? 'ammo_762' : cal === '.338' ? 'ammo_338' : 'ammo_9';
    items.push({ id: ammoId, qty: 30 });
    // 标记
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const cx = c.getContext('2d');
    cx.strokeStyle = '#d9463a';
    cx.lineWidth = 2;
    cx.beginPath(); cx.arc(16, 16, 9, 0, Math.PI * 2); cx.stroke();
    cx.beginPath(); cx.moveTo(16, 4); cx.lineTo(16, 10); cx.stroke();
    const tex = new THREE.CanvasTexture(c);
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.75 }));
    marker.position.y = 0.9;
    marker.scale.setScalar(0.26);
    root.add(marker);
    game.loot.push({
      x: bot.pos.x, z: bot.pos.z, y: 0, root: root, mesh: torso, marker: marker,
      opened: false, quality: 2, kind: 'corpse', label: '敌人尸体',
      items: items, searched: false, radius: 2.2
    });
  }

  function buildExtractionVisuals() {
    if (!game.extractionGroup) {
      game.extractionGroup = new THREE.Group();
      scene.add(game.extractionGroup);
    }
    game.extractionGroup.children.slice().forEach(c => game.extractionGroup.remove(c));
    game.extraction.forEach(e => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(e.radius - 0.4, e.radius, 48),
        new THREE.MeshBasicMaterial({ color: 0x5fbf7a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      g.add(ring);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(e.radius * 0.5, e.radius * 0.9, 26, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x6fe090, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.position.y = 13;
      g.add(beam);
      g.position.set(e.x, 0, e.z);
      g.visible = false;
      game.extractionGroup.add(g);
      e.visual = g;
    });
  }

  /* ------------------------- 手雷 ------------------------- */
  game.spawnGrenade = function (pos, vel) {
    // 高精度破片手雷：弹体刻痕 + 引信座 + 保险杆 + 拉环
    const mesh = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x39402c, metalness: 0.35, roughness: 0.72 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x191b16, metalness: 0.55, roughness: 0.55 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x8d949a, metalness: 0.9, roughness: 0.35 });
    const add2 = (geo, mat, x, y, z, rx, ry, rz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      mesh.add(m);
      return m;
    };
    const body = add2(new THREE.SphereGeometry(0.058, 18, 12), bodyMat, 0, 0, 0);
    body.scale.set(1, 1.22, 1);
    // 预制破片刻痕（横向 + 纵向）
    for (let i = 0; i < 3; i++) {
      const t = -0.028 + i * 0.028;
      const r = Math.sqrt(Math.max(0.0004, 0.058 * 0.058 - t * t)) * 1.01;
      add2(new THREE.CylinderGeometry(r, r, 0.008, 18), darkMat, 0, t, 0);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add2(new THREE.BoxGeometry(0.008, 0.1, 0.008), darkMat, Math.cos(a) * 0.052, 0, Math.sin(a) * 0.052);
    }
    // 引信座 + 引信头
    add2(new THREE.CylinderGeometry(0.021, 0.024, 0.02, 12), steelMat, 0, 0.072, 0);
    add2(new THREE.CylinderGeometry(0.014, 0.018, 0.026, 12), darkMat, 0, 0.092, 0);
    // 保险杆（压把）+ 拉环
    add2(new THREE.BoxGeometry(0.012, 0.075, 0.03), steelMat, 0.024, 0.055, 0.01, 0, 0, -0.18);
    const ring = add2(new THREE.TorusGeometry(0.017, 0.0035, 6, 12), steelMat, 0.03, 0.088, 0.012);
    ring.rotation.y = Math.PI / 2;
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random() * 0.4, Math.random() * 6.28, Math.random() * 0.4);
    scene.add(mesh);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3322 }));
    led.position.set(0, 0.108, 0);
    mesh.add(led);
    game.grenades.push({ mesh: mesh, led: led, vel: vel.clone(), timer: 3.1, exploded: false });
  };

  function updateGrenades(dt) {
    for (let i = game.grenades.length - 1; i >= 0; i--) {
      const g = game.grenades[i];
      if (g.exploded) {
        scene.remove(g.mesh);
        game.grenades.splice(i, 1);
        continue;
      }
      g.timer -= dt;
      g.vel.y -= 18 * dt;
      const nx = g.mesh.position.x + g.vel.x * dt;
      const nz = g.mesh.position.z + g.vel.z * dt;
      const ny = g.mesh.position.y + g.vel.y * dt;
      g.mesh.position.set(nx, Math.max(0.08, ny), nz);
      if (ny < 0.09) {
        g.vel.y *= -0.42;
        g.vel.x *= 0.72;
        g.vel.z *= 0.72;
      }
      // 简易墙壁反弹
      for (let k = 0; k < game.world.colliders.length; k++) {
        const c = game.world.colliders[k];
        if (c.maxY < 0.3) continue;
        if (nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ && g.mesh.position.y < c.maxY) {
          g.vel.x *= -0.4; g.vel.z *= -0.4;
          g.mesh.position.x -= g.vel.x * dt * 2;
          g.mesh.position.z -= g.vel.z * dt * 2;
          break;
        }
      }
      if (g.led) g.led.material.color.setHex(Math.sin(g.timer * 26) > 0 ? 0xff3322 : 0x330800);
      if (g.timer <= 0) {
        g.exploded = true;
        explode(g.mesh.position);
      }
    }
  }

  function explode(pos) {
    Effects.explosion(pos);
    Audio.explosion();
    game.shake(1.2);
    const radius = 9;
    game.bots.forEach(b => {
      if (!b.alive) return;
      const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z, b.pos.y + 1 - pos.y);
      if (d > radius) return;
      if (!game.hasLOS(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), b.pos.clone().add(new THREE.Vector3(0, 1.2, 0)))) {
        if (d > radius * 0.55) return;
      }
      const dmg = (1 - d / radius) * 135;
      const applied = b.takeDamage(dmg, { zone: 'body', pen: 4, from: pos.clone(), by: '你', weapon: '手雷' });
      game.player.stats.damage += applied;
      if (!b.alive) {
        game.player.stats.kills++;
        DF.UI.addKillFeed('你', b.name, '手雷', false, true);
        DF.UI.hitmarker(false, true);
        Audio.kill();
      }
    });
    const pd = Math.hypot(game.player.pos.x - pos.x, game.player.pos.z - pos.z, game.player.pos.y + 1 - pos.y);
    if (pd < radius && game.player.alive) {
      const dmg = (1 - pd / radius) * 95;
      const los = game.hasLOS(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), game.player.pos.clone().add(new THREE.Vector3(0, 1.2, 0)));
      if (los || pd < 3) game.player.applyRawDamage(dmg, '手雷');
    }
  }

  /* ------------------------- 空投 ------------------------- */
  function spawnAirdrop() {
    const p = game.world.spawnPoints[Math.floor(Math.random() * game.world.spawnPoints.length)];
    const x = p.x + (Math.random() - 0.5) * 10;
    const z = p.z + (Math.random() - 0.5) * 10;
    const root = new THREE.Group();
    const crate = DF.Models.buildCrate('safe');
    crate.scale.set(1.4, 1.4, 1.4);
    crate.position.y = 0.2;
    root.add(crate);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.6, 40, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xd9463a, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.y = 20;
    root.add(beam);
    root.position.set(x, 0, z);
    scene.add(root);
    game.airdrops.push({
      x: x, z: z, root: root, opened: false, quality: 4, kind: 'airdrop',
      label: '空投补给', items: DF.rollContainer('airdrop', 4), searched: false, mesh: crate, marker: null
    });
    DF.UI.banner('空投补给已投放', '红色光柱标记了补给位置');
    DF.UI.toast('空投坐标已标记在小地图', 2600);
  }

  /* ------------------------- 交互 ------------------------- */
  let nearLoot = null;
  let nearLootIsAirdrop = false;

  function updateInteract(dt) {
    const p = game.player;
    if (!p.alive) { DF.UI.showInteract(null); nearLoot = null; return; }
    let best = null, bestD = 3.2;
    for (let i = 0; i < game.loot.length; i++) {
      const l = game.loot[i];
      if (l.opened) continue;
      const d = Math.hypot(l.x - p.pos.x, l.z - p.pos.z);
      if (d < bestD) { best = l; bestD = d; }
    }
    let bestAir = null;
    for (let i = 0; i < game.airdrops.length; i++) {
      const a = game.airdrops[i];
      if (a.opened) continue;
      const d = Math.hypot(a.x - p.pos.x, a.z - p.pos.z);
      if (d < Math.min(bestD, 3.4)) { bestAir = a; bestD = d; }
    }
    nearLoot = bestAir || best;
    nearLootIsAirdrop = !!bestAir;
    if (nearLoot) {
      let label = bestAir ? '开启空投补给' : ('搜索 ' + (nearLoot.label || '补给容器'));
      if (!bestAir && nearLoot.opened && nearLoot.items && nearLoot.items.every(x => !x)) label = '已搜索过';
      DF.UI.showInteract(label);
    } else {
      DF.UI.showInteract(null);
    }
  }

  function interact() {
    if (DF.Meta.lootOpen) { DF.Meta.closeLoot(); return; }
    if (!nearLoot || !game.player.alive) return;
    if (!nearLootIsAirdrop && nearLoot.opened && nearLoot.items && nearLoot.items.every(x => !x)) {
      DF.UI.toast('这个容器已经被搜空了', 1200);
      return;
    }
    // 摸箱子：打开搜索界面，逐件拿取
    DF.Meta.openLoot(nearLoot);
    Audio.uiClick();
  }

  function grantLoot(items) {
    const p = game.player;
    items.forEach(it => {
      let label = it.label;
      if (it.kind === 'ammo') {
        p.slots.forEach(s => { s.reserve = Math.min(s.def.reserve * 1.6, s.reserve + Math.round(it.amount * 0.5)); });
      } else if (it.kind === 'med') {
        p.meds += it.amount;
      } else if (it.kind === 'plate') {
        p.plates += it.amount;
      } else if (it.kind === 'armor') {
        if (it.level >= p.armor.level) {
          p.armor.level = it.level;
          p.armor.max = it.level * 26 + 20;
          p.armor.dur = p.armor.max;
        }
      } else if (it.kind === 'helmet') {
        if (it.level >= p.helmet.level) {
          p.helmet.level = it.level;
          p.helmet.dur = 55 + (it.level - 4) * 8;
          p.helmet.max = p.helmet.dur;
        }
      } else if (it.kind === 'cash') {
        p.stats.loot += it.amount;
        label = '哈夫币 ' + it.amount;
      } else if (it.kind === 'weapon') {
        const def = DF.WEAPONS[it.weaponId];
        if (def) {
          const att = DF.defaultAttachments(def);
          att.optic = 'reddot';
          const stats = DF.computeStats(def, att);
          p.slots[0] = { def: def, att: att, stats: stats, ammo: stats.mag, reserve: def.reserve };
          p.cur = 0;
          p.rebuildView();
          label = '拾取 ' + def.name;
        }
      }
      DF.UI.toast('+ ' + label, 1500);
    });
  }

  /* ------------------------- 撤离 ------------------------- */
  function updateExtraction(dt) {
    if (game.mode !== 'extract') return;
    const open = game.time > 55;
    let insideAny = false;
    let inside = null;
    game.extraction.forEach(e => {
      e.active = open;
      if (e.visual) e.visual.visible = open;
      if (open) {
        const d = Math.hypot(game.player.pos.x - e.x, game.player.pos.z - e.z);
        if (d < e.radius) { inside = e; }
        if (e.visual) {
          e.visual.rotation.y += dt * 0.3;
          const ring = e.visual.children[0];
          if (ring) ring.material.opacity = 0.35 + Math.sin(game.time * 2.4) * 0.18;
        }
      }
    });
    game.extraction.forEach(e => {
      if (e === inside) {
        // 敌人干扰
        let contested = false;
        for (let i = 0; i < game.bots.length; i++) {
          const b = game.bots[i];
          if (!b.alive) continue;
          if (Math.hypot(b.pos.x - e.x, b.pos.z - e.z) < e.radius + 3) { contested = true; break; }
        }
        if (!contested) {
          e.progress = Math.min(1, e.progress + dt / 9);
          if (e.progress >= 1) {
            game.player.extracted = true;
            endMatch('win', '撤离成功', '你带着战利品从 ' + e.name + ' 成功脱身');
          }
        } else {
          e.progress = Math.max(0, e.progress - dt * 0.25);
          DF.UI.toast('撤离点被敌人压制', 1000);
        }
        insideAny = true;
      } else {
        e.progress = Math.max(0, e.progress - dt * 0.5);
      }
    });
    game._insideExtraction = insideAny;
    game._extractionProgress = inside ? inside.progress : 0;
  }

  game.extractionProgress = function () {
    if (game.mode !== 'extract') return null;
    if (!game._insideExtraction) return null;
    return game._extractionProgress;
  };
  game.activeExtraction = function () {
    if (game.mode !== 'extract' || game.time < 55) return null;
    let best = null, bd = 1e9;
    game.extraction.forEach(e => {
      const d = Math.hypot(game.player.pos.x - e.x, game.player.pos.z - e.z);
      if (d < bd) { bd = d; best = e; }
    });
    return best;
  };
  game.extractionOpenIn = function () { return Math.max(0, 55 - game.time); };

  /* ------------------------- 击杀处理 ------------------------- */
  game.onBotKilled = function (bot, opt) {
    const mine = opt.by === '你';
    if (mine) {
      game.player.stats.kills++;
      DF.UI.hitmarker(opt.zone === 'head', true);
      Audio.kill();
    }
    DF.UI.addKillFeed(opt.by || '未知', bot.name, opt.weapon || bot.weapon.name, opt.zone === 'head', mine);
    spawnCorpse(bot);
    if (mine) DF.UI.toast('击杀 ' + bot.name + (opt.zone === 'head' ? ' · 爆头' : ''), 1500);
    if (game.mode === 'br' && game.player.alive && game.aliveCount() <= 1) {
      endMatch('win', '最后生还', '你是零号大坝唯一的幸存者');
    }
  };

  game.onPlayerDeath = function (killer, weaponName) {
    if (game.state !== 'playing') return;
    game.state = 'dying';
    DF.UI.addKillFeed(killer || '未知', '你', weaponName || '', false, false);
    setTimeout(() => {
      if (game.mode === 'br') {
        endMatch('lose', '行动失败', '你被 ' + (killer || '未知目标') + ' 淘汰，排名 #' + game.aliveCount());
      } else {
        endMatch('lose', '撤离失败', '你被 ' + (killer || '未知目标') + ' 击倒，全部战利品丢失');
      }
    }, 1400);
  };

  game.aliveCount = function () {
    let n = 0;
    for (let i = 0; i < game.bots.length; i++) if (game.bots[i].alive) n++;
    return n + (game.player.alive ? 1 : 0);
  };
  game.enemiesAlive = function () {
    let n = 0;
    for (let i = 0; i < game.bots.length; i++) if (game.bots[i].alive) n++;
    return n;
  };

  game.damagePlayer = function (dmg, pen, zone, fromName, fromPos, weaponName) {
    game.player.takeDamage(dmg, pen, zone, fromName, fromPos, weaponName);
  };
  game.shake = function (v) {
    game.shakeT = Math.min(2.4, game.shakeT + v);
  };
  game.noiseEvent = function (pos, radius) {
    for (let i = 0; i < game.bots.length; i++) {
      const b = game.bots[i];
      if (!b.alive || b.state === 'combat') continue;
      const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
      if (d < radius) {
        b.lastSeen = pos.clone();
        b.lastSeenTime = game.time;
        b.alertPoint = pos.clone();
        if (b.state !== 'combat') b.state = 'alert';
      }
    }
  };
  game.randomNavPoint = function (from, minD, maxD) {
    const nav = game.world.nav;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = minD + Math.random() * (maxD - minD);
      const x = from.x + Math.cos(a) * r;
      const z = from.z + Math.sin(a) * r;
      if (x < -172 || x > 172 || z < -94 || z > 174) continue;
      if (!nav.isBlockedXY(x, z)) return { x: x, z: z };
    }
    return null;
  };

  /* ------------------------- 结算 ------------------------- */
  function endMatch(kind, title, sub) {
    if (game.state === 'result') return;
    if (DF.Meta && DF.Meta.lootOpen) DF.Meta.closeLoot();
    if (DF.Meta && DF.Meta.bagOpen) DF.Meta.closeBag();
    game.state = 'result';
    game.player.drop = null;
    document.getElementById('lock-tip').classList.add('hidden');
    DF.UI.showInteract(null);
    document.exitPointerLock && document.exitPointerLock();
    const p = game.player;
    // 结算背包：撤离成功入库，阵亡全部丢失
    const bagValue = DF.Inv.bagValue(DF.Inv.state.raid);
    const raidRes = DF.Meta.endRaid(kind === 'win');
    p.stats.loot = kind === 'win' ? bagValue : 0;
    const score = DF.calcScore({
      kills: p.stats.kills, damage: p.stats.damage, loot: p.stats.loot, extracted: kind === 'win'
    });
    setTimeout(() => {
      DF.UI.showResult({
        win: kind === 'win',
        tag: game.mode === 'br' ? '生存竞技 · 结算' : '烽火地带 · 结算',
        title: title,
        sub: sub,
        stats: [
          { k: '击杀', v: p.stats.kills },
          { k: '伤害', v: Math.round(p.stats.damage) },
          { k: '爆头', v: p.stats.headshots },
          { k: '命中率', v: (p.stats.shots ? Math.round(p.stats.hits / p.stats.shots * 100) : 0) + '%' },
          { k: '战利品', v: DF.UI.fmtMoney(p.stats.loot) },
          { k: '入库物品', v: (raidRes && raidRes.moved ? raidRes.moved : 0) + ' 件' },
          { k: '存活', v: DF.UI.fmtTime(game.time) }
        ],
        score: score
      });
    }, 200);
  }

  game.abandonMatch = function () {
    DF.Meta.endRaid(false);
    game.state = 'menu';
    document.getElementById('lock-tip').classList.add('hidden');
    DF.UI.showMenu();
  };
  game.startMatch = function (mode, loadout) { startMatch(mode, loadout); };
  game.toMenuCamera = function () { toMenuCamera(); };
  game.endMatch = function (kind, title, sub) { endMatch(kind, title, sub); };
  game.isVisibleToPlayer = function (bot) {
    const p = game.player;
    if (!p || !p.alive) return false;
    const dx = bot.pos.x - p.pos.x, dz = bot.pos.z - p.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 68) return false;
    const ang = Math.atan2(-dx, -dz);
    const diff = Math.abs(((ang - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    return diff < 0.7;
  };

  /* ------------------------- 指针锁定 ------------------------- */
  function requestLock() {
    if (game.metaOpen) return;
    if (document.pointerLockElement === canvas) return;
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => { });
  }
  game.requestLock = requestLock;
  game.interact = function () { interact(); };

  function bindEvents() {
    document.addEventListener('pointerlockchange', () => {
      locked = document.pointerLockElement === canvas;
      document.getElementById('lock-tip').classList.toggle('hidden', locked || game.state !== 'playing');
      if (!locked && game.state === 'playing' && game.time > 0.4 && !game.metaOpen) {
        pauseGame();
      }
    });
    document.addEventListener('pointerlockerror', () => {
      document.getElementById('lock-tip').classList.remove('hidden');
    });

    canvas.addEventListener('mousedown', (e) => {
      if (game.state !== 'playing') return;
      if (!locked) { requestLock(); return; }
      if (e.button === 0) { mouseFireDown = true; pendingFirePressed = true; }
      if (e.button === 2) input.ads = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouseFireDown = false;
      if (e.button === 2) input.ads = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => e.preventDefault(), { passive: false });

    document.addEventListener('mousemove', (e) => {
      if (!locked || game.state !== 'playing') return;
      const s = 0.0021 * (DF.UI.state.settings.sens || 1);
      game.player.yaw -= e.movementX * s;
      game.player.pitch -= e.movementY * s;
      game.player.pitch = Math.max(-1.5, Math.min(1.5, game.player.pitch));
      game.mouseDX += e.movementX;
      game.mouseDY += e.movementY;
    });

    document.addEventListener('keydown', (e) => {
      if (['Tab', 'Space', 'F1', 'F2', 'F3'].includes(e.code)) e.preventDefault();
      keys[e.code] = true;
      if (e.code === 'Escape') {
        if (game.state === 'playing' && locked) { document.exitPointerLock(); }
        return;
      }
      if (game.state !== 'playing') return;
      if (game.metaOpen) {
        if (e.code === 'KeyF' && DF.Meta.lootOpen) interact();
        return;
      }
      if (e.code === 'KeyR') game.player.reload();
      if (e.code === 'KeyF') interact();
      if (e.code === 'KeyH') game.player.useMed();
      if (e.code === 'KeyJ') game.player.usePlate();
      if (e.code === 'KeyG') game.player.throwGrenade();
      if (e.code === 'Digit1') game.player.switchWeapon(0);
      if (e.code === 'Digit2') game.player.switchWeapon(1);
      if (e.code === 'Tab') {
        if (game.scoreboardOpen) { DF.UI.toggleScoreboard(false); game.scoreboardOpen = false; }
        else { DF.UI.toggleScoreboard(true); game.scoreboardOpen = true; }
      }
    });
    document.addEventListener('keyup', (e) => {
      keys[e.code] = false;
      if (e.code === 'Tab' && game.scoreboardOpen) {
        DF.UI.toggleScoreboard(false);
        game.scoreboardOpen = false;
      }
    });
    window.addEventListener('blur', () => {
      mouseFireDown = false;
      input.ads = false;
      for (const k in keys) keys[k] = false;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.state === 'playing') pauseGame();
    });
  }

  function pauseGame() {
    if (game.state !== 'playing') return;
    game.state = 'paused';
    DF.UI.pauseStats();
    document.getElementById('lock-tip').classList.add('hidden');
    document.getElementById('pause').classList.remove('hidden');
    DF.UI.state.screen = 'pause';
    mouseFireDown = false;
    input.ads = false;
  }

  /* ------------------------- 主循环 ------------------------- */
  function readInput() {
    input.forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
    input.right = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    input.sprint = !!keys.ShiftLeft || !!keys.ShiftRight;
    input.crouch = !!keys.KeyC || !!keys.ControlLeft;
    input.jump = !!keys.Space;
    input.fire = mouseFireDown;
    input.firePressed = pendingFirePressed;
    input.lean = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0);
  }

  function update(dt) {
    const _t0 = performance.now();
    game.time += dt;
    game._pathBudget = 3;
    readInput();
    const _tA = performance.now();
    if ((!locked && !DEMO) || game.metaOpen) {
      input.fire = false;
      input.firePressed = false;
      input.ads = false;
      input.forward = 0; input.right = 0; input.sprint = false;
    }
    if (game.demoTimer > 0) updateDemo(dt);
    game.player.update(dt, input);
    pendingFirePressed = false;

    for (let i = 0; i < game.bots.length; i++) {
      const b = game.bots[i];
      if (!b.alive && b.deadTime > 45) {
        if (b.root.parent) b.root.parent.remove(b.root);
        continue;
      }
      // 远距离 LOD：80m 外降频更新，160m 外不参与渲染与阴影
      const bdx = b.pos.x - game.player.pos.x;
      const bdz = b.pos.z - game.player.pos.z;
      const bd2 = bdx * bdx + bdz * bdz;
      if (b.root.visible !== (bd2 < 220 * 220)) b.root.visible = bd2 < 220 * 220;
      if (bd2 > 6400 && (((game.frameCount | 0) + i) % 3) !== 0) continue;
      b.update(dt, game);
    }
    const _tB = performance.now();
    Effects.update(dt);
    updateGrenades(dt);
    updateZone(dt);
    updateExtraction(dt);
    updateInteract(dt);
    updateAirdrops(dt);
    simulateBR(dt);
    const _tC = performance.now();

    // 相机抖动
    if (game.shakeT > 0) {
      game.shakeT = Math.max(0, game.shakeT - dt * 3.2);
      const s = game.shakeT * 0.5;
      camera.position.x += (Math.random() - 0.5) * s * 0.06;
      camera.position.y += (Math.random() - 0.5) * s * 0.06;
      camera.rotation.z += (Math.random() - 0.5) * s * 0.02;
    }
    // 水面与云层动画
    if (game.world) {
      const wm = game.world.mats.waterN;
      if (wm) { wm.offset.x += dt * 0.0045; wm.offset.y += dt * 0.0022; }
      const cl = game.world.mats.clouds;
      if (cl) cl.rotation.y += dt * 0.0035;
    }
    // 高空时拉远雾距，保证跳伞视野
    const alt = Math.max(0, game.player.pos.y);
    scene.fog.near = 200 + alt * 1.8;
    scene.fog.far = 520 + alt * 5.0;
    // 阴影跟随（每 2 帧刷新一次阴影贴图，开销减半）
    sun.position.set(game.player.pos.x + 65, 92, game.player.pos.z + 48);
    sunTarget.position.set(game.player.pos.x, 0, game.player.pos.z);
    game.shadowTick = (game.shadowTick || 0) + 1;
    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = (game.shadowTick % 2 === 0);
    }

    // 视角回正（未操作鼠标时）
    game.mouseDX *= Math.pow(0.0015, dt);
    game.mouseDY *= Math.pow(0.0015, dt);

    const _tD = performance.now();
    // HUD 30Hz 刷新，减少 DOM / 小地图开销
    game.uiAcc = (game.uiAcc || 0) + dt;
    if (game.uiAcc >= 0.033) {
      game.uiAcc = 0;
      DF.UI.updateHUD(game.player, game);
    }
    const _tE = performance.now();
    game._prof = {
      player: +(_tA - _t0).toFixed(1),
      bots: +(_tB - _tA).toFixed(1),
      world: +(_tC - _tB).toFixed(1),
      pre: +(_tD - _tC).toFixed(1),
      ui: +(_tE - _tD).toFixed(1),
      all: +(_tE - _t0).toFixed(1)
    };

    if (game.state === 'dying') {
      // 死亡镜头下沉
      camera.position.y = Math.max(0.4, camera.position.y - dt * 1.6);
    }
  }

  function updateDemo(dt) {
    game.demoTimer -= dt;
    let best = null, bd = 1e9;
    game.bots.forEach(b => {
      if (!b.alive) return;
      const d = Math.hypot(b.pos.x - game.player.pos.x, b.pos.z - game.player.pos.z);
      if (d < bd) { bd = d; best = b; }
    });
    if (best) {
      const dx = best.pos.x - game.player.pos.x;
      const dz = best.pos.z - game.player.pos.z;
      const dy = (best.pos.y + 1.15) - (game.player.pos.y + game.player.eyeHeight);
      game.player.yaw = Math.atan2(-dx, -dz);
      game.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      pendingFirePressed = true;
      mouseFireDown = true;
      input.ads = bd > 8;
      keys.KeyW = bd > 20;
    } else {
      mouseFireDown = false;
    }
    if (game.demoTimer <= 0) { mouseFireDown = false; keys.KeyW = false; }
  }

  function updateAirdrops(dt) {
    if (game.mode !== 'br') return;
    game.nextAirdrop -= dt;
    if (game.nextAirdrop <= 0 && game.airdrops.length < 2) {
      game.nextAirdrop = 95;
      spawnAirdrop();
    }
  }

  function simulateBR(dt) {
    if (game.mode !== 'br') return;
    game.simKillTimer -= dt;
    if (game.simKillTimer > 0) return;
    game.simKillTimer = 26 + Math.random() * 18;
    const alive = game.bots.filter(b => b.alive);
    if (alive.length < 6 || alive.length >= game.bots.length) return;
    // 模拟远处交火：随机淘汰一名远离玩家的 AI
    let pick = null, bd = 0;
    alive.forEach(b => {
      const d = Math.hypot(b.pos.x - game.player.pos.x, b.pos.z - game.player.pos.z);
      if (d > bd && d > 45) { bd = d; pick = b; }
    });
    if (!pick) return;
    const others = alive.filter(b => b !== pick);
    const killer = others[Math.floor(Math.random() * others.length)];
    pick.alive = false;
    pick.state = 'dead';
    pick.root.rotation.x = -Math.PI * 0.48;
    pick.root.position.y = -0.3;
    if (pick.barBg) pick.barBg.visible = false;
    if (pick.barFg) pick.barFg.visible = false;
    DF.UI.addKillFeed(killer ? killer.name : '未知', pick.name, killer ? killer.weapon.name : '', false, false);
    if (game.aliveCount() <= 1 && game.player.alive) endMatch('win', '最后生还', '你是零号大坝唯一的幸存者');
  }

  function render() {
    if (game.state === 'menu' && renderer.shadowMap.enabled) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = ((game.frameCount | 0) % 3 === 0);
    }
    renderer.clear();
    renderer.render(scene, camera);
    if (game.state === 'playing' || game.state === 'paused' || game.state === 'dying') {
      renderer.clearDepth();
      renderer.render(viewScene, viewCamera);
    }
  }

  /* 动态分辨率：帧率不足时自动降低渲染像素比，保证操作手感 */
  const dynRes = { acc: 0, n: 0, timer: 0, base: Math.min(1.25, window.devicePixelRatio || 1), min: 0.62, max: 1.25 };

  /* 画质预设：流畅 / 均衡 / 高清 */
  game.setQuality = function (q) {
    game.quality = q;
    if (!renderer) return;
    if (q === 'low') {
      renderer.shadowMap.enabled = false;
      dynRes.base = 0.85; dynRes.min = 0.6;
    } else if (q === 'mid') {
      renderer.shadowMap.enabled = true;
      dynRes.base = 1.0; dynRes.min = 0.68;
      if (sun) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    } else {
      renderer.shadowMap.enabled = true;
      dynRes.base = Math.min(1.25, window.devicePixelRatio || 1); dynRes.min = 0.7;
      if (sun) { sun.shadow.mapSize.set(2048, 2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    }
    renderer.setPixelRatio(Math.min(dynRes.base, Math.max(dynRes.min, renderer.getPixelRatio())));
    renderer.shadowMap.needsUpdate = true;
    try { localStorage.setItem('df_quality', q); } catch (e) { }
  };
  function updateDynamicResolution(dt) {
    if (PARAMS.get('fast') || PARAMS.get('sim')) return;
    dynRes.timer += dt; dynRes.acc += 1 / Math.max(0.001, dt); dynRes.n++;
    if (dynRes.timer < 1.4) return;
    const fps = dynRes.acc / Math.max(1, dynRes.n);
    dynRes.timer = 0; dynRes.acc = 0; dynRes.n = 0;
    let pr = renderer.getPixelRatio();
    if (fps < 46 && pr > dynRes.min) {
      pr = Math.max(dynRes.min, pr - 0.12);
      renderer.setPixelRatio(pr);
    } else if (fps > 57 && pr < dynRes.base) {
      pr = Math.min(dynRes.base, pr + 0.06);
      renderer.setPixelRatio(pr);
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    try {
      const now = performance.now();
      let dt = (now - clock.last) / 1000;
      clock.last = now;
      if (!isFinite(dt) || dt < 0) dt = 0.016;
      dt = Math.min(dt, 0.05);
      game.dt = dt;
      game.fps = game.fps * 0.92 + (1 / Math.max(0.001, dt)) * 0.08;

      if (game.state === 'playing' || game.state === 'dying') update(dt);
      else if (game.state === 'menu') updateMenuCamera(dt);
      if (game.state === 'playing' || game.state === 'menu') updateDynamicResolution(dt);

      if (game.player && game.player.viewGroup && game.state === 'menu') {
        game.player.viewGroup.visible = false;
      }
      render();

      game.frameCount = (game.frameCount || 0) + 1;
      if (game.frameCount % 5 === 0) {
        diag('state=' + game.state + ' t=' + game.time.toFixed(2) + ' demo=' + (game.demoTimer||0).toFixed(1) + ' shots=' + (game.player?game.player.stats.shots:0) + ' fire=' + input.fire + ' ammo=' + (game.player&&game.player.weapon?game.player.weapon.ammo:-1) + ' locked=' + locked + ' f=' + game.frameCount + ' err=' + window.__DFERRORS.length +
          (window.__DFERRORS.length ? ' :: ' + window.__DFERRORS.join(' | ') : ''));
      }
    } catch (e) {
      window.__DFERRORS.push('ANIM: ' + (e && e.message) + ' @ ' + (e && e.stack ? String(e.stack).split('\n')[1] : ''));
      diag('ANIM ERR: ' + (e && e.message) + ' :: ' + (e && e.stack ? e.stack : ''));
      game.state = 'error';
    }
  }

  /* ------------------------- 启动 ------------------------- */
  function boot() {
    const step = document.getElementById('load-step');
    const dbg = document.getElementById('diag');
    if (dbg && !PARAMS.get('debug') && !PARAMS.get('sim') && !PARAMS.get('demo') && !PARAMS.get('fast')) {
      dbg.style.display = 'none';
    }
    try {
      init();
    } catch (e) {
      window.__DFERRORS.push('INIT: ' + (e && e.message));
      if (step) step.textContent = '初始化失败: ' + (e && e.message);
      console.error(e);
      return;
    }
    // 纯逻辑仿真（不渲染，用于自动化验证）
    if (PARAMS.get('sim')) {
      setTimeout(() => {
        try {
          document.getElementById('menu').classList.add('hidden');
          game.startMatch(PARAMS.get('mode') || 'extract', DF.UI.state.loadout);
          const yaw = game.player.yaw;
          for (let i = 0; i < 5; i++) {
            const b = game.bots[i];
            if (!b) continue;
            const a = yaw + (i - 2) * 0.09;
            b.spawn(game.player.pos.x - Math.sin(a) * (10 + i * 3), game.player.pos.z - Math.cos(a) * (10 + i * 3));
            b.skillTier = 0;
          }
          const SC = PARAMS.get('sc') || 'combat';
          if (SC === 'scope') {
            const pl = game.player;
            const awm = DF.WEAPONS.awm;
            const att = DF.defaultAttachments(awm);
            att.optic = 'scope8'; att.muzzle = 'suppressor'; att.stock = 'tactical';
            pl.slots[0] = { def: awm, att: att, stats: DF.computeStats(awm, att), ammo: 5, reserve: 30 };
            pl.cur = 0;
            pl.rebuildView();
            input.ads = true;
            mouseFireDown = false;
            game.bots.forEach(b => b.pos.set(-92, 0, -92));
            for (let i = 0; i < 90; i++) { pl.health = 100; update(0.016); }
          }
          const steps = parseInt(PARAMS.get('sim'), 10) || 300;
          const p = game.player;
          if (SC === 'extract') {
            // 战利品交互
            const l = game.loot[0];
            p.pos.set(l.x + 1.0, 0, l.z + 1.0);
            update(0.016);
            const medsBefore = p.meds;
            interact();
            const opened = game.loot[0].opened;
            // 传送至撤离点
            game.bots.forEach(b => b.pos.set(-92, 0, -92));
            game.time = 56;
            p.pos.set(game.extraction[0].x, 0, game.extraction[0].z);
            p.health = 100;
            for (let i = 0; i < steps; i++) {
              p.health = Math.max(p.health, 90);
              p.pos.set(game.extraction[0].x, 0, game.extraction[0].z);
              update(0.016);
            }
            const rb = document.createElement('div');
            rb.style.cssText = 'position:fixed;left:0;top:26px;right:0;background:#14532d;color:#d7ffe4;font:12px monospace;padding:6px 10px;z-index:99999;white-space:pre-wrap';
            rb.textContent = 'EXTRACT state=' + game.state + ' lootOpened=' + opened + ' meds=' + p.meds + ' (before ' + medsBefore + ')' +
              ' lootValue=' + p.stats.loot + ' prog=' + (game._extractionProgress || 0).toFixed(2) +
              ' extracted=' + p.extracted + ' t=' + game.time.toFixed(1) + ' err=' + window.__DFERRORS.length;
            document.body.appendChild(rb);
          } else if (SC === 'br') {
            p.drop = null;
            p.pos.set(0, 0, 6);
            p.health = 100;
            for (let i = 0; i < steps; i++) {
              p.health = 100;
              update(0.016);
              if (game.state !== 'playing') break;
            }
            diag('BR t=' + game.time.toFixed(1) + ' state=' + game.state + ' radius=' + game.zone.radius.toFixed(1) +
              ' phase=' + game.zone.phase + ' alive=' + game.aliveCount() + ' drops=' + game.airdrops.length +
              ' botStates=' + game.bots.slice(0, 6).map(b => b.alive ? b.state[0] : '-' ).join('') +
              ' err=' + window.__DFERRORS.length + (window.__DFERRORS.length ? ' :: ' + window.__DFERRORS[0] : ''));
          } else {
            game.demoTimer = 9999;
            for (let i = 0; i < steps; i++) update(0.016);
            const alive = game.bots.filter(b => b.alive).length;
            diag('SIM ok t=' + game.time.toFixed(1) + ' shots=' + p.stats.shots + ' hits=' + p.stats.hits +
              ' dmg=' + Math.round(p.stats.damage) + ' kills=' + p.stats.kills + ' botsAlive=' + alive +
              ' hp=' + Math.round(p.health) + ' ammo=' + p.weapon.ammo + ' states=' +
              game.bots.slice(0, 5).map(b => b.state + (b.alive ? '' : '✝')).join(',') +
              ' err=' + window.__DFERRORS.length);
          }
        } catch (e) {
          const d = document.createElement('div');
          d.style.cssText = 'position:fixed;left:0;top:0;right:0;background:#8b1a12;color:#fff;font:12px monospace;padding:8px;z-index:99999;white-space:pre-wrap';
          d.textContent = 'SIM ERR: ' + e.message + ' | ' + (e.stack || '').split('\n').slice(0, 4).join(' <- ');
          document.body.appendChild(d);
        }
      }, 700);
    }
    // 自动化测试入口
    const params = PARAMS;
    if (params.get('screen') === 'loadout') {
      setTimeout(() => { document.getElementById('menu').classList.add('hidden'); DF.UI.openLoadout(true); }, 400);
    }
    if (params.get('click')) {
      setTimeout(() => { try { document.getElementById('btn-start').click(); } catch (e) { diag('CLICK ERR ' + e.message); } }, 900);
    }
    if (params.get('auto')) {
      const mode = params.get('mode') || 'br';
      setTimeout(() => {
        try {
          document.getElementById('menu').classList.add('hidden');
          game.startMatch(mode, DF.UI.state.loadout);
          if (PARAMS.get('pause')) { setTimeout(() => pauseGame(), 1500); }
          if (PARAMS.get('tab')) { setTimeout(() => { DF.UI.toggleScoreboard(true); }, 1500); }
          if (DEMO) {
            setTimeout(() => {
              // 在玩家正前方布置测试目标
              const yaw = game.player.yaw;
              [0, -0.16, 0.16, 0.32].forEach((off, i) => {
                const b = game.bots[i];
                if (!b) return;
                const a = yaw + off;
                b.spawn(game.player.pos.x - Math.sin(a) * (11 + i * 4), game.player.pos.z - Math.cos(a) * (11 + i * 4));
                b.skillTier = 0;
              });
              game.demoTimer = 8;
              DF.UI.toast('DEMO: 自动交战测试', 3000);
            }, 600);
          }
        } catch (e) {
          window.__DFERRORS.push('AUTO: ' + (e && e.message));
          diag('AUTO ERR: ' + (e && e.message) + ' :: ' + (e && e.stack ? e.stack : ''));
        }
      }, 900);
    }
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
