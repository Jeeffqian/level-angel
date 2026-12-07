/* =========================================================
   DELTA FORCE : ZERO DAM  —  场景 / 碰撞 / 导航
   ========================================================= */
window.DF = window.DF || {};

DF.World = (function () {
  const colliders = [];   // AABB
  const blockers = [];    // 射线检测网格
  const state = {};

  /* --------------------- 程序化贴图 --------------------- */
  function cv(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }
  function finish(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat || 1, repeat || 1);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    return t;
  }
  function grain(ctx, w, h, n, alpha, dark) {
    for (let i = 0; i < n; i++) {
      const s = 1 + Math.random() * 3;
      ctx.fillStyle = (Math.random() < 0.5 ? 'rgba(0,0,0,' : 'rgba(255,255,255,') + (alpha * Math.random()).toFixed(3) + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  }

  function texGround() {
    const c = cv(512), x = c.getContext('2d');
    x.fillStyle = '#6b6450';
    x.fillRect(0, 0, 512, 512);
    // 大块土色变化
    for (let i = 0; i < 70; i++) {
      const g = 92 + Math.random() * 42;
      x.fillStyle = 'rgba(' + g + ',' + (g - 7) + ',' + (g - 26) + ',0.26)';
      x.beginPath();
      x.ellipse(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 60, 8 + Math.random() * 34, Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
    // 苔草斑块
    for (let i = 0; i < 46; i++) {
      x.fillStyle = 'rgba(' + (58 + Math.random() * 18) + ',' + (68 + Math.random() * 22) + ',' + (40 + Math.random() * 14) + ',' + (0.16 + Math.random() * 0.26).toFixed(2) + ')';
      x.beginPath();
      x.ellipse(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 40, 6 + Math.random() * 24, Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
    // 深色湿土/车辙
    for (let i = 0; i < 26; i++) {
      x.fillStyle = 'rgba(48,44,36,' + (0.1 + Math.random() * 0.22).toFixed(2) + ')';
      x.beginPath();
      x.ellipse(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 26, 4 + Math.random() * 12, Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
    // 碎石
    for (let i = 0; i < 420; i++) {
      const g = 120 + Math.random() * 70;
      x.fillStyle = 'rgba(' + g + ',' + (g - 4) + ',' + (g - 14) + ',' + (0.25 + Math.random() * 0.45).toFixed(2) + ')';
      const s2 = 1 + Math.random() * 3;
      x.fillRect(Math.random() * 512, Math.random() * 512, s2, s2);
    }
    grain(x, 512, 512, 7000, 0.18);
    return finish(c, 34);
  }

  function texConcrete() {
    const c = cv(512), x = c.getContext('2d');
    x.fillStyle = '#9d9a90';
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 34; i++) {
      const g = 132 + Math.random() * 44;
      x.fillStyle = 'rgba(' + g + ',' + g + ',' + (g - 6) + ',0.10)';
      x.fillRect(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 44, 8 + Math.random() * 34);
    }
    // 模板缝
    x.strokeStyle = 'rgba(90,88,82,0.45)';
    x.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      x.beginPath(); x.moveTo(0, i * 128); x.lineTo(512, i * 128); x.stroke();
      x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.stroke();
    }
    // 污渍
    for (let i = 0; i < 24; i++) {
      x.fillStyle = 'rgba(70,68,60,' + (0.05 + Math.random() * 0.1) + ')';
      x.beginPath();
      x.ellipse(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 18, 20 + Math.random() * 60, 0, 0, Math.PI * 2);
      x.fill();
    }
    grain(x, 512, 512, 4000, 0.12);
    return finish(c, 5);
  }

  function texCorrugated() {
    const c = cv(256), x = c.getContext('2d');
    x.fillStyle = '#8f9499';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 16) {
      const g = x.createLinearGradient(i, 0, i + 16, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.20)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.02)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0.05)');
      x.fillStyle = g;
      x.fillRect(i, 0, 16, 256);
    }
    for (let i = 0; i < 30; i++) {
      x.fillStyle = 'rgba(120,72,40,' + (0.05 + Math.random() * 0.22) + ')';
      x.beginPath();
      x.ellipse(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 14, 4 + Math.random() * 22, 0, 0, Math.PI * 2);
      x.fill();
    }
    grain(x, 256, 256, 2000, 0.14);
    return finish(c, 3);
  }

  function texContainer() {
    const c = cv(256), x = c.getContext('2d');
    x.fillStyle = '#dfe2e4';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 24) {
      const g = x.createLinearGradient(i, 0, i + 24, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.30)');
      g.addColorStop(0.2, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.10)');
      g.addColorStop(1, 'rgba(0,0,0,0.32)');
      x.fillStyle = g;
      x.fillRect(i, 0, 24, 256);
    }
    x.fillStyle = 'rgba(0,0,0,0.10)';
    x.fillRect(0, 0, 256, 10);
    x.fillRect(0, 246, 256, 10);
    // 锈迹与编号
    for (let i = 0; i < 26; i++) {
      x.fillStyle = 'rgba(110,64,32,' + (0.06 + Math.random() * 0.3) + ')';
      x.beginPath();
      x.ellipse(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 8, 5 + Math.random() * 18, 0, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = 'rgba(30,32,34,0.55)';
    x.font = 'bold 18px monospace';
    x.fillText('DF-' + (1000 + Math.floor(Math.random() * 8999)), 20, 60);
    grain(x, 256, 256, 1600, 0.12);
    return finish(c, 2);
  }

  function texAsphalt() {
    const c = cv(256), x = c.getContext('2d');
    x.fillStyle = '#4a4b4a';
    x.fillRect(0, 0, 256, 256);
    grain(x, 256, 256, 9000, 0.2);
    for (let i = 0; i < 14; i++) {
      x.strokeStyle = 'rgba(30,30,30,0.5)';
      x.lineWidth = 1 + Math.random() * 2;
      x.beginPath();
      x.moveTo(Math.random() * 256, Math.random() * 256);
      x.lineTo(Math.random() * 256, Math.random() * 256);
      x.stroke();
    }
    return finish(c, 8);
  }

  function texWood() {
    const c = cv(256), x = c.getContext('2d');
    x.fillStyle = '#9a7a4e';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 32) {
      x.fillStyle = 'rgba(0,0,0,0.14)';
      x.fillRect(0, i, 256, 2);
      for (let j = 0; j < 30; j++) {
        x.strokeStyle = 'rgba(90,62,32,' + (0.05 + Math.random() * 0.14) + ')';
        x.beginPath();
        x.moveTo(0, i + Math.random() * 30);
        x.bezierCurveTo(80, i + Math.random() * 30, 170, i + Math.random() * 30, 256, i + Math.random() * 30);
        x.stroke();
      }
    }
    grain(x, 256, 256, 1500, 0.14);
    return finish(c, 2);
  }

  function texFence() {
    const c = cv(64), x = c.getContext('2d');
    x.clearRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(190,196,200,0.85)';
    x.lineWidth = 1.6;
    for (let i = -64; i < 128; i += 12) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke();
      x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke();
    }
    return finish(c, 6);
  }

  function texStripe() {
    const c = cv(64), x = c.getContext('2d');
    x.fillStyle = '#d8b23c';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#1d1f22';
    for (let i = -64; i < 128; i += 32) {
      x.beginPath();
      x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 + 64, 64); x.lineTo(i + 64, 64);
      x.closePath(); x.fill();
    }
    return finish(c, 1);
  }

  /* --------------------- 材质 --------------------- */
  let MAT = {};
  function lin(hex) { const c = new THREE.Color(hex); c.convertSRGBToLinear(); return c; }

  /* 用贴图亮度梯度生成法线贴图（提升表面细节） */
  function normalFrom(tex, strength) {
    const img = tex.image;
    const w = img.width, h = img.height;
    const src = img.getContext('2d').getImageData(0, 0, w, h).data;
    const lum = new Float32Array(w * h);
    for (let i = 0, n = w * h; i < n; i++) {
      lum[i] = (src[i * 4] * 0.299 + src[i * 4 + 1] * 0.587 + src[i * 4 + 2] * 0.114) / 255;
    }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const out = ctx.createImageData(w, h);
    const d = out.data;
    const k = (strength || 2) * 6;
    for (let y = 0; y < h; y++) {
      const yu = ((y - 1 + h) % h) * w, yd = ((y + 1) % h) * w, yc = y * w;
      for (let x = 0; x < w; x++) {
        const xl = (x - 1 + w) % w, xr = (x + 1) % w;
        const nx = (lum[yc + xl] - lum[yc + xr]) * k;
        const ny = (lum[yu + x] - lum[yd + x]) * k;
        const len = Math.sqrt(nx * nx + ny * ny + 1);
        const i = (yc + x) * 4;
        d[i] = (nx / len * 0.5 + 0.5) * 255;
        d[i + 1] = (ny / len * 0.5 + 0.5) * 255;
        d[i + 2] = (1 / len * 0.5 + 0.5) * 255;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.copy(tex.repeat);
    t.anisotropy = 4;
    return t;
  }

  function texStain() {
    const c = cv(128), x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 9; i++) {
      const g = x.createRadialGradient(64 + (Math.random() - 0.5) * 30, 64 + (Math.random() - 0.5) * 30, 2, 64, 64, 30 + Math.random() * 30);
      g.addColorStop(0, 'rgba(20,18,15,' + (0.22 + Math.random() * 0.22).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(20,18,15,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function texGrassBlade() {
    const c = cv(128), x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) {
      const bx = 8 + Math.random() * 112;
      const bh = 52 + Math.random() * 72;
      const w = 2.2 + Math.random() * 2.6;
      const lean = (Math.random() - 0.5) * 34;
      const g = 74 + Math.random() * 46;
      const col = 'rgba(' + Math.round(g * 0.62) + ',' + Math.round(g) + ',' + Math.round(g * 0.36) + ',' + (0.75 + Math.random() * 0.25).toFixed(2) + ')';
      x.fillStyle = col;
      x.beginPath();
      x.moveTo(bx - w / 2, 128);
      x.quadraticCurveTo(bx - w / 2 + lean * 0.4, 128 - bh * 0.55, bx + lean, 128 - bh);
      x.quadraticCurveTo(bx + w / 2 + lean * 0.4, 128 - bh * 0.55, bx + w / 2, 128);
      x.closePath();
      x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function texFoliage() {
    const c = cv(128), x = c.getContext('2d');
    x.fillStyle = '#8f9c84';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1100; i++) {
      const g = 78 + Math.random() * 88;
      x.fillStyle = 'rgba(' + Math.round(g * 0.8) + ',' + Math.round(g) + ',' + Math.round(g * 0.58) + ',' + (0.25 + Math.random() * 0.55).toFixed(2) + ')';
      const s2 = 1 + Math.random() * 3.4;
      x.beginPath();
      x.ellipse(Math.random() * 128, Math.random() * 128, s2, s2 * 0.66, Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
    // 针叶暗纹
    x.strokeStyle = 'rgba(30,44,26,0.35)';
    for (let i = 0; i < 140; i++) {
      x.lineWidth = 0.8 + Math.random();
      x.beginPath();
      const bxp = Math.random() * 128, byp = Math.random() * 128;
      x.moveTo(bxp, byp);
      x.lineTo(bxp + (Math.random() - 0.5) * 14, byp + 4 + Math.random() * 8);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function texMacro() {
    const c = cv(256), x = c.getContext('2d');
    x.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 34; i++) {
      const px = Math.random() * 256, py = Math.random() * 256;
      const r = 20 + Math.random() * 60;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(58,50,38,0.42)');
      g.addColorStop(1, 'rgba(58,50,38,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 22; i++) {
      const px = Math.random() * 256, py = Math.random() * 256;
      const r = 16 + Math.random() * 46;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(196,186,158,0.30)');
      g.addColorStop(1, 'rgba(196,186,158,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 2.2);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function texRipple() {
    const c = cv(256), x = c.getContext('2d');
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      const g = 110 + Math.random() * 70;
      x.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',0.5)';
      x.lineWidth = 1 + Math.random() * 2.5;
      x.beginPath();
      const y0 = Math.random() * 256;
      x.moveTo(0, y0);
      for (let px = 0; px <= 256; px += 32) {
        x.lineTo(px, y0 + Math.sin(px * 0.05 + i) * 4);
      }
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(26, 14);
    return t;
  }

  function buildMaterials() {
    // 混凝土
    const conc = texConcrete();
    const concN = normalFrom(conc, 1.1);
    MAT.concrete = new THREE.MeshStandardMaterial({
      map: conc, normalMap: concN, normalScale: new THREE.Vector2(0.9, 0.9),
      color: 0xb9b6ac, roughness: 0.93, metalness: 0.04
    });
    MAT.concreteDark = new THREE.MeshStandardMaterial({
      map: conc, normalMap: concN, normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0x8a8880, roughness: 0.95, metalness: 0.03
    });
    // 波纹钢
    const corr = texCorrugated();
    const corrN = normalFrom(corr, 3.4);
    MAT.corrugated = new THREE.MeshStandardMaterial({
      map: corr, normalMap: corrN, normalScale: new THREE.Vector2(1.1, 1.1),
      color: 0xa9b1b7, roughness: 0.62, metalness: 0.45
    });
    MAT.corrugatedDark = new THREE.MeshStandardMaterial({
      map: corr, normalMap: corrN, normalScale: new THREE.Vector2(0.9, 0.9),
      color: 0x848c92, roughness: 0.7, metalness: 0.42
    });
    // 沥青
    const asp = texAsphalt();
    asp.repeat.set(1, 1);
    const aspN = normalFrom(asp, 1.6);
    MAT.asphalt = new THREE.MeshStandardMaterial({
      map: asp, normalMap: aspN, normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0x807c74, roughness: 0.94, metalness: 0.03
    });
    // 木材
    const wood = texWood();
    const woodN = normalFrom(wood, 2.0);
    MAT.wood = new THREE.MeshStandardMaterial({
      map: wood, normalMap: woodN, normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.88, metalness: 0.02
    });
    MAT.woodDark = new THREE.MeshStandardMaterial({
      map: wood, normalMap: woodN, color: 0x6f5f45, roughness: 0.9, metalness: 0.03
    });
    // 地面
    const gtex = texGround();
    gtex.repeat.set(96, 96);
    MAT.dirt = new THREE.MeshStandardMaterial({
      map: gtex, normalMap: normalFrom(gtex, 2.0), normalScale: new THREE.Vector2(1.0, 1.0),
      color: 0x6b6656, roughness: 0.98, metalness: 0.0
    });
    // 金属
    MAT.metal = new THREE.MeshStandardMaterial({ color: 0x555b60, roughness: 0.5, metalness: 0.8 });
    MAT.metalDark = new THREE.MeshStandardMaterial({ color: 0x2e3336, roughness: 0.56, metalness: 0.75 });
    MAT.rust = new THREE.MeshStandardMaterial({ color: 0x7a4a2c, roughness: 0.92, metalness: 0.3 });
    MAT.rustDark = new THREE.MeshStandardMaterial({ color: 0x5c3826, roughness: 0.94, metalness: 0.25 });
    MAT.drumBlue = new THREE.MeshStandardMaterial({ color: 0x2f5570, roughness: 0.66, metalness: 0.55 });
    MAT.drumOlive = new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: 0.7, metalness: 0.45 });
    MAT.drumRed = new THREE.MeshStandardMaterial({ color: 0x7a3026, roughness: 0.7, metalness: 0.45 });
    MAT.sandbag = new THREE.MeshStandardMaterial({ color: 0x8b805f, roughness: 0.98, metalness: 0.0 });
    MAT.fence = new THREE.MeshStandardMaterial({ map: texFence(), transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.4, depthWrite: false });
    MAT.stripe = new THREE.MeshStandardMaterial({ map: texStripe(), roughness: 0.85, metalness: 0.1 });
    MAT.rubber = new THREE.MeshStandardMaterial({ color: 0x1b1c1c, roughness: 0.96, metalness: 0.02 });
    // 水面
    const rip = texRipple();
    MAT.water = new THREE.MeshStandardMaterial({
      color: 0x1d3841, normalMap: normalFrom(rip, 2.6), normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.1, metalness: 0.35, transparent: true, opacity: 0.95, envMapIntensity: 0.9
    });
    MAT.waterN = MAT.water.normalMap;
    MAT.grass = new THREE.MeshStandardMaterial({ color: 0x55603c, roughness: 0.98 });
    MAT.rock = new THREE.MeshStandardMaterial({ color: 0x6d6a5c, roughness: 0.96, metalness: 0.02, flatShading: true });
    MAT.trunk = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.95 });
    const foli = texFoliage();
    MAT.leaf = new THREE.MeshStandardMaterial({ map: foli, normalMap: normalFrom(foli, 2.2), color: 0x3d5232, roughness: 0.95 });
    MAT.leafDark = new THREE.MeshStandardMaterial({ map: foli, normalMap: MAT.leaf.normalMap, color: 0x2f4227, roughness: 0.96 });
    MAT.glassDark = new THREE.MeshStandardMaterial({ color: 0x4b6a78, roughness: 0.08, metalness: 0.85, transparent: true, opacity: 0.55 });
    // 集装箱
    const cont = texContainer();
    const contN = normalFrom(cont, 1.5);
    MAT.container = [];
    const tints = [0xb8402f, 0x2f5f8a, 0x3f6b4a, 0x8a7238, 0x6b6f74];
    for (let i = 0; i < tints.length; i++) {
      MAT.container.push(new THREE.MeshStandardMaterial({
        map: cont, normalMap: contN, normalScale: new THREE.Vector2(0.85, 0.85),
        color: tints[i], roughness: 0.6, metalness: 0.48
      }));
    }
    MAT.lamp = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd88a, emissiveIntensity: 2.2 });
    MAT.decal = new THREE.MeshBasicMaterial({ map: texStain(), transparent: true, opacity: 0.55, depthWrite: false });
    MAT.grassBlade = new THREE.MeshStandardMaterial({
      map: texGrassBlade(), transparent: false, alphaTest: 0.42, side: THREE.DoubleSide,
      roughness: 1.0, metalness: 0.0, color: 0xcfd4bd
    });
    // three r128 不会自动做 sRGB→Linear 转换，这里统一处理，保证深色材质正确
    Object.keys(MAT).forEach(k => {
      const m = MAT[k];
      if (Array.isArray(m)) {
        m.forEach(mm => { if (mm.color) mm.color.convertSRGBToLinear(); if (mm.emissive) mm.emissive.convertSRGBToLinear(); });
      } else if (m && m.isMaterial) {
        if (m.color) m.color.convertSRGBToLinear();
        if (m.emissive) m.emissive.convertSRGBToLinear();
      }
    });
  }

  /* --------------------- 构建工具 --------------------- */
  /* 把一组网格按材质烘焙成少量 mesh，控制绘制批次 */
  function bakeGroup(group) {
    const meshes = group.children.filter(c => c.isMesh);
    if (meshes.length < 2) return group;
    const byMat = new Map();
    meshes.forEach(m => {
      m.updateMatrix();
      const arr = byMat.get(m.material) || [];
      arr.push(m);
      byMat.set(m.material, arr);
    });
    byMat.forEach((list, mat) => {
      if (list.length < 2) return;
      const geos = list.map(m => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrix);
        return g;
      });
      const merged = mergeGeos(geos);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      list.forEach(m => group.remove(m));
    });
    return group;
  }

  /* 结构用倒角盒：让混凝土/钢板边缘有高光 */
  const _solidGeo = Object.create(null);
  function solidGeo(w, h, d) {
    const k = w.toFixed(2) + '_' + h.toFixed(2) + '_' + d.toFixed(2);
    if (_solidGeo[k]) return _solidGeo[k];
    const mn = Math.min(w, h, d);
    let g;
    if (mn > 0.55) {
      const r = Math.min(0.045, mn * 0.1);
      g = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
      const pos = g.attributes.position;
      const hx = Math.max(0, w / 2 - r), hy = Math.max(0, h / 2 - r), hz = Math.max(0, d / 2 - r);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const cx = Math.max(-hx, Math.min(hx, vx));
        const cy = Math.max(-hy, Math.min(hy, vy));
        const cz = Math.max(-hz, Math.min(hz, vz));
        let dx = vx - cx, dy = vy - cy, dz = vz - cz;
        const len = Math.hypot(dx, dy, dz);
        if (len > 1e-9) { dx = dx / len * r; dy = dy / len * r; dz = dz / len * r; }
        pos.setXYZ(i, cx + dx, cy + dy, cz + dz);
      }
      g.computeVertexNormals();
    } else {
      g = new THREE.BoxGeometry(w, h, d);
    }
    _solidGeo[k] = g;
    return g;
  }

  function addSolid(cx, cy, cz, w, h, d, mat, opt) {
    opt = opt || {};
    const mesh = new THREE.Mesh(solidGeo(w, h, d), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = opt.shadow !== false;
    mesh.receiveShadow = true;
    if (opt.rotY) mesh.rotation.y = opt.rotY;
    state.root.add(mesh);
    if (opt.collider !== false) {
      colliders.push({
        minX: cx - w / 2, maxX: cx + w / 2,
        minY: cy - h / 2, maxY: cy + h / 2,
        minZ: cz - d / 2, maxZ: cz + d / 2
      });
    }
    if (opt.blocker !== false) blockers.push(mesh);
    return mesh;
  }

  function wallX(x1, x2, z, h, thick, gaps, mat) {
    const segs = [];
    let cur = Math.min(x1, x2);
    const end = Math.max(x1, x2);
    const gs = (gaps || []).slice().sort((a, b) => a[0] - b[0]);
    for (const g of gs) {
      if (g[0] > cur) segs.push([cur, g[0]]);
      cur = Math.max(cur, g[1]);
    }
    if (cur < end) segs.push([cur, end]);
    segs.forEach(s => addSolid((s[0] + s[1]) / 2, h / 2, z, s[1] - s[0], h, thick, mat));
    gs.forEach(g => {
      if (h > 3.2) addSolid((g[0] + g[1]) / 2, (3.2 + h) / 2, z, g[1] - g[0], h - 3.2, thick, mat);
    });
  }
  function wallZ(z1, z2, x, h, thick, gaps, mat) {
    const segs = [];
    let cur = Math.min(z1, z2);
    const end = Math.max(z1, z2);
    const gs = (gaps || []).slice().sort((a, b) => a[0] - b[0]);
    for (const g of gs) {
      if (g[0] > cur) segs.push([cur, g[0]]);
      cur = Math.max(cur, g[1]);
    }
    if (cur < end) segs.push([cur, end]);
    segs.forEach(s => addSolid(x, h / 2, (s[0] + s[1]) / 2, thick, h, s[1] - s[0], mat));
    gs.forEach(g => {
      if (h > 3.2) addSolid(x, (3.2 + h) / 2, (g[0] + g[1]) / 2, thick, h - 3.2, g[1] - g[0], mat);
    });
  }
  let _contGeo = null;
  function containerGeo() {
    if (_contGeo) return _contGeo;
    const W = 6.06, H = 2.6, D = 2.44;
    const body = [new THREE.BoxGeometry(W, H, D)];
    // 上下横梁
    for (const sy of [-1, 1]) {
      const g = new THREE.BoxGeometry(W + 0.04, 0.12, D + 0.04);
      g.translate(0, sy * (H / 2 - 0.06), 0);
      body.push(g);
    }
    // 叉车孔
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.14, 0.16, 0.5);
        g.translate(sx * (W / 2 - 0.06), -H / 2 + 0.2, sz * (D / 2 - 0.34));
        body.push(g);
      }
    }
    const hw = [];
    // 8 个角件
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.22, 0.17, 0.2);
      g.translate(sx * (W / 2 - 0.11), sy * (H / 2 - 0.085), sz * (D / 2 - 0.1));
      hw.push(g);
    }
    // 门端：4 根锁杆 + 把手
    for (let i = 0; i < 4; i++) {
      const z = -D / 2 + 0.32 + i * 0.6;
      const bar = new THREE.CylinderGeometry(0.026, 0.026, H - 0.24, 8);
      bar.translate(W / 2 + 0.035, 0, z);
      hw.push(bar);
      const hd = new THREE.BoxGeometry(0.05, 0.05, 0.26);
      hd.translate(W / 2 + 0.07, -0.12, z + 0.11);
      hw.push(hd);
    }
    // 铰链
    for (const sz of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const g = new THREE.BoxGeometry(0.07, 0.13, 0.1);
        g.translate(W / 2 + 0.02, -0.85 + k * 0.85, sz * (D / 2 - 0.07));
        hw.push(g);
      }
    }
    _contGeo = { body: mergeGeos(body), hw: mergeGeos(hw) };
    return _contGeo;
  }

  function container(x, z, level, colorIdx, rot) {
    const w = rot ? 2.44 : 6.06;
    const d = rot ? 6.06 : 2.44;
    const y = 1.3 + level * 2.62;
    const geos = containerGeo();
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (rot) g.rotation.y = Math.PI / 2;
    const body = new THREE.Mesh(geos.body, MAT.container[colorIdx % MAT.container.length]);
    const hw = new THREE.Mesh(geos.hw, MAT.metalDark);
    body.castShadow = true; body.receiveShadow = true;
    hw.castShadow = true; hw.receiveShadow = true;
    g.add(body); g.add(hw);
    state.root.add(g);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - 1.3, maxY: y + 1.3, minZ: z - d / 2, maxZ: z + d / 2 });
    blockers.push(body);
  }
  const _bagGeo = new THREE.BoxGeometry(0.6, 0.24, 0.34, 2, 2, 2);
  (function roundBag() {
    const r = 0.075, pos = _bagGeo.attributes.position;
    const hx = 0.3 - r, hy = 0.12 - r, hz = 0.17 - r;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const cx = Math.max(-hx, Math.min(hx, vx));
      const cy = Math.max(-hy, Math.min(hy, vy));
      const cz = Math.max(-hz, Math.min(hz, vz));
      let dx = vx - cx, dy = vy - cy, dz = vz - cz;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-9) { dx = dx / len * r; dy = dy / len * r; dz = dz / len * r; }
      pos.setXYZ(i, cx + dx, cy + dy, cz + dz);
    }
    _bagGeo.computeVertexNormals();
  })();

  function sandbagWall(x, z, len, rotY) {
    const rows = 3;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    state.root.add(g);
    for (let r = 0; r < rows; r++) {
      const n = Math.floor(len / 0.62);
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 0.62 + (r % 2 ? 0.2 : 0);
        const bag = new THREE.Mesh(_bagGeo, MAT.sandbag);
        bag.position.set(off, 0.13 + r * 0.225, (Math.random() - 0.5) * 0.04);
        bag.rotation.y = (Math.random() - 0.5) * 0.14;
        bag.scale.set(1, 0.94 + Math.random() * 0.1, 1);
        bag.castShadow = true;
        bag.receiveShadow = true;
        g.add(bag);
      }
    }
    bakeGroup(g);
    const w = Math.abs(Math.cos(rotY)) > 0.5 ? len : 0.4;
    const d = Math.abs(Math.cos(rotY)) > 0.5 ? 0.4 : len;
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: 0, maxY: 0.78, minZ: z - d / 2, maxZ: z + d / 2 });
  }
  function tree(x, z, s) {
    s = s || 1;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    state.root.add(g);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.26 * s, 3.9 * s, 9), MAT.trunk);
    trunk.position.y = 1.95 * s;
    trunk.castShadow = true; trunk.receiveShadow = true;
    g.add(trunk);
    // 主枝
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.random();
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.07 * s, 1.6 * s, 6), MAT.trunk);
      br.position.set(Math.cos(a) * 0.4 * s, 2.5 * s + i * 0.22 * s, Math.sin(a) * 0.4 * s);
      br.rotation.set(Math.cos(a) * 0.75, 0, -Math.sin(a) * 0.75);
      br.castShadow = true;
      g.add(br);
    }
    // 层次锥 + 随机偏移，避免“盘子”感
    const layers = 8;
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1);
      const r = (2.15 - t * 1.85) * s * (0.82 + Math.random() * 0.34);
      const h = (1.55 - t * 0.55) * s;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12, 1), i % 2 ? MAT.leaf : MAT.leafDark);
      const off = (1 - t) * 0.22 * s;
      cone.position.set(
        (Math.random() - 0.5) * off,
        (2.1 + t * 3.5 + Math.random() * 0.12) * s,
        (Math.random() - 0.5) * off
      );
      cone.rotation.set((Math.random() - 0.5) * 0.07, Math.random() * 6.28, (Math.random() - 0.5) * 0.07);
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
      // 枝端小簇
      if (i > 1 && i < 6) {
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * 6.28;
          const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.42, 0), MAT.leafDark);
          tuft.position.set(Math.cos(a) * r * 0.78, cone.position.y + (Math.random() - 0.3) * 0.3 * s, Math.sin(a) * r * 0.78);
          tuft.scale.set(1, 0.62, 1);
          tuft.castShadow = true;
          g.add(tuft);
        }
      }
    }
    bakeGroup(g);
    g.traverse(o2 => { if (o2.isMesh) { o2.castShadow = true; o2.receiveShadow = true; } });
    colliders.push({ minX: x - 0.3 * s, maxX: x + 0.3 * s, minY: 0, maxY: 3.4 * s, minZ: z - 0.3 * s, maxZ: z + 0.3 * s });
  }
  function rock(x, z, s) {
    const g = new THREE.IcosahedronGeometry(s, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const k = 0.78 + Math.random() * 0.42;
      pos.setXYZ(i, vx * k, vy * (k * 0.85), vz * k);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, MAT.rock);
    m.position.set(x, s * 0.45, z);
    m.rotation.set(Math.random(), Math.random() * 6, Math.random());
    m.castShadow = true; m.receiveShadow = true;
    state.root.add(m);
    colliders.push({ minX: x - s * 0.7, maxX: x + s * 0.7, minY: 0, maxY: s * 0.9, minZ: z - s * 0.7, maxZ: z + s * 0.7 });
  }

  /* --------------------- 地图搭建 --------------------- */
  /* 带框窗（rotY=0 朝 -Z，PI/2 朝 -X） */
  function winPanel(x, y, z, w, h, rotY, lit) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;
    state.root.add(g);
    const fm = MAT.metalDark;
    const bar = (bw, bh, bd, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), fm);
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    bar(w + 0.14, 0.09, 0.1, 0, h / 2, 0.02);
    bar(w + 0.14, 0.09, 0.12, 0, -h / 2, 0.03);
    bar(0.09, h, 0.1, -w / 2, 0, 0.02);
    bar(0.09, h, 0.1, w / 2, 0, 0.02);
    bar(0.05, h, 0.06, 0, 0, 0.03);
    bar(w, 0.05, 0.06, 0, 0.02, 0.03);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? MAT.lamp : MAT.glassDark);
    gl.position.z = 0.0;
    g.add(gl);
    bar(w + 0.22, 0.07, 0.18, 0, -h / 2 - 0.07, 0.07);
    bakeGroup(g);
    return g;
  }

  /* 卷帘门（半开） */
  function rollDoor(x, z, w, h, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    state.root.add(g);
    const parts = [];
    const fm = MAT.metalDark;
    const put = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      parts.push(m);
    };
    put(new THREE.BoxGeometry(0.16, h, 0.22), fm, -w / 2 - 0.08, h / 2, 0);
    put(new THREE.BoxGeometry(0.16, h, 0.22), fm, w / 2 + 0.08, h / 2, 0);
    put(new THREE.BoxGeometry(w + 0.5, 0.2, 0.26), fm, 0, h + 0.1, 0);
    // 卷帘（收在上部）
    const slat = new THREE.BoxGeometry(w, 0.11, 0.06);
    for (let i = 0; i < 5; i++) put(slat, MAT.metal, 0, h - 0.12 - i * 0.115, -0.04);
    // 导轨
    put(new THREE.BoxGeometry(0.07, h * 0.6, 0.1), MAT.metal, -w / 2 + 0.02, h * 0.72, -0.06);
    put(new THREE.BoxGeometry(0.07, h * 0.6, 0.1), MAT.metal, w / 2 - 0.02, h * 0.72, -0.06);
    // 警示条
    put(new THREE.BoxGeometry(0.18, 0.7, 0.24), MAT.stripe, -w / 2 - 0.08, 0.35, 0);
    put(new THREE.BoxGeometry(0.18, 0.7, 0.24), MAT.stripe, w / 2 + 0.08, 0.35, 0);
    bakeGroup(g);
    return g;
  }

  /* 屋顶空调机组 */
  function roofAC(x, y, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;
    state.root.add(g);
    const put = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      return m;
    };
    put(new THREE.BoxGeometry(1.5, 0.9, 1.0), MAT.metal, 0, 0.45, 0);
    put(new THREE.BoxGeometry(1.56, 0.08, 1.06), MAT.metalDark, 0, 0.92, 0);
    put(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14), MAT.metalDark, 0, 0.96, 0);
    for (let i = 0; i < 6; i++) {
      put(new THREE.BoxGeometry(0.62, 0.02, 0.05), MAT.metalDark, 0, 0.99, 0);
    }
    put(new THREE.BoxGeometry(0.3, 0.26, 0.05), MAT.metalDark, -0.45, 0.6, -0.52);
    bakeGroup(g);
    return g;
  }

  /* 落水管 */
  function downPipe(x, z, y0, y1) {
    const g = new THREE.Group();
    state.root.add(g);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, y1 - y0, 8), MAT.metalDark);
    m.position.set(x, (y0 + y1) / 2, z);
    m.castShadow = true;
    g.add(m);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.2), MAT.metalDark);
      b.position.set(x, y0 + (y1 - y0) * (0.2 + i * 0.3), z);
      g.add(b);
    }
    return g;
  }

  function buildTerrain() {
    // 地面（扩大后的战场）
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(780, 780), MAT.dirt);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, 34);
    ground.receiveShadow = true;
    ground.userData.dyn = true;
    state.root.add(ground);

    // 大尺度地表色差
    const macro = new THREE.Mesh(new THREE.PlaneGeometry(780, 780),
      new THREE.MeshBasicMaterial({ map: texMacro(), transparent: true, opacity: 0.5, depthWrite: false }));
    macro.rotation.x = -Math.PI / 2;
    macro.position.set(0, 0.011, 34);
    macro.renderOrder = 1;
    macro.userData.dyn = true;
    state.root.add(macro);

    // 道路（按真实尺寸缩放 UV，避免贴图被拉成条纹）
    const roadMat = MAT.asphalt;
    const scaleUV = (geo, su, sv) => {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
      uv.needsUpdate = true;
    };
    const r1 = new THREE.Mesh(new THREE.PlaneGeometry(9, 300), roadMat);
    scaleUV(r1.geometry, 2.4, 76);
    r1.rotation.x = -Math.PI / 2;
    r1.position.set(0, 0.02, 40);
    r1.receiveShadow = true;
    state.root.add(r1);
    const r2 = new THREE.Mesh(new THREE.PlaneGeometry(330, 8), roadMat);
    scaleUV(r2.geometry, 84, 2.2);
    r2.rotation.x = -Math.PI / 2;
    r2.position.set(-16, 0.021, 4);
    r2.receiveShadow = true;
    state.root.add(r2);
    // 通往南港的支路
    const r3 = new THREE.Mesh(new THREE.PlaneGeometry(7, 74), roadMat);
    scaleUV(r3.geometry, 1.8, 20);
    r3.rotation.x = -Math.PI / 2;
    r3.position.set(24, 0.022, 128);
    r3.receiveShadow = true;
    state.root.add(r3);
    // 道路中线
    for (let z = -80; z < 176; z += 8) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 3.4), new THREE.MeshBasicMaterial({ color: 0xb9b39a, transparent: true, opacity: 0.5 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.03, z);
      state.root.add(m);
    }

    // 水面（大坝后）
    const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 200), MAT.water);
    water.userData.dyn = true;
    water.rotation.x = -Math.PI / 2;
    water.position.set(-20, 0.35, -200);
    state.root.add(water);

    // 远山
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.2;
      const r = 330 + Math.random() * 80;
      const h = 22 + Math.random() * 30;
      const m = new THREE.Mesh(new THREE.ConeGeometry(46 + Math.random() * 38, h, 9), new THREE.MeshStandardMaterial({ color: lin(0x55604f), roughness: 1 }));
      m.position.set(Math.cos(a) * r, h / 2 - 8, Math.sin(a) * r + 34);
      state.root.add(m);
    }

    // 边界围栏
    const fenceH = 2.6;
    const fenceMat = MAT.fence;
    const fb = (cx, cz, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, fenceH, d), fenceMat);
      m.position.set(cx, fenceH / 2, cz);
      state.root.add(m);
      colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minY: 0, maxY: fenceH, minZ: cz - d / 2, maxZ: cz + d / 2 });
    };
    fb(0, -99, 358, 0.12);
    fb(0, 179, 358, 0.12);
    fb(-179, 40, 0.12, 278);
    fb(179, 40, 0.12, 278);
    // 围栏立柱
    for (let i = -178; i <= 178; i += 10) {
      [[i, -99], [i, 179]].forEach(p => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 0.12), MAT.metalDark);
        m.position.set(p[0], 1.5, p[1]);
        state.root.add(m);
      });
    }
    for (let i = -99; i <= 179; i += 10) {
      [[-179, i], [179, i]].forEach(p => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 0.12), MAT.metalDark);
        m.position.set(p[0], 1.5, p[1]);
        state.root.add(m);
      });
    }
  }

  function buildDam() {
    // 坝体
    addSolid(-20, 9, -90, 152, 18, 12, MAT.concrete);
    // 坝顶护栏
    addSolid(-20, 18.6, -96, 152, 1.2, 0.5, MAT.concreteDark);
    // 泄洪闸门
    for (let i = 0; i < 5; i++) {
      const x = -86 + i * 26;
      addSolid(x, 4.6, -84.2, 12, 9.2, 0.6, MAT.metalDark, { collider: false });
      addSolid(x, 4.6, -84.0, 12.4, 0.2, 0.2, MAT.stripe, { collider: false });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 8.4), new THREE.MeshStandardMaterial({ color: lin(0x1b3a44), roughness: 0.3, metalness: 0.6, transparent: true, opacity: 0.85 }));
      w.position.set(x, 4.6, -83.95);
      state.root.add(w);
    }
    // 支柱
    for (let i = 0; i < 7; i++) {
      addSolid(-88 + i * 24, 7, -95, 2, 14, 8, MAT.concreteDark);
    }
    // 坝前检修平台 + 楼梯（0.4m 台阶，可徒步登上）
    addSolid(-70, 1.2, -78, 14, 2.4, 8, MAT.concrete);
    for (let i = 0; i < 6; i++) {
      const h = 0.4 * (i + 1);
      addSolid(-70, h / 2, -71.9 + i * 0.72, 3.2, h, 0.72, MAT.concreteDark);
    }
    // 警戒标识
    addSolid(-20, 19.4, -99.2, 12, 1, 0.2, MAT.stripe, { collider: false });
    // 大坝顶部灯
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.3), MAT.lamp);
      m.position.set(-80 + i * 40, 19.4, -95.5);
      state.root.add(m);
    }
  }

  function buildWarehouseA() {
    const x1 = -64, x2 = -22, z1 = -20, z2 = 28, h = 8.4;
    wallX(x1, x2, z1, h, 0.5, [], MAT.corrugated);
    wallX(x1, x2, z2, h, 0.5, [[-40, -34]], MAT.corrugated);
    wallZ(z1, z2, x1, h, 0.5, [[2, 8]], MAT.corrugated);
    wallZ(z1, z2, x2, h, 0.5, [[12, 18]], MAT.corrugated);
    // 屋顶
    const roof = new THREE.Mesh(new THREE.BoxGeometry(43, 0.5, 50), MAT.metalDark);
    roof.position.set(-43, h + 0.25, 4);
    roof.castShadow = true;
    roof.receiveShadow = true;
    state.root.add(roof);
    colliders.push({ minX: -64.5, maxX: -21.5, minY: h, maxY: h + 0.5, minZ: -21, maxZ: 29 });
    blockers.push(roof);
    // 屋顶通风
    for (let i = 0; i < 3; i++) {
      addSolid(-54 + i * 12, h + 1.1, 2, 3, 1.4, 3, MAT.metal);
    }
    // 内部货架
    for (let i = 0; i < 4; i++) {
      addSolid(-56 + i * 9, 1.2, -10, 1.4, 2.4, 16, MAT.metal);
      addSolid(-56 + i * 9, 3.6, -10, 1.4, 0.2, 16, MAT.metal);
    }
    // 内部货箱
    const spots = [[-30, 22], [-35, 16], [-48, 24], [-58, 20], [-26, 6], [-53, -14], [-30, -14]];
    spots.forEach(s => addSolid(s[0], 0.55, s[1], 1.6, 1.1, 1.3, MAT.wood));
    // 办公室隔间
    wallX(-50, -34, 24, 3.2, 0.3, [[-44, -40]], MAT.concreteDark);
    wallZ(18, 24, -50, 3.2, 0.3, [], MAT.concreteDark);
    // 照明
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.4), MAT.lamp);
      l.position.set(-50 + i * 8, h - 0.6, 4);
      state.root.add(l);
    }
    // 外立面细节：卷帘门 / 窗带 / 落水管 / 壁灯 / 屋顶机组
    rollDoor(-37, 28.35, 6, 4.2, 0);
    for (let i = 0; i < 4; i++) winPanel(-58 + i * 9, 5.6, -20.45, 2.6, 1.1, Math.PI);
    for (let i = 0; i < 3; i++) winPanel(-63.7, 5.6, -10 + i * 10, 2.2, 1.0, -Math.PI / 2);
    downPipe(-63.6, 27.6, 0, 8.2);
    downPipe(-22.4, -19.6, 0, 8.2);
    downPipe(-63.6, -19.6, 0, 8.2);
    roofAC(-52, 8.7, 12, 0.2);
    roofAC(-34, 8.7, -4, -0.15);
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.3), MAT.lamp);
      b.position.set(-44 + i * 13, 6.4, -20.3);
      state.root.add(b);
    }
  }

  function buildWarehouseB() {
    const x1 = 24, x2 = 64, z1 = -52, z2 = -20, h = 7.6;
    wallX(x1, x2, z1, h, 0.5, [], MAT.corrugatedDark);
    wallX(x1, x2, z2, h, 0.5, [[36, 42], [52, 56]], MAT.corrugatedDark);
    wallZ(z1, z2, x1, h, 0.5, [[-40, -34]], MAT.corrugatedDark);
    wallZ(z1, z2, x2, h, 0.5, [[-36, -30]], MAT.corrugatedDark);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(41, 0.5, 33), MAT.metalDark);
    roof.position.set(44, h + 0.25, -36);
    roof.castShadow = true; roof.receiveShadow = true;
    state.root.add(roof);
    colliders.push({ minX: 23.5, maxX: 64.5, minY: h, maxY: h + 0.5, minZ: -52.5, maxZ: -19.5 });
    blockers.push(roof);
    // 内部：军械箱与掩体
    [[30, -30], [40, -44], [52, -26], [58, -44]].forEach(s => addSolid(s[0], 0.6, s[1], 2.2, 1.2, 1.4, MAT.wood));
    addSolid(44, 1.3, -40, 6, 2.6, 1.2, MAT.concreteDark);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.4), MAT.lamp);
      l.position.set(34 + i * 9, h - 0.6, -36);
      state.root.add(l);
    }
    // 外立面细节
    rollDoor(39, -19.65, 6, 4.0, 0);
    rollDoor(54, -19.65, 4, 3.6, 0);
    for (let i = 0; i < 4; i++) winPanel(29 + i * 9.5, 5.2, -20.45, 2.4, 1.0, Math.PI);
    downPipe(63.6, -19.6, 0, 7.4);
    downPipe(24.4, -51.6, 0, 7.4);
    roofAC(48, 7.9, -44, 0.1);
    roofAC(32, 7.9, -28, 0.25);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.28), MAT.lamp);
      b.position.set(36 + i * 16, 5.8, -20.2);
      state.root.add(b);
    }
  }

  function buildContainerYard() {
    const rows = [
      [14, 12, 0, 0], [14, 12, 1, 2], [22, 12, 0, 1], [10, 22, 1, 3],
      [26, 22, 0, 4], [34, 22, 0, 0], [18, 32, 1, 2], [30, 32, 0, 3],
      [42, 32, 0, 1], [12, 44, 0, 4], [24, 44, 1, 1], [36, 44, 0, 2],
      [46, 16, 1, 0], [48, 44, 1, 3], [52, 30, 0, 4], [56, 14, 1, 2]
    ];
    rows.forEach((r, i) => {
      const rot = r[2] === 1 ? (i % 2) : 0;
      // 高于地面的行必须有底座，避免出现悬空集装箱
      if (r[2] > 0) container(r[0], r[1], 0, (r[3] + 3) % 5, rot);
      container(r[0], r[1], r[2], r[3], rot);
      // 部分双层
      if (i % 3 === 0) container(r[0], r[1], r[2] + 1, (r[3] + 2) % 5, rot);
    });
    // 堆场中的通道掩体
    sandbagWall(20, 18, 4, 0.2);
    sandbagWall(38, 38, 4, 1.7);
    // 集装箱之间的木箱（可攀爬）
    [[18, 6], [20, 6], [42, 24], [8, 36]].forEach(s => {
      addSolid(s[0], 0.4, s[1], 1.2, 0.8, 1.2, MAT.wood);
      addSolid(s[0], 1.2, s[1], 1.2, 0.8, 1.2, MAT.wood);
    });
  }

  function buildCommandPost() {
    const x1 = -76, x2 = -48, z1 = 50, z2 = 74, h = 9;
    wallX(x1, x2, z1, h, 0.45, [[-64, -58]], MAT.concrete);
    wallX(x1, x2, z2, h, 0.45, [[-70, -66], [-56, -52]], MAT.concrete);
    wallZ(z1, z2, x1, h, 0.45, [], MAT.concrete);
    wallZ(z1, z2, x2, h, 0.45, [[58, 64]], MAT.concrete);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(29, 0.6, 25), MAT.concreteDark);
    roof.position.set(-62, h + 0.3, 62);
    roof.castShadow = true; roof.receiveShadow = true;
    state.root.add(roof);
    colliders.push({ minX: -76.5, maxX: -47.5, minY: h, maxY: h + 0.6, minZ: 49.5, maxZ: 74.5 });
    blockers.push(roof);
    // 二层窗户带
    for (let i = 0; i < 6; i++) winPanel(-73 + i * 4.6, 6.2, 49.72, 2.2, 1.2, Math.PI);
    // 一层门窗 + 屋顶设备 + 落水管
    rollDoor(-61, 49.78, 5.6, 3.6, 0);
    roofAC(-70, 9.9, 58, 0);
    roofAC(-55, 9.9, 66.5, 0.4);
    downPipe(-75.6, 49.6, 0, 8.8);
    downPipe(-48.6, 73.6, 0, 8.8);
    // 沙袋与桌
    sandbagWall(-62, 74, 10, 0);
    addSolid(-62, 0.4, 68, 3, 0.8, 1.2, MAT.wood);
    addSolid(-56, 0.65, 56, 1.6, 1.3, 0.9, MAT.metal);
    // 天线
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 5, 5), MAT.metalDark);
      m.position.set(-70 + i * 0.5, h + 3, 70);
      state.root.add(m);
    }
    // 屋顶旗帜
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), MAT.metalDark);
    pole.position.set(-50, h + 2.4, 52);
    state.root.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshStandardMaterial({ color: lin(0xa8342a), side: THREE.DoubleSide, roughness: 0.9 }));
    flag.position.set(-49, h + 3.6, 52);
    state.root.add(flag);
  }

  function buildCheckpoint() {
    // 检查站小屋
    addSolid(0, 1.5, 84, 6, 3, 4, MAT.concrete);
    addSolid(0, 3.2, 84, 7, 0.4, 5, MAT.metalDark);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), MAT.glassDark);
    win.position.set(0, 2, 82.02);
    state.root.add(win);
    // 路障
    for (let i = 0; i < 3; i++) {
      addSolid(-14 + i * 3.2, 0.55, 88, 2.6, 1.1, 0.7, MAT.stripe);
    }
    addSolid(10, 0.55, 88, 2.6, 1.1, 0.7, MAT.stripe);
    // 岗亭窗与栏杆
    winPanel(0, 2.05, 81.86, 2.2, 0.9, Math.PI);
    winPanel(1.5, 2.05, 86.1, 2.0, 0.9, 0);
    for (let i = 0; i < 2; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), MAT.metalDark);
      post.position.set(-15.6 + i * 33.2, 0.55, 88);
      state.root.add(post);
    }
    // 沙袋掩体
    sandbagWall(-8, 78, 8, 0);
    sandbagWall(9, 80, 6, 1.6);
    sandbagWall(-20, 86, 6, 1.57);
  }

  function buildWatchtower() {
    const x = -38, z = 8;
    // 四根支柱
    [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(p => {
      addSolid(x + p[0], 2.2, z + p[1], 0.34, 4.4, 0.34, MAT.metalDark);
    });
    // 平台
    addSolid(x, 4.5, z, 5.4, 0.3, 5.4, MAT.wood);
    // 护栏
    addSolid(x, 5.3, z - 2.6, 5.4, 1.2, 0.12, MAT.metal);
    addSolid(x, 5.3, z + 2.6, 5.4, 1.2, 0.12, MAT.metal);
    addSolid(x - 2.6, 5.3, z, 0.12, 1.2, 5.4, MAT.metal);
    addSolid(x + 2.6, 5.3, z, 0.12, 1.2, 5.4, MAT.metal);
    // 顶棚
    addSolid(x, 7.2, z, 5.8, 0.2, 5.8, MAT.corrugatedDark);
    [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].forEach(p => {
      addSolid(x + p[0], 6.2, z + p[1], 0.16, 2, 0.16, MAT.metalDark);
    });
    // 楼梯：0.36m 台阶（可徒步登上平台）
    for (let i = 0; i < 13; i++) {
      const h = 0.36 * (i + 1);
      addSolid(x + 3.3 + i * 0.62, h / 2, z, 0.62, h, 1.7, MAT.wood);
    }
    // 沙袋
    sandbagWall(x, z - 1.8, 3.4, 0);
  }

  function buildFuelDepot() {
    const tanks = [[-84, -46], [-74, -52], [-84, -58]];
    tanks.forEach(t => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6, 18), MAT.metal);
      tank.position.set(t[0], 3, t[1]);
      tank.castShadow = true; tank.receiveShadow = true;
      state.root.add(tank);
      colliders.push({ minX: t[0] - 4, maxX: t[0] + 4, minY: 0, maxY: 6, minZ: t[1] - 4, maxZ: t[1] + 4 });
      blockers.push(tank);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 10), MAT.metalDark);
      cap.position.set(t[0], 6.1, t[1]);
      state.root.add(cap);
    });
    // 管道
    for (let i = 0; i < 2; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 16, 8), MAT.rust);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-79, 0.8 + i * 0.7, -52);
      state.root.add(pipe);
    }
    sandbagWall(-79, -38, 6, 0);
  }

  function buildRadar() {
    const x = 44, z = 76;
    addSolid(x, 0.3, z, 8, 0.6, 8, MAT.concrete);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 12, 8), MAT.metalDark);
    mast.position.set(x, 6.3, z);
    state.root.add(mast);
    colliders.push({ minX: x - 0.5, maxX: x + 0.5, minY: 0, maxY: 12, minZ: z - 0.5, maxZ: z + 0.5 });
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.metal);
    dish.position.set(x, 12.4, z);
    dish.rotation.x = -Math.PI / 3.2;
    dish.castShadow = true;
    state.root.add(dish);
    // 设备箱
    addSolid(x + 3, 0.8, z + 3, 2, 1.6, 1.2, MAT.metal);
  }

  /* --------------------- 南港货运站 --------------------- */
  function buildFreightYard() {
    const cx = 30, cz = 140;
    // 混凝土货场
    addSolid(cx, 0.03, cz, 104, 0.06, 66, MAT.concrete, { collider: false, shadow: false });
    // 装卸站台
    addSolid(cx - 6, 0.7, cz + 22, 92, 1.4, 9, MAT.concreteDark);
    // 龙门吊
    for (let k = 0; k < 2; k++) {
      const gx = cx - 26 + k * 34;
      [-5.5, 5.5].forEach(off => {
        addSolid(gx + off, 5, cz - 8, 1.1, 10, 1.1, MAT.stripe);
        addSolid(gx + off, 0.35, cz - 8, 2.6, 0.7, 2.6, MAT.concreteDark);
      });
      addSolid(gx, 10.1, cz - 8, 12.5, 1.1, 1.3, MAT.metal);
      addSolid(gx, 8.8, cz - 8, 1.4, 1.4, 1.6, MAT.metalDark);
      addSolid(gx, 4.8, cz - 8, 0.1, 7, 0.1, MAT.metalDark, { collider: false });
      addSolid(gx, 1.3, cz - 8, 4.8, 0.5, 1.3, MAT.stripe, { collider: false });
    }
    // 集装箱堆场（留出通道，可穿行）
    const rows = [
      [-30, -14, 0, 1], [-30, -14, 1, 3], [-14, -14, 0, 0], [-14, -14, 1, 2],
      [2, -14, 0, 4], [18, -14, 0, 1], [18, -14, 1, 3],
      [-30, 2, 1, 2], [-14, 2, 0, 4], [-14, 2, 1, 1], [2, 2, 0, 3], [18, 2, 1, 0],
      [-24, 16, 0, 0], [-8, 16, 1, 2], [8, 16, 0, 4]
    ];
    rows.forEach(r => container(cx + r[0], cz + r[1] - 10, r[2], r[3], Math.random() < 0.5 ? 0 : Math.PI / 2));
    // 货场仓库（半开放）
    const x1 = cx + 26, x2 = cx + 52, z1 = cz - 26, z2 = cz + 4, h = 8.2;
    wallX(x1, x2, z1, h, 0.5, [], MAT.corrugated);
    wallZ(z1, z2, x1, h, 0.5, [[cz - 14, cz - 8]], MAT.corrugated);
    wallZ(z1, z2, x2, h, 0.5, [], MAT.corrugated);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(27, 0.5, 31), MAT.metalDark);
    roof.position.set((x1 + x2) / 2, h + 0.25, (z1 + z2) / 2);
    roof.castShadow = true; roof.receiveShadow = true;
    state.root.add(roof);
    colliders.push({ minX: x1 - 0.5, maxX: x2 + 0.5, minY: h, maxY: h + 0.5, minZ: z1 - 0.5, maxZ: z2 + 0.5 });
    rollDoor((x1 + x2) / 2, z2 - 0.35, 7, 4.4, 0);
    for (let i = 0; i < 3; i++) addSolid(x1 + 6 + i * 7, 1.2, (z1 + z2) / 2, 3, 2.4, 8, MAT.metal);
    // 铁路线
    [-30, -18].forEach(off => {
      addSolid(cx - 2, 0.08, cz + 31 + off * 0.2, 96, 0.16, 0.16, MAT.metalDark, { collider: false, shadow: false });
      addSolid(cx - 2, 0.06, cz + 33 + off * 0.2, 96, 0.12, 0.12, MAT.rust, { collider: false, shadow: false });
    });
    for (let i = -46; i <= 46; i += 4) addSolid(cx + i, 0.1, cz + 32, 0.5, 0.2, 2.6, MAT.woodDark, { collider: false, shadow: false });
    // 照明塔
    [[cx - 44, cz - 26], [cx + 44, cz - 26], [cx - 44, cz + 24], [cx + 44, cz + 24]].forEach(p => {
      addSolid(p[0], 6, p[1], 0.35, 12, 0.35, MAT.metalDark);
      addSolid(p[0], 12.2, p[1], 2.4, 0.5, 1.4, MAT.lamp, { collider: false });
    });
    sandbagWall(cx - 8, cz + 12, 7, 0.4);
  }

  /* --------------------- 化工厂 --------------------- */
  function buildChemicalPlant() {
    const cx = -136, cz = 104;
    addSolid(cx, 0.04, cz, 74, 0.08, 62, MAT.concreteDark, { collider: false, shadow: false });
    // 储罐区
    const silos = [[-20, -16], [-8, -16], [4, -16], [-20, -2], [-8, -2]];
    silos.forEach((s, i) => {
      const x = cx + s[0], z = cz + s[1], r = 4.0, h = 13 + (i % 2) * 3;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 22), MAT.metal);
      tank.position.set(x, h / 2, z);
      tank.castShadow = true; tank.receiveShadow = true;
      state.root.add(tank);
      colliders.push({ minX: x - r, maxX: x + r, minY: 0, maxY: h, minZ: z - r, maxZ: z + r });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.metal);
      dome.position.set(x, h, z);
      state.root.add(dome);
      // 环形走道 + 栏杆
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.5, 0.06, 6, 26), MAT.metalDark);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, h * 0.62, z);
      state.root.add(ring);
      for (let k = 0; k < 10; k++) {
        const a = k / 10 * Math.PI * 2;
        addSolid(x + Math.cos(a) * (r + 0.5), h * 0.62 + 0.55, z + Math.sin(a) * (r + 0.5), 0.05, 1.0, 0.05, MAT.metalDark, { collider: false });
      }
      // 爬梯
      addSolid(x + r + 0.1, h / 2, z, 0.08, h, 0.5, MAT.metalDark, { collider: false });
    });
    // 管道架
    for (let i = 0; i < 4; i++) {
      const x = cx + 10 + i * 2.2;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 34, 10), MAT.rust);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(x, 4.2 + i * 0.5, cz + 4);
      state.root.add(pipe);
    }
    for (let i = 0; i < 5; i++) addSolid(cx - 6 + i * 9, 2.2, cz + 4, 0.4, 4.4, 0.4, MAT.metalDark);
    addSolid(cx + 8, 4.5, cz + 12, 1.0, 9, 1.0, MAT.stripe);
    addSolid(cx + 8, 9.2, cz + 12, 5.4, 0.4, 1.0, MAT.metal, { collider: false });
    // 反应塔
    [[20, -8], [28, -8]].forEach(s => {
      const x = cx + s[0], z = cz + s[1];
      const t = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 22, 18), MAT.metal);
      t.position.set(x, 11, z);
      state.root.add(t);
      colliders.push({ minX: x - 2.6, maxX: x + 2.6, minY: 0, maxY: 22, minZ: z - 2.6, maxZ: z + 2.6 });
      addSolid(x, 22.4, z, 3.2, 0.8, 3.2, MAT.metalDark, { collider: false });
    });
    // 控制室
    const bx = cx + 22, bz = cz + 16;
    addSolid(bx, 2.4, bz, 12, 4.8, 8, MAT.concrete);
    addSolid(bx, 5.0, bz, 13, 0.4, 9, MAT.concreteDark, { collider: false });
    winPanel(bx, 3.0, bz - 4.05, 5.4, 1.2, 0, true);
    rollDoor(bx - 4, bz + 4.05, 2.4, 2.6, Math.PI);
    // 危化品标识 + 沙袋
    addSolid(cx - 2, 0.8, cz + 24, 3.2, 1.6, 0.3, MAT.stripe);
    sandbagWall(cx + 4, cz + 24, 8, 0);
    // 管道阀门组
    for (let i = 0; i < 5; i++) addSolid(cx - 24 + i * 4, 1.2, cz + 14, 0.5, 2.4, 0.5, MAT.rust);
  }

  /* --------------------- 山地村落 --------------------- */
  function buildVillage() {
    const cx = 128, cz = 74;
    const house = (x, z, w, d, h, rot, mat) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rot || 0;
      state.root.add(g);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      body.position.y = h / 2;
      body.castShadow = true; body.receiveShadow = true;
      g.add(body);
      colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: 0, maxY: h, minZ: z - d / 2, maxZ: z + d / 2 });
      // 双坡屋顶
      const rh = w * 0.34;
      for (let s = -1; s <= 1; s += 2) {
        const slope = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.24, d + 0.8), MAT.rustDark);
        slope.position.set(s * w * 0.25, h + rh * 0.5, 0);
        slope.rotation.z = s * -0.62;
        slope.castShadow = true;
        g.add(slope);
      }
      // 门窗
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), MAT.woodDark);
      door.position.set(0, 1.05, -d / 2 - 0.02);
      g.add(door);
      for (let i = 0; i < 2; i++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9), MAT.lamp);
        win.position.set(-w * 0.3 + i * w * 0.6, h * 0.6, -d / 2 - 0.02);
        g.add(win);
      }
      // 屋内掩体
      addSolid(x, 0.5, z, w * 0.3, 1.0, d * 0.3, MAT.wood);
    };
    house(cx - 22, cz - 6, 9, 8, 3.6, 0.1, MAT.concrete);
    house(cx - 10, cz + 8, 7.5, 7, 3.4, -0.15, MAT.wood);
    house(cx + 8, cz - 2, 10, 8, 3.8, 0.06, MAT.concrete);
    house(cx + 20, cz + 12, 8, 7, 3.5, -0.2, MAT.wood);
    house(cx + 2, cz + 20, 7, 6, 3.2, 0.25, MAT.concrete);
    house(cx - 24, cz + 18, 6.5, 6, 3.0, 0.4, MAT.wood);
    // 院墙
    wallX(cx - 30, cx + 26, cz + 30, 2.2, 0.4, [[cx - 4, cx + 2]], MAT.concreteDark);
    wallZ(cz - 12, cz + 30, cx - 32, 2.2, 0.4, [[cz + 4, cz + 8]], MAT.concreteDark);
    // 水井 + 摊位
    addSolid(cx + 4, 0.6, cz + 6, 2.4, 1.2, 2.4, MAT.concreteDark);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.5, 16), MAT.metalDark);
    well.position.set(cx + 4, 1.25, cz + 6);
    state.root.add(well);
    [[cx - 6, cz - 16], [cx + 14, cz - 14]].forEach((p, i) => {
      addSolid(p[0], 1.0, p[1], 3.6, 0.25, 1.4, MAT.wood);
      addSolid(p[0] - 1.5, 1.5, p[1] - 0.6, 0.12, 1.2, 0.12, MAT.metalDark);
      addSolid(p[0] + 1.5, 1.5, p[1] - 0.6, 0.12, 1.2, 0.12, MAT.metalDark);
      const canvas = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.8), i ? MAT.sandbag : MAT.stripe);
      canvas.position.set(p[0], 2.4, p[1] - 0.6);
      canvas.rotation.x = -0.5;
      state.root.add(canvas);
    });
    // 村口路障
    sandbagWall(cx - 2, cz - 22, 9, 0.2);
    for (let i = 0; i < 4; i++) addSolid(cx - 8 + i * 5, 0.6, cz - 26, 0.5, 1.2, 0.5, MAT.stripe);
  }

  /* --------------------- 采石场 --------------------- */
  function buildQuarry() {
    const cx = -140, cz = -34;
    // 三级台地
    for (let t = 0; t < 3; t++) {
      const s = 1 - t * 0.14;
      addSolid(cx - 6, 3 + t * 5, cz, 64 * s, 6, 52 * s, MAT.rock);
    }
    addSolid(cx - 6, 18.2, cz, 26, 2, 22, MAT.dirt, { collider: false });
    // 碎石传送带
    const belt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 40), MAT.metalDark);
    belt.position.set(cx + 22, 8.2, cz + 18);
    belt.rotation.x = -0.24;
    belt.castShadow = true;
    state.root.add(belt);
    for (let i = 0; i < 5; i++) addSolid(cx + 22, 3.2, cz + 34 - i * 9, 1.2, 6.4, 1.2, MAT.metalDark);
    // 破碎机
    addSolid(cx + 10, 5, cz + 36, 10, 10, 10, MAT.rust);
    addSolid(cx + 10, 10.6, cz + 36, 7, 1.2, 7, MAT.metal, { collider: false });
    // 石堆
    [[-34, 6, 5], [-38, -8, 7], [-28, 18, 6], [-42, 16, 4]].forEach(p => {
      const r = new THREE.Mesh(new THREE.ConeGeometry(p[2], p[2] * 1.1, 12), MAT.rock);
      r.position.set(cx + p[0], p[2] * 0.55, cz + p[1]);
      r.castShadow = true; r.receiveShadow = true;
      state.root.add(r);
      colliders.push({ minX: cx + p[0] - p[2], maxX: cx + p[0] + p[2], minY: 0, maxY: p[2], minZ: cz + p[1] - p[2], maxZ: cz + p[1] + p[2] });
    });
    // 工程车 + 工棚
    addSolid(cx - 22, 1.6, cz + 28, 2.6, 1.8, 5.4, MAT.rust);
    addSolid(cx - 22, 3.1, cz + 28, 2.0, 1.4, 2.0, MAT.metalDark, { collider: false });
    addSolid(cx + 26, 1.5, cz - 20, 7, 3, 5, MAT.corrugatedDark);
    addSolid(cx + 26, 3.2, cz - 20, 7.8, 0.4, 5.8, MAT.metalDark, { collider: false });
    // 警戒围栏
    for (let i = 0; i < 10; i++) addSolid(cx - 34 + i * 8, 0.9, cz + 38, 0.12, 1.8, 0.12, MAT.metalDark);
    sandbagWall(cx + 2, cz - 26, 6, 0.1);
  }

  function scatter() {
    // 树林
    const seeds = [
      [-92, 40], [-88, 30], [-94, 60], [-86, 72], [-30, -44], [-18, -52], [2, -60],
      [70, 60], [80, 40], [86, 66], [72, 30], [60, 84], [-88, -8], [-92, 12],
      [26, -70], [46, -70], [10, -36], [-8, 40], [8, 60], [-24, 44], [66, 8],
      [76, -4], [88, 14], [-66, 30], [-58, 40], [30, 72], [-6, -24], [58, 62],
      // 新区域：南岭林带 / 厂区防风林 / 村口
      [-110, 30], [-104, 52], [-118, 66], [-60, 96], [-44, 110], [-28, 122],
      [-8, 96], [22, 96], [46, 100], [64, 120], [82, 96], [96, 66],
      [104, 36], [112, 104], [148, 96], [160, 60], [156, 20], [120, 12],
      [-166, 96], [-158, 128], [-120, 140], [-92, 150], [-58, 158], [-20, 164],
      [16, 160], [52, 166], [86, 156], [120, 152], [154, 140], [-160, 24]
    ];
    seeds.forEach((s, i) => tree(s[0] + (Math.random() - 0.5) * 4, s[1] + (Math.random() - 0.5) * 4, 0.85 + Math.random() * 0.5));
    // 岩石
    for (let i = 0; i < 46; i++) {
      let x, z, tries = 0;
      do {
        x = -174 + Math.random() * 348;
        z = -94 + Math.random() * 268;
        tries++;
      } while (tries < 40 && blockedAt(x, z, 3));
      if (tries < 40) rock(x, z, 0.38 + Math.random() * 0.6);
    }
    // 灯柱
    [[-8, 40], [-8, -10], [12, 26], [30, 60], [-46, 34], [18, 92], [18, 128], [18, 158],
    [-70, 4], [-120, 4], [-160, 4], [70, 4], [120, 4], [160, 4], [-110, 86], [-100, 128]].forEach(p => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 6), MAT.metalDark);
      pole.position.set(p[0], 3.5, p[1]);
      state.root.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), MAT.metalDark);
      arm.position.set(p[0] + 0.55, 6.9, p[1]);
      state.root.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.36), MAT.lamp);
      head.position.set(p[0] + 1.05, 6.75, p[1]);
      state.root.add(head);
      colliders.push({ minX: p[0] - 0.2, maxX: p[0] + 0.2, minY: 0, maxY: 7, minZ: p[1] - 0.2, maxZ: p[1] + 0.2 });
    });
    // 废弃车辆（掩体）
    [[-14, 20, 0], [6, 52, 1.2], [28, 4, 0.3], [-60, -40, 2.6], [40, 66, 1.7]].forEach(v => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 4.6), MAT.rust);
      body.position.set(v[0], 0.75, v[1]);
      body.rotation.y = v[2];
      body.castShadow = true; body.receiveShadow = true;
      state.root.add(body);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 1.9), MAT.metalDark);
      cab.position.set(v[0], 1.65, v[1] - 0.3);
      cab.rotation.y = v[2];
      state.root.add(cab);
      colliders.push({
        minX: v[0] - 1.3, maxX: v[0] + 1.3, minY: 0, maxY: 2, minZ: v[1] - 2.4, maxZ: v[1] + 2.4
      });
    });
  }

  function blockedAt(x, z, pad) {
    pad = pad || 0;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.maxY < 0.5 || c.minY > 1.7) continue;
      if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) return true;
    }
    return false;
  }

  /* --------------------- 导航网格 --------------------- */
  function NavGrid(bounds) {
    bounds = bounds || { minX: -110, maxX: 110, minZ: -110, maxZ: 110 };
    this.minX = bounds.minX;
    this.maxX = bounds.maxX;
    this.minZ = bounds.minZ;
    this.maxZ = bounds.maxZ;
    this.cell = 2;
    this.w = Math.ceil((this.maxX - this.minX) / this.cell);
    this.h = Math.ceil((this.maxZ - this.minZ) / this.cell);
    const n = this.w * this.h;
    this.blocked = new Uint8Array(n);
    this.g = new Float32Array(n);
    this.f = new Float32Array(n);
    this.parent = new Int32Array(n);
    this.stamp = new Int32Array(n);
    this.closed = new Uint8Array(n);
    this.visit = 0;
  }
  NavGrid.prototype.idx = function (x, z) {
    const cx = Math.floor((x - this.minX) / this.cell);
    const cz = Math.floor((z - this.minZ) / this.cell);
    if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return -1;
    return cz * this.w + cx;
  };
  NavGrid.prototype.center = function (i) {
    const cx = i % this.w, cz = Math.floor(i / this.w);
    return { x: (cx + 0.5) * this.cell + this.minX, z: (cz + 0.5) * this.cell + this.minZ };
  };
  NavGrid.prototype.mark = function () {
    const w = this.w, h = this.h, cell = this.cell;
    const ox = this.minX, oz = this.minZ;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      // 仅标记会影响地面通行的碰撞体（屋顶/雨棚等高处结构不参与寻路）
      if (c.maxY < 0.5 || c.minY > 1.7) continue;
      const x0 = Math.max(0, Math.ceil((c.minX - 0.55 - ox) / cell));
      const x1 = Math.min(w - 1, Math.floor((c.maxX + 0.55 - ox) / cell));
      const z0 = Math.max(0, Math.ceil((c.minZ - 0.55 - oz) / cell));
      const z1 = Math.min(h - 1, Math.floor((c.maxZ + 0.55 - oz) / cell));
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          this.blocked[z * w + x] = 1;
        }
      }
    }
    // 边界（3 格厚度）
    const th = 3;
    for (let z = 0; z < h; z++) {
      for (let k = 0; k < th; k++) {
        this.blocked[z * w + k] = 1;
        this.blocked[z * w + (w - 1 - k)] = 1;
      }
    }
    for (let x = 0; x < w; x++) {
      for (let k = 0; k < th; k++) {
        this.blocked[k * w + x] = 1;
        this.blocked[(h - 1 - k) * w + x] = 1;
      }
    }
  };
  NavGrid.prototype.isBlockedXY = function (x, z) {
    const i = this.idx(x, z);
    return i < 0 ? true : this.blocked[i] === 1;
  };
  NavGrid.prototype.nearestFree = function (x, z) {
    let i = this.idx(x, z);
    if (i >= 0 && !this.blocked[i]) return this.center(i);
    for (let r = 1; r <= 6; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const j = this.idx(x + dx * this.cell, z + dz * this.cell);
          if (j >= 0 && !this.blocked[j]) return this.center(j);
        }
      }
    }
    return null;
  };
  NavGrid.prototype.findPath = function (sx, sz, tx, tz) {
    const start = this.idx(sx, sz), goal = this.idx(tx, tz);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: tx, z: tz }];
    this.visit++;
    const w = this.w, h = this.h;
    const blocked = this.blocked;
    const g = this.g, f = this.f, parent = this.parent, stamp = this.stamp, closed = this.closed;
    const heap = [];
    const push = (i) => {
      heap.push(i);
      let c = heap.length - 1;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (f[heap[p]] <= f[heap[c]]) break;
        const tmp = heap[p]; heap[p] = heap[c]; heap[c] = tmp;
        c = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let p = 0;
        for (;;) {
          const l = p * 2 + 1, r = l + 1;
          let m = p;
          if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l;
          if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r;
          if (m === p) break;
          const tmp = heap[p]; heap[p] = heap[m]; heap[m] = tmp;
          p = m;
        }
      }
      return top;
    };
    const gc = this.center(goal);
    stamp[start] = this.visit;
    g[start] = 0;
    f[start] = 0;
    parent[start] = -1;
    push(start);
    let iter = 0;
    while (heap.length && iter++ < 22000) {
      const cur = pop();
      if (cur === goal) {
        const path = [];
        let n = cur;
        while (n !== -1 && path.length < 400) {
          path.push(this.center(n));
          n = parent[n];
        }
        path.reverse();
        path.shift();
        if (path.length) path[path.length - 1] = { x: tx, z: tz };
        return path;
      }
      if (stamp[cur] === this.visit) closed[cur] = 1;
      const cx = cur % w, cz = (cur / w) | 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
          const ni = nz * w + nx;
          if (blocked[ni]) continue;
          if (dx && dz && (blocked[cz * w + nx] || blocked[nz * w + cx])) continue;
          const step = (dx && dz) ? 1.414 : 1;
          const ng = g[cur] + step;
          if (stamp[ni] !== this.visit) {
            stamp[ni] = this.visit;
            closed[ni] = 0;
            g[ni] = ng;
            const c2 = this.center(ni);
            const hx = c2.x - gc.x, hz = c2.z - gc.z;
            f[ni] = ng + Math.sqrt(hx * hx + hz * hz) / this.cell;
            parent[ni] = cur;
            push(ni);
          } else if (!closed[ni] && ng < g[ni]) {
            g[ni] = ng;
            const c2 = this.center(ni);
            const hx = c2.x - gc.x, hz = c2.z - gc.z;
            f[ni] = ng + Math.sqrt(hx * hx + hz * hz) / this.cell;
            parent[ni] = cur;
            push(ni);
          }
        }
      }
    }
    return null;
  };

  /* --------------------- 静态几何合并（性能核心） ---------------------
     地图道具全部是静态的，按 72m 空间块 + 材质 合并成少量大网格，
     draw call 从近千降到几十，主机/核显也能跑满帧。 */
  function matSignature(m) {
    if (m.userData && m.userData.__sig) return m.userData.__sig;
    const s = [
      m.type,
      m.color ? m.color.getHexString() : '-',
      m.emissive ? m.emissive.getHexString() : '-',
      m.map ? m.map.uuid : '-',
      m.transparent ? 1 : 0,
      (m.opacity === undefined ? 1 : m.opacity).toFixed(2),
      m.side || 0,
      (m.metalness || 0).toFixed(2),
      (m.roughness === undefined ? 1 : m.roughness).toFixed(2),
      (m.emissiveIntensity === undefined ? 1 : m.emissiveIntensity).toFixed(2),
      (m.envMapIntensity === undefined ? 1 : m.envMapIntensity).toFixed(2),
      m.depthWrite === false ? 0 : 1,
      m.blending || 0
    ].join('|');
    if (m.userData) m.userData.__sig = s;
    return s;
  }

  function optimizeStatics() {
    const CELL = 72;
    state.root.updateMatrixWorld(true);
    const buckets = new Map();
    const victims = [];
    state.root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (o.userData && o.userData.dyn) return;
      if (!o.visible) return;
      const mat = o.material;
      if (!mat || Array.isArray(mat)) return;
      if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      victims.push(o);
    });
    const tmp = new THREE.Vector3();
    for (let i = 0; i < victims.length; i++) {
      const o = victims[i];
      tmp.setFromMatrixPosition(o.matrixWorld);
      // 不透明物体全局合并（几十个 draw call）；半透明/镂空按空间块合并，避免排序错乱
      const needCell = o.material.transparent || (o.material.alphaTest || 0) > 0;
      const cellKey = needCell ? (Math.floor(tmp.x / CELL) + '_' + Math.floor(tmp.z / CELL)) : 'G';
      const key = cellKey + '_' + matSignature(o.material);
      let b = buckets.get(key);
      if (!b) { b = { mat: o.material, list: [], cast: false, recv: false }; buckets.set(key, b); }
      b.list.push(o);
      if (o.castShadow) b.cast = true;
      if (o.receiveShadow) b.recv = true;
    }
    let mergedCount = 0, removed = 0;
    state.anomalies = [];
    buckets.forEach(b => {
      if (b.list.length < 2) return;
      const geos = [];
      for (let i = 0; i < b.list.length; i++) {
        const o = b.list[i];
        let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) {
          const n = g.attributes.position.count;
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
        }
        geos.push(g);
        // 诊断：合并后顶点越界通常意味着变换被重复应用
        const pa = g.attributes.position.array;
        let far = 0, farV = null;
        for (let k = 0; k < pa.length; k += 3) {
          const d = Math.abs(pa[k]) + Math.abs(pa[k + 2]);
          if (d > far) { far = d; farV = [pa[k], pa[k + 1], pa[k + 2]]; }
        }
        if (far > 250) {
          state.anomalies.push({
            far: Math.round(far), v: farV,
            col: b.mat.color ? b.mat.color.getHexString() : '-',
            n: g.attributes.position.count,
            parent: o.parent ? (o.parent.name || o.parent.type) : '-',
            pos: o.parent ? [Math.round(o.parent.position.x), Math.round(o.parent.position.z)] : null
          });
        }
      }
      const merged = mergeGeos(geos);
      geos.forEach(g => g.dispose());
      const mesh = new THREE.Mesh(merged, b.mat);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = b.recv;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      state.root.add(mesh);
      mergedCount++;
      for (let i = 0; i < b.list.length; i++) {
        const o = b.list[i];
        if (o.parent) o.parent.remove(o);
        removed++;
      }
    });
    state.stats = { drawGroups: mergedCount, mergedMeshes: removed };
    return state.stats;
  }

  /* --------------------- 场景细节道具 --------------------- */
  function mergeGeos(list) {
    const gs = list.map(g => (g.index ? g.toNonIndexed() : g));
    let total = 0;
    gs.forEach(g => { total += g.attributes.position.count; });
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let i3 = 0, i2 = 0;
    gs.forEach(g => {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, i3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, i3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, i2);
      i3 += n * 3; i2 += n * 2;
    });
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    m.computeBoundingSphere();
    return m;
  }

  function buildDetails() {
    const R = (a, b) => a + Math.random() * (b - a);
    const used = [];
    const isFree = (x, z, pad) => {
      if (x < -174 || x > 174 || z < -95 || z > 174) return false;
      // 不要堆在撤离点里
      if (Math.hypot(x - 0, z - 93) < 9) return false;
      if (Math.hypot(x + 70, z + 67.5) < 9) return false;
      if (Math.hypot(x - 30, z - 150) < 10) return false;
      if (Math.hypot(x - 128, z - 62) < 9) return false;
      if (blockedAt(x, z, pad)) return false;
      for (let i = 0; i < used.length; i++) {
        const dx = used[i][0] - x, dz = used[i][1] - z;
        if (dx * dx + dz * dz < pad * pad) return false;
      }
      return true;
    };
    const pickSpot = (pad, tries) => {
      for (let i = 0; i < (tries || 60); i++) {
        const x = R(-168, 168), z = R(-92, 170);
        if (isFree(x, z, pad)) { used.push([x, z]); return { x: x, z: z }; }
      }
      return null;
    };
    const grp = (x, z, rot) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rot || 0;
      state.root.add(g);
      return g;
    };
    const part = (g, geo, mat, x, y, z, rx, ry, rz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const col = (x, z, r, h) => colliders.push({ minX: x - r, maxX: x + r, minY: 0, maxY: h, minZ: z - r, maxZ: z + r });

    /* 油桶 */
    const drumGeo = new THREE.CylinderGeometry(0.288, 0.288, 0.88, 20);
    const ribGeo = new THREE.TorusGeometry(0.29, 0.014, 6, 22);
    const lidGeo = new THREE.CylinderGeometry(0.293, 0.293, 0.022, 20);
    const chimeGeo = new THREE.TorusGeometry(0.286, 0.017, 6, 22);
    const makeDrum = (g, x, z, mat, tilt) => {
      const d = new THREE.Group();
      d.position.set(x, 0, z);
      if (tilt) { d.rotation.z = 0.1; d.rotation.x = tilt; }
      g.add(d);
      part(d, drumGeo, mat, 0, 0.44, 0);
      // 两道压筋
      part(d, ribGeo, MAT.metalDark, 0, 0.29, 0, Math.PI / 2, 0, 0);
      part(d, ribGeo, MAT.metalDark, 0, 0.6, 0, Math.PI / 2, 0, 0);
      // 上下卷边
      part(d, chimeGeo, MAT.metalDark, 0, 0.02, 0, Math.PI / 2, 0, 0);
      part(d, chimeGeo, MAT.metalDark, 0, 0.865, 0, Math.PI / 2, 0, 0);
      // 桶盖 + 大小盖
      part(d, lidGeo, MAT.metalDark, 0, 0.882, 0);
      part(d, new THREE.CylinderGeometry(0.045, 0.045, 0.016, 10), MAT.metalDark, 0.14, 0.894, -0.1);
      part(d, new THREE.CylinderGeometry(0.026, 0.026, 0.014, 8), MAT.metalDark, -0.13, 0.893, 0.11);
      bakeGroup(d);
    };
    const drumMats = [MAT.rust, MAT.drumBlue, MAT.drumOlive, MAT.drumRed];
    for (let i = 0; i < 11; i++) {
      const p = pickSpot(3.4);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      const n = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        makeDrum(g, Math.cos(k * 2.1) * 0.55, Math.sin(k * 2.1) * 0.55, drumMats[(i + k) % drumMats.length], k === 2 ? 0.05 : 0);
      }
      col(p.x, p.z, 0.9, 0.9);
    }

    /* 木箱堆 */
    for (let i = 0; i < 14; i++) {
      const p = pickSpot(3.0);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      const s = R(0.8, 1.05);
      part(g, new THREE.BoxGeometry(0.9 * s, 0.72 * s, 0.9 * s), MAT.wood, 0, 0.36 * s, 0);
      // 四面板条
      for (let f = 0; f < 2; f++) {
        for (let k = 0; k < 3; k++) {
          const y = (0.14 + k * 0.22) * s;
          part(g, new THREE.BoxGeometry(0.92 * s, 0.19 * s, 0.02 * s), MAT.wood, 0, y, (f ? 1 : -1) * 0.455 * s);
          part(g, new THREE.BoxGeometry(0.02 * s, 0.19 * s, 0.92 * s), MAT.wood, (f ? 1 : -1) * 0.455 * s, y, 0);
        }
      }
      // 横撑 + 竖撑
      part(g, new THREE.BoxGeometry(0.94 * s, 0.07 * s, 0.07 * s), MAT.woodDark, 0, 0.1 * s, 0.46 * s);
      part(g, new THREE.BoxGeometry(0.94 * s, 0.07 * s, 0.07 * s), MAT.woodDark, 0, 0.62 * s, 0.46 * s);
      part(g, new THREE.BoxGeometry(0.94 * s, 0.07 * s, 0.07 * s), MAT.woodDark, 0, 0.1 * s, -0.46 * s);
      part(g, new THREE.BoxGeometry(0.94 * s, 0.07 * s, 0.07 * s), MAT.woodDark, 0, 0.62 * s, -0.46 * s);
      part(g, new THREE.BoxGeometry(0.07 * s, 0.7 * s, 0.07 * s), MAT.woodDark, 0.46 * s, 0.36 * s, 0.46 * s);
      part(g, new THREE.BoxGeometry(0.07 * s, 0.7 * s, 0.07 * s), MAT.woodDark, -0.46 * s, 0.36 * s, 0.46 * s);
      part(g, new THREE.BoxGeometry(0.07 * s, 0.7 * s, 0.07 * s), MAT.woodDark, 0.46 * s, 0.36 * s, -0.46 * s);
      part(g, new THREE.BoxGeometry(0.07 * s, 0.7 * s, 0.07 * s), MAT.woodDark, -0.46 * s, 0.36 * s, -0.46 * s);
      // 顶盖板 + 钉子
      part(g, new THREE.BoxGeometry(0.92 * s, 0.025 * s, 0.92 * s), MAT.woodDark, 0, 0.725 * s, 0);
      for (let nx = -1; nx <= 1; nx += 2) {
        for (let nz = -1; nz <= 1; nz += 2) {
          part(g, new THREE.CylinderGeometry(0.008, 0.008, 0.006, 6), MAT.metal, nx * 0.44 * s, 0.74 * s, nz * 0.44 * s);
        }
      }
      bakeGroup(g);
      if (Math.random() < 0.55) {
        part(g, new THREE.BoxGeometry(0.6 * s, 0.5 * s, 0.6 * s), MAT.woodDark, 0.06, 0.72 * s + 0.25 * s, 0.04, 0, 0.4, 0);
        bakeGroup(g);
      }
      col(p.x, p.z, 0.7 * s, 1.0 * s);
    }

    /* 托盘 */
    for (let i = 0; i < 10; i++) {
      const p = pickSpot(2.4);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      for (let k = 0; k < 5; k++) {
        part(g, new THREE.BoxGeometry(1.18, 0.05, 0.11), MAT.wood, 0, 0.16, -0.34 + k * 0.17);
      }
      for (let k = 0; k < 3; k++) {
        part(g, new THREE.BoxGeometry(1.18, 0.05, 0.09), MAT.woodDark, 0, 0.05, -0.34 + k * 0.34);
      }
      for (let k = 0; k < 3; k++) {
        part(g, new THREE.BoxGeometry(0.14, 0.16, 0.86), MAT.woodDark, -0.48 + k * 0.48, 0.1, 0);
      }
      bakeGroup(g);
    }

    /* 轮胎堆 */
    const tireGeo = new THREE.TorusGeometry(0.42, 0.16, 6, 14);
    for (let i = 0; i < 7; i++) {
      const p = pickSpot(2.6);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      const n = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const t = new THREE.Group();
        t.position.set(R(-0.04, 0.04), 0.16 + k * 0.24, R(-0.04, 0.04));
        t.rotation.y = R(0, 6.28);
        g.add(t);
        part(t, tireGeo, MAT.rubber, 0, 0, 0, Math.PI / 2, 0, 0);
        // 胎面块
        for (let b = 0; b < 14; b++) {
          const a = (b / 14) * Math.PI * 2;
          part(t, new THREE.BoxGeometry(0.07, 0.075, 0.1), MAT.rubber,
            Math.cos(a) * 0.53, Math.sin(a) * 0.53, 0, 0, 0, a);
        }
        bakeGroup(t);
      }
      col(p.x, p.z, 0.55, 0.8);
    }

    /* 水泥隔离墩 */
    const barGeo = new THREE.BoxGeometry(2.2, 0.85, 0.5);
    const barTop = new THREE.BoxGeometry(2.2, 0.32, 0.34);
    for (let i = 0; i < 16; i++) {
      const p = pickSpot(2.2);
      if (!p) continue;
      const g = grp(p.x, p.z, Math.random() < 0.5 ? 0 : Math.PI / 2);
      part(g, barGeo, MAT.concrete, 0, 0.42, 0);
      part(g, barTop, MAT.concreteDark, 0, 0.95, 0);
      part(g, new THREE.PlaneGeometry(1.9, 0.26), MAT.stripe, 0, 0.72, -0.256);
      col(p.x, p.z, 1.2, 1.1);
    }

    /* 泛光灯塔 */
    const headGeo = new THREE.BoxGeometry(0.9, 0.5, 0.34);
    for (let i = 0; i < 5; i++) {
      const p = pickSpot(6);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      part(g, new THREE.CylinderGeometry(0.12, 0.18, 7.2, 8), MAT.metalDark, 0, 3.6, 0);
      part(g, new THREE.BoxGeometry(0.9, 0.12, 0.12), MAT.metalDark, 0, 7.1, 0);
      part(g, headGeo, MAT.metalDark, 0, 7.0, 0.2);
      part(g, new THREE.BoxGeometry(0.78, 0.4, 0.05), MAT.lamp, 0, 7.0, 0.38);
      part(g, new THREE.BoxGeometry(0.5, 0.26, 0.04), MAT.lamp, 0, 7.0, -0.04);
      col(p.x, p.z, 0.4, 7.2);
    }

    /* 管道 */
    const pipeGeo = new THREE.CylinderGeometry(0.19, 0.19, 3.4, 10);
    for (let i = 0; i < 7; i++) {
      const p = pickSpot(4);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      part(g, pipeGeo, MAT.rustDark, 0, 0.42, 0, 0, 0, Math.PI / 2);
      part(g, pipeGeo, MAT.rust, 0.5, 0.42, 0.42, 0, 0, Math.PI / 2);
      part(g, new THREE.BoxGeometry(0.24, 0.3, 0.3), MAT.metalDark, -1.2, 0.2, 0);
      part(g, new THREE.BoxGeometry(0.24, 0.3, 0.3), MAT.metalDark, 1.2, 0.2, 0);
      col(p.x, p.z, 1.6, 0.7);
    }

    /* 电缆卷盘 */
    for (let i = 0; i < 4; i++) {
      const p = pickSpot(3);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      part(g, new THREE.CylinderGeometry(0.75, 0.75, 0.16, 14), MAT.woodDark, 0, 0.75, 0, 0, 0, Math.PI / 2);
      part(g, new THREE.CylinderGeometry(0.75, 0.75, 0.16, 14), MAT.woodDark, 0.62, 0.75, 0, 0, 0, Math.PI / 2);
      part(g, new THREE.CylinderGeometry(0.5, 0.5, 0.6, 14), MAT.rubber, 0.31, 0.75, 0, 0, 0, Math.PI / 2);
      col(p.x, p.z, 0.8, 1.4);
    }

    /* 交通锥 */
    const coneGeo = new THREE.ConeGeometry(0.19, 0.62, 8);
    const coneBase = new THREE.BoxGeometry(0.4, 0.05, 0.4);
    for (let i = 0; i < 18; i++) {
      const p = pickSpot(2);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      part(g, coneBase, MAT.metalDark, 0, 0.03, 0);
      part(g, coneGeo, MAT.drumRed, 0, 0.34, 0);
    }

    /* 警示牌 */
    for (let i = 0; i < 6; i++) {
      const p = pickSpot(3);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      part(g, new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6), MAT.metalDark, 0, 1.05, 0);
      part(g, new THREE.BoxGeometry(0.85, 0.6, 0.04), MAT.stripe, 0, 1.75, 0.03);
      col(p.x, p.z, 0.25, 2.1);
    }

    /* 碎石堆 */
    for (let i = 0; i < 12; i++) {
      const p = pickSpot(2.6);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      for (let k = 0; k < 5; k++) {
        const s = R(0.12, 0.34);
        part(g, new THREE.IcosahedronGeometry(s, 0), MAT.concreteDark,
          R(-0.9, 0.9), s * 0.6, R(-0.9, 0.9), R(0, 3), R(0, 3), R(0, 3));
      }
    }

    /* 篷布 */
    for (let i = 0; i < 6; i++) {
      const p = pickSpot(2.8);
      if (!p) continue;
      const g = grp(p.x, p.z, R(0, 6.28));
      part(g, new THREE.PlaneGeometry(2.2, 1.7), MAT.sandbag, 0, 0.4, 0, -Math.PI / 2.2, 0, 0);
    }

    /* 地面污渍贴花 */
    for (let i = 0; i < 26; i++) {
      const p = pickSpot(1.6, 30);
      if (!p) continue;
      const d = new THREE.Mesh(new THREE.PlaneGeometry(R(1.4, 3.4), R(1.4, 3.4)), MAT.decal);
      d.rotation.set(-Math.PI / 2, 0, R(0, 6.28));
      d.position.set(p.x, 0.045, p.z);
      d.renderOrder = 1;
      state.root.add(d);
    }

    /* 草丛（实例化） */
    const gp = new THREE.PlaneGeometry(0.62, 0.72);
    const ga = gp.clone(); ga.translate(0, 0.3, 0);
    const gb = gp.clone(); gb.rotateY(Math.PI / 2); gb.translate(0, 0.3, 0);
    const grassGeo = mergeGeos([ga, gb]);
    const GN = 3600;
    const grass = new THREE.InstancedMesh(grassGeo, MAT.grassBlade, GN);
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    let gi = 0;
    for (let i = 0; i < GN * 6 && gi < GN; i++) {
      const x = R(-174, 174), z = R(-94, 174);
      if (Math.abs(x) < 5.5 && z > -105 && z < 175) continue;      // 主路
      if (Math.abs(z - 4) < 4.5 && Math.abs(x) < 168) continue;     // 横向路
      if (Math.abs(x - 24) < 4.5 && z > 92) continue;               // 南港支路
      if (blockedAt(x, z, 0.25)) continue;
      pos.set(x, 0, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R(0, 6.28));
      const s = R(0.55, 1.05);
      scl.set(s, s * R(0.9, 1.45), s);
      mtx.compose(pos, q, scl);
      grass.setMatrixAt(gi++, mtx);
    }
    grass.count = gi;
    grass.instanceMatrix.needsUpdate = true;
    grass.castShadow = false;
    grass.receiveShadow = false;
    state.root.add(grass);

    /* 灌木（实例化） */
    const bushGeo = new THREE.IcosahedronGeometry(0.42, 0);
    const BN = 460;
    const bushes = new THREE.InstancedMesh(bushGeo, MAT.leafDark, BN);
    let bi = 0;
    for (let i = 0; i < BN * 5 && bi < BN; i++) {
      const x = R(-172, 172), z = R(-92, 172);
      if (Math.abs(x) < 6 && z > -100) continue;
      if (blockedAt(x, z, 0.9)) continue;
      pos.set(x, R(0.25, 0.5), z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R(0, 6.28));
      const s = R(0.55, 1.15);
      scl.set(s, s * R(0.5, 0.8), s);
      mtx.compose(pos, q, scl);
      bushes.setMatrixAt(bi++, mtx);
    }
    bushes.count = bi;
    bushes.instanceMatrix.needsUpdate = true;
    bushes.castShadow = true;
    bushes.receiveShadow = true;
    state.root.add(bushes);
  }

  /* --------------------- 天空 --------------------- */
  function makeSky(scene) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#4d78a8');
    g.addColorStop(0.28, '#96b7d2');
    g.addColorStop(0.46, '#cfdbe0');
    g.addColorStop(0.53, '#d9dcd2');
    g.addColorStop(0.62, '#bdc0b4');
    g.addColorStop(1, '#8d8a79');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(660, 40, 26),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
    );
    scene.add(sky);

    // 云层
    const cc = document.createElement('canvas');
    cc.width = 1024; cc.height = 512;
    const cx = cc.getContext('2d');
    for (let i = 0; i < 110; i++) {
      const px = Math.random() * 1024;
      const py = 30 + Math.random() * 320;
      const r = 26 + Math.random() * 84;
      const rg = cx.createRadialGradient(px, py, 0, px, py, r);
      const a = 0.16 + Math.random() * 0.32;
      rg.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(2) + ')');
      rg.addColorStop(0.55, 'rgba(255,255,255,' + (a * 0.4).toFixed(2) + ')');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      cx.fillStyle = rg;
      cx.beginPath();
      cx.ellipse(px, py, r * 1.7, r * 0.62, 0, 0, Math.PI * 2);
      cx.fill();
    }
    // 顶部/底部淡出，避免球体极点出现放射状条纹
    cx.globalCompositeOperation = 'destination-in';
    const fade = cx.createLinearGradient(0, 0, 0, 512);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.16, 'rgba(0,0,0,1)');
    fade.addColorStop(0.72, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = fade;
    cx.fillRect(0, 0, 1024, 512);
    cx.globalCompositeOperation = 'source-over';
    const ct = new THREE.CanvasTexture(cc);
    ct.wrapS = THREE.RepeatWrapping;
    ct.encoding = THREE.sRGBEncoding;
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(645, 40, 24),
      new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.9, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })
    );
    scene.add(clouds);
    MAT.clouds = clouds;

    // 太阳光晕
    const sc = document.createElement('canvas');
    sc.width = sc.height = 128;
    const sx = sc.getContext('2d');
    const sg = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
    sg.addColorStop(0, 'rgba(255,252,236,1)');
    sg.addColorStop(0.12, 'rgba(255,246,214,0.9)');
    sg.addColorStop(0.35, 'rgba(255,232,176,0.35)');
    sg.addColorStop(1, 'rgba(255,226,160,0)');
    sx.fillStyle = sg;
    sx.fillRect(0, 0, 128, 128);
    const st = new THREE.CanvasTexture(sc);
    st.encoding = THREE.sRGBEncoding;
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: st, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, toneMapped: false
    }));
    const dir = new THREE.Vector3(65, 92, 48).normalize().multiplyScalar(600);
    sunSprite.position.copy(dir);
    sunSprite.scale.setScalar(240);
    scene.add(sunSprite);

    return sky;
  }

  /* --------------------- 主入口 --------------------- */
  function build(scene) {
    state.root = new THREE.Group();
    state.root.name = 'world';
    scene.add(state.root);
    buildMaterials();
    buildTerrain();
    buildDam();
    buildWarehouseA();
    buildWarehouseB();
    buildContainerYard();
    buildCommandPost();
    buildCheckpoint();
    buildWatchtower();
    buildFuelDepot();
    buildRadar();
    buildFreightYard();
    buildChemicalPlant();
    buildVillage();
    buildQuarry();
    scatter();
    buildDetails();
    optimizeStatics();

    const nav = new NavGrid({ minX: -182, maxX: 182, minZ: -103, maxZ: 183 });
    nav.mark();

    const spawnPoints = [
      { x: -10, z: 60 }, { x: 12, z: 40 }, { x: -40, z: 40 }, { x: 20, z: -34 },
      { x: -30, z: -56 }, { x: 46, z: 0 }, { x: 62, z: 40 }, { x: -70, z: 0 },
      { x: -66, z: 34 }, { x: 34, z: 62 }, { x: -4, z: -30 }, { x: 54, z: -60 },
      { x: -80, z: 30 }, { x: 8, z: 76 }, { x: -44, z: 84 }, { x: 70, z: -4 },
      // 南港
      { x: 10, z: 128 }, { x: 40, z: 120 }, { x: 62, z: 148 }, { x: -6, z: 156 },
      { x: 76, z: 128 }, { x: 30, z: 168 },
      // 化工厂
      { x: -112, z: 96 }, { x: -140, z: 88 }, { x: -150, z: 120 }, { x: -104, z: 126 },
      // 村落
      { x: 108, z: 70 }, { x: 142, z: 58 }, { x: 148, z: 88 }, { x: 120, z: 96 },
      // 采石场与西部
      { x: -150, z: -10 }, { x: -108, z: -50 }, { x: -166, z: 40 }, { x: -96, z: 10 },
      // 东部旷野
      { x: 96, z: -30 }, { x: 150, z: 20 }, { x: 166, z: 100 }, { x: 88, z: 110 }
    ].filter(p => !blockedAt(p.x, p.z, 1));

    const lootPoints = [
      { x: -43, z: 12, q: 2 }, { x: -50, z: 22, q: 3 }, { x: -28, z: 18, q: 1 },
      { x: -36, z: -8, q: 2 }, { x: -58, z: -12, q: 3 }, { x: -46, z: 24, q: 2 },
      { x: 34, z: -44, q: 2 }, { x: 52, z: -30, q: 3 }, { x: 58, z: -44, q: 1 },
      { x: 44, z: -24, q: 2 },
      { x: 18, z: 16, q: 2 }, { x: 28, z: 24, q: 3 }, { x: 40, z: 34, q: 2 },
      { x: 14, z: 46, q: 1 }, { x: 50, z: 44, q: 3 }, { x: 34, z: 14, q: 2 },
      { x: -62, z: 66, q: 3 }, { x: -70, z: 58, q: 2 }, { x: -52, z: 70, q: 2 },
      { x: -4, z: 78, q: 2 }, { x: 8, z: 82, q: 1 },
      { x: -79, z: -46, q: 3 }, { x: -70, z: -60, q: 2 },
      { x: 44, z: 74, q: 2 }, { x: -38, z: 4, q: 2 },
      // 货运站
      { x: 6, z: 128, q: 3 }, { x: 18, z: 122, q: 2 }, { x: 32, z: 132, q: 2 },
      { x: 48, z: 124, q: 3 }, { x: 60, z: 136, q: 4 }, { x: 70, z: 118, q: 2 },
      { x: 20, z: 152, q: 3 }, { x: 52, z: 158, q: 3 }, { x: 66, z: 148, q: 2 },
      { x: 0, z: 148, q: 1 },
      // 化工厂
      { x: -128, z: 90, q: 3 }, { x: -142, z: 96, q: 3 }, { x: -120, z: 108, q: 2 },
      { x: -150, z: 110, q: 4 }, { x: -110, z: 118, q: 3 }, { x: -136, z: 128, q: 2 },
      { x: -158, z: 96, q: 2 },
      // 村落
      { x: 108, z: 66, q: 2 }, { x: 118, z: 80, q: 3 }, { x: 136, z: 72, q: 3 },
      { x: 146, z: 86, q: 2 }, { x: 128, z: 96, q: 4 }, { x: 152, z: 62, q: 2 },
      // 采石场
      { x: -128, z: -26, q: 3 }, { x: -146, z: -44, q: 2 }, { x: -116, z: 6, q: 3 },
      { x: -166, z: -20, q: 4 },
      // 旷野补给
      { x: 92, z: 20, q: 2 }, { x: 140, z: 20, q: 3 }, { x: 96, z: -54, q: 2 },
      { x: -104, z: 44, q: 2 }, { x: -166, z: 128, q: 3 }, { x: 16, z: 100, q: 2 }
    ];
    // 若点位落在墙体/货架里，向外螺旋寻找最近的空地（保留室内点位）
    const placedLoot = [];
    lootPoints.forEach(p => {
      if (!blockedAt(p.x, p.z, 0.8)) { placedLoot.push(p); return; }
      for (let r = 1.5; r <= 9; r += 1.5) {
        let done = false;
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * Math.PI * 2;
          const nx = p.x + Math.cos(a) * r, nz = p.z + Math.sin(a) * r;
          if (!blockedAt(nx, nz, 0.8)) { placedLoot.push({ x: nx, z: nz, q: p.q }); done = true; break; }
        }
        if (done) break;
      }
    });
    const lootPlaced = placedLoot;

    const extraction = [
      { x: 0, z: 93, name: '南侧检查站', radius: 6.5 },
      { x: -70, z: -67.5, name: '大坝检修口', radius: 6 },
      { x: 30, z: 170, name: '南港货运站台', radius: 7 },
      { x: 128, z: 62, name: '山村公路', radius: 6.5 },
      { x: -136, z: 140, name: '化工厂西门', radius: 6 }
    ];

    return {
      root: state.root,
      colliders: colliders,
      blockers: blockers,
      nav: nav,
      spawnPoints: spawnPoints,
      lootPoints: lootPlaced,
      extraction: extraction,
      bounds: { minX: -178, maxX: 178, minZ: -99, maxZ: 178 },
      anomalies: state.anomalies || [],
      zoneCenter: new THREE.Vector3(0, 0, 34),
      blockedAt: blockedAt,
      makeSky: makeSky,
      mats: MAT
    };
  }

  return { build: build };
})();
