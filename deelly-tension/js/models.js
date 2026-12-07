/* =========================================================
   DELTA FORCE : ZERO DAM  —  程序化模型库（高精度版）
   高精度枪械 / 干员 / 场景道具
   枪械坐标系：枪口朝 -Z，枪托朝 +Z，+Y 向上，膛线轴 y=0
   所有方块默认走「圆角倒角」几何，边缘有真实高光
   ========================================================= */
window.DF = window.DF || {};

DF.Models = (function () {
  const geoCache = Object.create(null);
  const matCache = Object.create(null);
  let boxDetail = 'high';
  let boxSeg = 3;

  /* ===================== 几何缓存 ===================== */
  function gBox(w, h, d) {
    const k = 'b' + w.toFixed(4) + '_' + h.toFixed(4) + '_' + d.toFixed(4);
    if (!geoCache[k]) geoCache[k] = new THREE.BoxGeometry(w, h, d);
    return geoCache[k];
  }

  /* 圆角盒：把细分盒的顶点夹到内盒 + 半径球上，得到真正的倒角边缘 */
  function gRBox(w, h, d, r, seg) {
    const key = 'rb' + w.toFixed(4) + '_' + h.toFixed(4) + '_' + d.toFixed(4) + '_' + r.toFixed(4) + '_' + seg;
    if (geoCache[key]) return geoCache[key];
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
    const p = g.attributes.position;
    const hx = Math.max(0, w / 2 - r), hy = Math.max(0, h / 2 - r), hz = Math.max(0, d / 2 - r);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const cx = Math.max(-hx, Math.min(hx, v.x));
      const cy = Math.max(-hy, Math.min(hy, v.y));
      const cz = Math.max(-hz, Math.min(hz, v.z));
      let dx = v.x - cx, dy = v.y - cy, dz = v.z - cz;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-9) { dx = dx / len * r; dy = dy / len * r; dz = dz / len * r; }
      p.setXYZ(i, cx + dx, cy + dy, cz + dz);
    }
    g.computeVertexNormals();
    geoCache[key] = g;
    return g;
  }

  function gCyl(rt, rb, h, seg, open) {
    const k = 'c' + rt.toFixed(4) + '_' + rb.toFixed(4) + '_' + h.toFixed(4) + '_' + seg + (open ? 'o' : '');
    if (!geoCache[k]) geoCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!open);
    return geoCache[k];
  }
  function gRing(rIn, rOut, seg) {
    const k = 'r' + rIn.toFixed(4) + '_' + rOut.toFixed(4) + '_' + (seg || 20);
    if (!geoCache[k]) geoCache[k] = new THREE.RingGeometry(rIn, rOut, seg || 20, 1);
    return geoCache[k];
  }
  function gSph(r, seg) {
    const s = seg || 16;
    const k = 's' + r.toFixed(4) + '_' + s;
    if (!geoCache[k]) geoCache[k] = new THREE.SphereGeometry(r, s, Math.max(8, Math.round(s * 0.6)));
    return geoCache[k];
  }
  function gDome(r, seg, rings, theta) {
    const k = 'dm' + r.toFixed(4) + '_' + seg + '_' + rings + '_' + (theta || 0.58).toFixed(2);
    if (!geoCache[k]) geoCache[k] = new THREE.SphereGeometry(r, seg, rings, 0, Math.PI * 2, 0, Math.PI * (theta || 0.58));
    return geoCache[k];
  }
  function gPlane(w, h) {
    const k = 'p' + w.toFixed(4) + '_' + h.toFixed(4);
    if (!geoCache[k]) geoCache[k] = new THREE.PlaneGeometry(w, h);
    return geoCache[k];
  }
  function gTorus(r, tube, seg, tseg) {
    const k = 't' + r.toFixed(4) + '_' + tube.toFixed(4) + '_' + (seg || 20) + '_' + (tseg || 8);
    if (!geoCache[k]) geoCache[k] = new THREE.TorusGeometry(r, tube, tseg || 8, seg || 20);
    return geoCache[k];
  }

  /* ===================== 程序化微表面贴图 ===================== */
  function cv(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }
  function asRepeat(t, rx, ry) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    return t;
  }

  let _grain = null;
  function texGrain() {
    if (_grain) return _grain;
    const c = cv(128), x = c.getContext('2d');
    x.fillStyle = '#808080';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 11000; i++) {
      const g = 104 + Math.random() * 46;
      x.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',0.55)';
      x.fillRect(Math.random() * 128, Math.random() * 128, 1, 1);
    }
    // 细划痕
    x.strokeStyle = 'rgba(150,150,150,0.35)';
    for (let i = 0; i < 26; i++) {
      x.lineWidth = 0.6 + Math.random() * 0.7;
      x.beginPath();
      const y = Math.random() * 128;
      x.moveTo(0, y);
      x.lineTo(128, y + (Math.random() - 0.5) * 16);
      x.stroke();
    }
    _grain = asRepeat(new THREE.CanvasTexture(c), 5, 5);
    return _grain;
  }

  let _stipple = null;
  function texStipple() {
    if (_stipple) return _stipple;
    const c = cv(96), x = c.getContext('2d');
    x.fillStyle = '#6a6a6a';
    x.fillRect(0, 0, 96, 96);
    for (let y = 0; y < 96; y += 4) {
      for (let px = 0; px < 96; px += 4) {
        const ox = (y % 8 === 0) ? 2 : 0;
        x.fillStyle = 'rgba(215,215,215,0.85)';
        x.beginPath();
        x.arc(px + ox, y, 1.35, 0, Math.PI * 2);
        x.fill();
      }
    }
    _stipple = asRepeat(new THREE.CanvasTexture(c), 3, 3);
    return _stipple;
  }

  /* 迷彩布料：多层不规则斑块 + 布纹噪点 */
  const _camoCache = Object.create(null);
  function texCamo(cols) {
    const key = cols.join('_');
    if (_camoCache[key]) return _camoCache[key];
    const S = 256;
    const c = cv(S), x = c.getContext('2d');
    const hex = (n) => '#' + ('000000' + n.toString(16)).slice(-6);
    x.fillStyle = hex(cols[0]);
    x.fillRect(0, 0, S, S);
    const blob = (color, count, rMin, rMax) => {
      x.fillStyle = hex(color);
      for (let i = 0; i < count; i++) {
        const cx = Math.random() * S, cy = Math.random() * S;
        const r = rMin + Math.random() * (rMax - rMin);
        const n = 7 + Math.floor(Math.random() * 5);
        x.beginPath();
        for (let j = 0; j < n; j++) {
          const a = (j / n) * Math.PI * 2;
          const rr = r * (0.5 + Math.random() * 0.8);
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.82;
          if (j === 0) x.moveTo(px, py); else x.lineTo(px, py);
        }
        x.closePath();
        x.fill();
      }
    };
    blob(cols[1], 26, 12, 34);
    blob(cols[2], 20, 9, 26);
    blob(cols[3], 34, 4, 13);
    // 布纹
    for (let i = 0; i < 3200; i++) {
      x.fillStyle = 'rgba(0,0,0,' + (0.03 + Math.random() * 0.07).toFixed(3) + ')';
      x.fillRect(Math.random() * S, Math.random() * S, 1, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.4, 2.4);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    _camoCache[key] = t;
    return t;
  }

  /* ===================== 材质 ===================== */
  function toLinear(hex) {
    const c = new THREE.Color(hex);
    c.convertSRGBToLinear();
    return c;
  }
  function M(key, params) {
    if (!matCache[key]) {
      const pp = Object.assign({}, params);
      if (pp.color !== undefined) pp.color = toLinear(pp.color);
      if (pp.emissive !== undefined) pp.emissive = toLinear(pp.emissive);
      matCache[key] = new THREE.MeshStandardMaterial(pp);
    }
    return matCache[key];
  }

  function scheme(s) {
    const grain = texGrain();
    const stip = texStipple();
    if (s === 'tan') {
      return {
        body: M('tan_body', { color: 0x94866c, metalness: 0.55, roughness: 0.56, bumpMap: grain, bumpScale: 0.0006 }),
        body2: M('tan_body2', { color: 0x7d7159, metalness: 0.5, roughness: 0.6, bumpMap: grain, bumpScale: 0.0005 }),
        poly: M('tan_poly', { color: 0x5c5342, metalness: 0.06, roughness: 0.88, bumpMap: stip, bumpScale: 0.0009 }),
        rail: M('tan_rail', { color: 0x5e5547, metalness: 0.7, roughness: 0.45, bumpMap: grain, bumpScale: 0.0005 })
      };
    }
    return {
      body: M('blk_body', { color: 0x30343a, metalness: 0.85, roughness: 0.4, bumpMap: grain, bumpScale: 0.0006 }),
      body2: M('blk_body2', { color: 0x23262a, metalness: 0.8, roughness: 0.46, bumpMap: grain, bumpScale: 0.0005 }),
      poly: M('blk_poly', { color: 0x101114, metalness: 0.05, roughness: 0.9, bumpMap: stip, bumpScale: 0.001 }),
      rail: M('blk_rail', { color: 0x3b4046, metalness: 0.9, roughness: 0.36, bumpMap: grain, bumpScale: 0.0005 })
    };
  }

  const STEEL = M('steel', { color: 0x9aa1a8, metalness: 1.0, roughness: 0.25, bumpMap: texGrain(), bumpScale: 0.0003 });
  const DARK = M('dark', { color: 0x101214, metalness: 0.6, roughness: 0.6 });
  const RUBBER = M('rubber', { color: 0x141516, metalness: 0.05, roughness: 0.95, bumpMap: texStipple(), bumpScale: 0.0012 });
  const BRASS = M('brass', { color: 0xb08b3c, metalness: 0.95, roughness: 0.3 });
  const GLASS = M('glass', { color: 0x9ad4ea, metalness: 0.0, roughness: 0.05, transparent: true, opacity: 0.16, emissive: 0x123040, emissiveIntensity: 0.35, depthWrite: false });
  const GLASS_BLUE = M('glassb', { color: 0x6fb6d8, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.2, emissive: 0x16465e, emissiveIntensity: 0.5, depthWrite: false });
  const GLASS_COAT = M('glassc', { color: 0x8fd0f0, metalness: 0.3, roughness: 0.02, transparent: true, opacity: 0.1, emissive: 0x1b5f7a, emissiveIntensity: 0.7, depthWrite: false });
  const DOT = M('dot', { color: 0xff3b2f, emissive: 0xff2a1c, emissiveIntensity: 3.0, metalness: 0, roughness: 0.3 });
  const DOT_G = M('dotg', { color: 0x2dff7a, emissive: 0x22ff6a, emissiveIntensity: 2.4, metalness: 0, roughness: 0.3 });
  const LASER_R = M('laserr', { color: 0xff2a1c, emissive: 0xff2a1c, emissiveIntensity: 4.0, transparent: true, opacity: 0.9 });
  const SLEEVE = M('sleeve', { color: 0x3b4033, metalness: 0.04, roughness: 0.96 });
  const SLEEVE2 = M('sleeve2', { color: 0x2a2e24, metalness: 0.04, roughness: 0.96 });
  const GLOVE = M('glove', { color: 0x22241f, metalness: 0.08, roughness: 0.92 });
  const GLOVE2 = M('glove2', { color: 0x2e2d26, metalness: 0.08, roughness: 0.9 });
  const GLOVE3 = M('glove3', { color: 0x171814, metalness: 0.1, roughness: 0.88 });

  /* ===================== 基础构件 ===================== */
  function add(parent, geo, mat, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(m);
    return m;
  }

  /* 自动倒角的方块：小到没必要的尺寸仍然用平盒 */
  function box(parent, mat, w, h, d, x, y, z, rx, ry, rz) {
    const mn = Math.min(Math.abs(w), Math.abs(h), Math.abs(d));
    let geo;
    if (boxDetail !== 'low' && mn >= 0.007) {
      const r = Math.min(mn * 0.26, 0.014);
      geo = gRBox(w, h, d, r, boxSeg);
    } else {
      geo = gBox(w, h, d);
    }
    return add(parent, geo, mat, x, y, z, rx, ry, rz);
  }

  function cylZ(parent, mat, rRear, rFront, len, x, y, z, seg, open) {
    const m = add(parent, gCyl(rRear, rFront, len, seg || 16, open), mat, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  /* 空心筒壁：双面材质，用来做能看穿的镜筒 */
  function hollow(mat) {
    const key = 'hl_' + mat.uuid;
    if (!matCache[key]) {
      const m = mat.clone();
      m.side = THREE.DoubleSide;
      matCache[key] = m;
    }
    return matCache[key];
  }
  /* 朝向 +Z 的环形垫圈（中间有孔，不挡视线） */
  function ringZ(parent, mat, rIn, rOut, x, y, z, seg) {
    return add(parent, gRing(rIn, rOut, seg || 24), hollow(mat), x, y, z);
  }
  /* 矩形窗框：四条边，中间镂空 */
  function frameZ(parent, mat, w, h, bar, x, y, z, depth) {
    const d = depth || 0.01;
    box(parent, mat, w, bar, d, x, y + h / 2 - bar / 2, z);
    box(parent, mat, w, bar, d, x, y - h / 2 + bar / 2, z);
    const ih = Math.max(0.002, h - bar * 2);
    box(parent, mat, bar, ih, d, x - w / 2 + bar / 2, y, z);
    box(parent, mat, bar, ih, d, x + w / 2 - bar / 2, y, z);
  }
  function cylX(parent, mat, r, len, x, y, z, seg) {
    const m = add(parent, gCyl(r, r, len, seg || 14), mat, x, y, z);
    m.rotation.z = Math.PI / 2;
    return m;
  }
  function cylY(parent, mat, rRear, rFront, len, x, y, z, seg) {
    return add(parent, gCyl(rRear, rFront, len, seg || 14), mat, x, y, z);
  }
  function ball(parent, mat, r, x, y, z, sx, sy, sz) {
    const m = add(parent, gSph(r, 20), mat, x, y, z);
    m.scale.set(sx || 1, sy || 1, sz || 1);
    return m;
  }

  /* 皮卡汀尼导轨：底板 + 逐齿 + 齿间斜槽 */
  function picatinny(parent, y, z0, z1, width, mat, detail) {
    const len = Math.abs(z1 - z0);
    const cz = (z0 + z1) / 2;
    const dir = z0 < z1 ? 1 : -1;
    box(parent, mat, width, 0.006, len, 0, y, cz);
    if (detail !== 'high') {
      box(parent, mat, width * 0.9, 0.006, len * 0.96, 0, y + 0.006, cz);
      return;
    }
    const n = Math.max(2, Math.round(len / 0.0205));
    const step = len / n;
    for (let i = 0; i < n; i++) {
      const z = z0 + (i + 0.5) * step * dir;
      // 齿
      box(parent, mat, width, 0.0075, step * 0.62, 0, y + 0.0068, z);
      // 齿侧斜面（45° 倒角）
      box(parent, DARK, width + 0.0008, 0.004, step * 0.16, 0, y + 0.0072, z + step * 0.31 * dir, 0.7, 0, 0);
    }
    // 导轨两侧凹槽
    box(parent, DARK, width * 0.24, 0.005, len * 0.98, -width * 0.34, y + 0.004, cz);
    box(parent, DARK, width * 0.24, 0.005, len * 0.98, width * 0.34, y + 0.004, cz);
  }

  /* M-LOK 槽：真实凹陷 + 内壁 */
  function mlokSlots(parent, x, y, z0, z1, side, detail, count) {
    if (detail !== 'high') return;
    const n = count || 5;
    const dir = z1 < z0 ? -1 : 1;
    const len = Math.abs(z1 - z0);
    for (let i = 0; i < n; i++) {
      const z = z0 + (i + 0.5) * (len / n) * dir;
      // 槽口（深色内凹）
      box(parent, DARK, 0.0032, 0.0125, 0.026, x * side, y, z);
      // 槽两端圆角
      box(parent, DARK, 0.0032, 0.0105, 0.03, x * side, y, z);
      // 槽内横筋
      box(parent, DARK, 0.0018, 0.019, 0.006, x * side * 1.15, y, z);
    }
  }

  /* 螺丝（内六角） */
  function screws(parent, positions, detail) {
    if (detail !== 'high') return;
    positions.forEach(p => {
      const m = add(parent, gCyl(0.0034, 0.0034, 0.0022, 10), STEEL, p[0], p[1], p[2]);
      m.rotation.z = Math.PI / 2;
      const h = add(parent, gCyl(0.0014, 0.0014, 0.0012, 6), DARK, p[0] + 0.0016, p[1], p[2]);
      h.rotation.z = Math.PI / 2;
    });
  }

  /* 背带环 / QD 孔 */
  function qdPoint(parent, mat, x, y, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;
    parent.add(g);
    const ring = add(g, gTorus(0.0085, 0.0022, 14, 6), mat, 0, 0, 0);
    ring.rotation.x = Math.PI / 2;
    cylY(g, mat, 0.006, 0.006, 0.006, 0, 0.006, 0, 8);
    return g;
  }

  /* 两点之间的圆柱（用于手臂、支架） */
  function limb(parent, mat, from, to, r1, r2) {
    const a = new THREE.Vector3().fromArray(from);
    const b = new THREE.Vector3().fromArray(to);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = gCyl(r2, r1, len, 12);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(mesh);
    return mesh;
  }

  /* ===================== 瞄具 ===================== */
  function buildOptic(id, detail) {
    const g = new THREE.Group();
    const m = scheme('black');
    const D = detail === 'high';

    if (id === 'iron') {
      /* 后照门（折叠式 BUIS） */
      box(g, m.rail, 0.032, 0.013, 0.036, 0, 0.0575, 0.1);
      box(g, m.body2, 0.026, 0.02, 0.016, 0, 0.073, 0.1);
      // 照门框：左右立柱 + 上横梁，中间留孔
      box(g, m.body2, 0.005, 0.026, 0.014, -0.0125, 0.096, 0.1);
      box(g, m.body2, 0.005, 0.026, 0.014, 0.0125, 0.096, 0.1);
      box(g, m.body2, 0.03, 0.006, 0.014, 0, 0.111, 0.1);
      box(g, m.body2, 0.03, 0.005, 0.014, 0, 0.084, 0.1);
      box(g, DARK, 0.0025, 0.006, 0.006, 0, 0.104, 0.1);
      if (D) {
        // 折叠铰链 + 螺钉
        cylX(g, m.rail, 0.006, 0.034, 0, 0.062, 0.086, 10);
        screws(g, [[0.014, 0.062, 0.112], [-0.014, 0.062, 0.112]], detail);
      }
      /* 前准星（带护翼） */
      box(g, m.rail, 0.03, 0.013, 0.034, 0, 0.0575, -0.058);
      box(g, m.body2, 0.024, 0.018, 0.016, 0, 0.071, -0.058);
      box(g, m.body2, 0.008, 0.042, 0.012, -0.0125, 0.092, -0.058);
      box(g, m.body2, 0.008, 0.042, 0.012, 0.0125, 0.092, -0.058);
      box(g, m.body2, 0.032, 0.007, 0.012, 0, 0.1145, -0.058);
      box(g, DARK, 0.0035, 0.03, 0.007, 0, 0.096, -0.058);
      if (D) cylX(g, m.rail, 0.006, 0.032, 0, 0.062, -0.044, 10);
      return g;
    }
    if (id === 'reddot') {
      // 底座 + 快拆扳手
      box(g, m.rail, 0.034, 0.014, 0.072, 0, 0.055, 0);
      box(g, m.body2, 0.038, 0.008, 0.05, 0, 0.063, 0.002);
      box(g, m.body2, 0.012, 0.016, 0.018, -0.024, 0.058, 0.024, 0, 0, 0.5);
      // 镜桥立柱
      box(g, m.body2, 0.026, 0.032, 0.026, 0, 0.076, 0.008);
      // 空心镜筒
      cylZ(g, hollow(m.body2), 0.0215, 0.0215, 0.086, 0, 0.093, -0.002, 26, true);
      cylZ(g, hollow(m.body2), 0.024, 0.024, 0.01, 0, 0.093, 0.041, 26, true);
      cylZ(g, hollow(m.body2), 0.024, 0.024, 0.01, 0, 0.093, -0.045, 26, true);
      ringZ(g, m.body2, 0.0185, 0.024, 0, 0.093, 0.0462, 26);
      ringZ(g, m.body2, 0.0185, 0.024, 0, 0.093, -0.0502, 26);
      // 镜片
      const lens = add(g, gCyl(0.0192, 0.0192, 0.0015, 26), GLASS_BLUE, 0, 0.093, 0.0425);
      lens.rotation.x = Math.PI / 2;
      const lens2 = add(g, gCyl(0.0192, 0.0192, 0.0015, 26), GLASS_BLUE, 0, 0.093, -0.0465);
      lens2.rotation.x = Math.PI / 2;
      // 调节旋钮（带滚花与盖）
      cylY(g, m.body2, 0.0095, 0.0095, 0.012, 0.019, 0.1, 0.012, 14);
      cylY(g, DARK, 0.0105, 0.0105, 0.004, 0.019, 0.107, 0.012, 14);
      cylX(g, m.body2, 0.0105, 0.014, -0.023, 0.093, 0.012, 14);
      cylX(g, DARK, 0.0115, 0.004, -0.031, 0.093, 0.012, 14);
      cylX(g, m.body2, 0.0105, 0.012, 0.023, 0.093, 0.012, 14);
      // 红点分划
      if (D) {
        const dot = add(g, gSph(0.0034, 12), DOT, 0, 0.093, 0.033);
        dot.renderOrder = 2;
        dot.material.depthTest = false;
        // 防反射蜂窝罩
        const kh = add(g, gCyl(0.019, 0.019, 0.002, 26), M('killflash', { color: 0x2a2d31, metalness: 0.6, roughness: 0.8, transparent: true, opacity: 0.25 }), 0, 0.093, 0.0475);
        kh.rotation.x = Math.PI / 2;
      }
      return g;
    }

    if (id === 'holo') {
      box(g, m.rail, 0.038, 0.016, 0.078, 0, 0.057, 0);
      box(g, m.body2, 0.044, 0.014, 0.052, 0, 0.069, 0.002);
      // 全息罩：镂空窗框
      frameZ(g, m.body2, 0.048, 0.054, 0.0085, 0, 0.098, 0.036, 0.016);
      frameZ(g, m.body2, 0.048, 0.054, 0.0085, 0, 0.098, -0.034, 0.014);
      box(g, m.body2, 0.048, 0.013, 0.086, 0, 0.124, 0.001);
      box(g, m.body2, 0.009, 0.052, 0.086, -0.0215, 0.098, 0.001);
      box(g, m.body2, 0.009, 0.052, 0.086, 0.0215, 0.098, 0.001);
      const lens = add(g, gPlane(0.037, 0.042), hollow(GLASS_BLUE), 0, 0.098, 0.031);
      if (D) {
        const ret = add(g, gPlane(0.032, 0.032), DOT, 0, 0.098, 0.0305);
        ret.material = new THREE.MeshBasicMaterial({ map: reticleTexture('holo'), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
        ret.renderOrder = 3;
        // 电池仓 / 按钮
        cylX(g, m.body2, 0.012, 0.018, 0.024, 0.068, 0.052, 14);
        cylX(g, DARK, 0.005, 0.004, 0.033, 0.068, 0.052, 10);
        box(g, DARK, 0.006, 0.01, 0.014, -0.024, 0.074, -0.01);
      }
      return g;
    }

    // 倍镜 scope2 / scope4 / scope8 —— 空心镜筒 + 高透镜片
    const big = id === 'scope8';
    const tubeR = big ? 0.0195 : 0.017;
    const len = big ? 0.205 : (id === 'scope4' ? 0.15 : 0.125);
    // 一体镜桥
    box(g, m.rail, 0.038, 0.013, len * 0.92, 0, 0.055, 0);
    box(g, m.body2, 0.032, 0.03, 0.026, 0, 0.071, 0.048);
    box(g, m.body2, 0.032, 0.03, 0.026, 0, 0.071, -0.048);
    box(g, m.rail, 0.026, 0.012, 0.018, 0.025, 0.062, 0.048, 0, 0, 0.4);
    cylZ(g, hollow(m.body2), tubeR, tubeR, len, 0, 0.092, 0, 28, true);
    // 物镜
    cylZ(g, hollow(m.body2), tubeR * 1.58, tubeR * 1.06, 0.05, 0, 0.092, -len / 2 - 0.016, 28, true);
    cylZ(g, hollow(DARK), tubeR * 1.62, tubeR * 1.62, 0.011, 0, 0.092, -len / 2 - 0.039, 28, true);
    ringZ(g, DARK, tubeR * 1.16, tubeR * 1.64, 0, 0.092, -len / 2 - 0.0448, 28);
    const objLens = add(g, gCyl(tubeR * 1.42, tubeR * 1.42, 0.0015, 28), GLASS, 0, 0.092, -len / 2 - 0.033);
    objLens.rotation.x = Math.PI / 2;
    const coat = add(g, gCyl(tubeR * 1.2, tubeR * 1.2, 0.0012, 28), GLASS_COAT, 0, 0.092, -len / 2 - 0.0315);
    coat.rotation.x = Math.PI / 2;
    // 目镜
    cylZ(g, hollow(m.body2), tubeR * 1.38, tubeR, 0.04, 0, 0.092, len / 2 + 0.014, 28, true);
    cylZ(g, hollow(DARK), tubeR * 1.42, tubeR * 1.42, 0.011, 0, 0.092, len / 2 + 0.032, 28, true);
    ringZ(g, DARK, tubeR * 1.0, tubeR * 1.44, 0, 0.092, len / 2 + 0.0378, 28);
    const eyeLens = add(g, gCyl(tubeR * 1.3, tubeR * 1.3, 0.0015, 28), GLASS, 0, 0.092, len / 2 + 0.027);
    eyeLens.rotation.x = Math.PI / 2;
    // 变倍环（带滚花）
    cylZ(g, m.body2, tubeR * 1.14, tubeR * 1.14, 0.018, 0, 0.092, len / 2 - 0.03, 28);
    if (D) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        box(g, DARK, 0.003, 0.005, 0.016, Math.cos(a) * tubeR * 1.17, 0.092 + Math.sin(a) * tubeR * 1.17, len / 2 - 0.03, 0, 0, a);
      }
    }
    // 调节塔（顶部 + 两侧，带保护盖）
    cylY(g, m.body2, 0.012, 0.012, 0.016, 0, 0.111, -0.012, 16);
    cylY(g, DARK, 0.0135, 0.0135, 0.008, 0, 0.123, -0.012, 16);
    cylX(g, m.body2, 0.0125, 0.018, 0.021, 0.092, -0.012, 16);
    cylX(g, DARK, 0.014, 0.007, 0.032, 0.092, -0.012, 16);
    cylX(g, m.body2, 0.0115, 0.016, -0.021, 0.092, -0.012, 16);
    if (D) {
      box(g, m.rail, 0.014, 0.012, 0.03, -0.026, 0.082, 0.02, 0, 0, 0);
      qdPoint(g, STEEL, 0.024, 0.062, -0.03, 0);
    }
    return g;
  }

  const _retTexCache = Object.create(null);
  function reticleTexture(kind) {
    if (_retTexCache[kind]) return _retTexCache[kind];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.clearRect(0, 0, 64, 64);
    if (kind === 'holo') {
      x.strokeStyle = 'rgba(255,60,50,0.95)';
      x.lineWidth = 2.5;
      x.beginPath(); x.arc(32, 32, 14, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(32, 32, 3, 0, Math.PI * 2); x.fillStyle = 'rgba(255,60,50,1)'; x.fill();
      x.beginPath(); x.moveTo(32, 14); x.lineTo(32, 22); x.moveTo(32, 42); x.lineTo(32, 50); x.stroke();
      x.beginPath(); x.moveTo(14, 32); x.lineTo(22, 32); x.moveTo(42, 32); x.lineTo(50, 32); x.stroke();
    } else {
      x.fillStyle = 'rgba(255,60,50,1)';
      x.beginPath(); x.arc(32, 32, 2.6, 0, Math.PI * 2); x.fill();
    }
    _retTexCache[kind] = new THREE.CanvasTexture(c);
    return _retTexCache[kind];
  }

  /* ===================== 枪口装置 ===================== */
  function buildMuzzle(id, tipZ, detail, scale) {
    const g = new THREE.Group();
    const s = scale || 1;
    const m = scheme('black');
    const D = detail === 'high';
    if (!id || id === 'none') {
      // 枪口螺纹 + 保护帽
      cylZ(g, STEEL, 0.0115 * s, 0.0105 * s, 0.032, 0, 0, tipZ + 0.014, 20);
      cylZ(g, m.body2, 0.0125 * s, 0.0115 * s, 0.012, 0, 0, tipZ + 0.03, 20);
      return g;
    }
    if (id === 'flash') {
      // 三叉消焰器
      cylZ(g, m.body2, 0.0155 * s, 0.0145 * s, 0.028, 0, 0, tipZ + 0.014, 20);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        const px = Math.cos(a) * 0.011 * s, py = Math.sin(a) * 0.011 * s;
        box(g, m.body2, 0.006 * s, 0.007 * s, 0.046, px, py, tipZ + 0.048, 0, 0, a);
        box(g, DARK, 0.004 * s, 0.009 * s, 0.02, px, py, tipZ + 0.032, 0, 0, a);
      }
      cylZ(g, DARK, 0.0158 * s, 0.0158 * s, 0.006, 0, 0, tipZ + 0.008, 20);
      cylZ(g, hollow(DARK), 0.009 * s, 0.009 * s, 0.008, 0, 0, tipZ + 0.07, 16, true);
      if (D) ringZ(g, STEEL, 0.0105 * s, 0.0148 * s, 0, 0, tipZ + 0.0662, 20);
    } else if (id === 'comp') {
      // 补偿器：顶部泄气孔 + 侧面导流槽
      box(g, m.body2, 0.036 * s, 0.034 * s, 0.062, 0, 0, tipZ + 0.031);
      box(g, m.body2, 0.028 * s, 0.008 * s, 0.066, 0, 0.019 * s, tipZ + 0.031);
      for (let i = 0; i < 3; i++) {
        box(g, DARK, 0.02 * s, 0.007 * s, 0.011, 0, 0.016 * s, tipZ + 0.014 + i * 0.016);
        box(g, DARK, 0.006, 0.014 * s, 0.012, 0.018 * s, 0.001, tipZ + 0.016 + i * 0.016);
        box(g, DARK, 0.006, 0.014 * s, 0.012, -0.018 * s, 0.001, tipZ + 0.016 + i * 0.016);
      }
      box(g, DARK, 0.03 * s, 0.03 * s, 0.006, 0, 0, tipZ + 0.062);
      if (D) {
        cylZ(g, hollow(DARK), 0.0095 * s, 0.0095 * s, 0.01, 0, 0, tipZ + 0.0605, 16, true);
        ringZ(g, STEEL, 0.0105 * s, 0.0155 * s, 0, 0, tipZ + 0.0598, 20);
        box(g, m.rail, 0.008, 0.008, 0.02, 0.021 * s, -0.002, tipZ + 0.05);
      }
    } else if (id === 'suppressor') {
      // 消音器：主体 + 滚花环 + 前后端盖 + 警示环
      cylZ(g, m.body2, 0.027 * s, 0.027 * s, 0.168, 0, 0, tipZ + 0.086, 24);
      cylZ(g, m.rail, 0.0285 * s, 0.0285 * s, 0.012, 0, 0, tipZ + 0.014, 24);
      for (let i = 0; i < 6; i++) {
        cylZ(g, DARK, 0.028 * s, 0.028 * s, 0.004, 0, 0, tipZ + 0.03 + i * 0.026, 24);
      }
      cylZ(g, m.rail, 0.0285 * s, 0.0285 * s, 0.014, 0, 0, tipZ + 0.158, 24);
      cylZ(g, hollow(DARK), 0.0285 * s, 0.0285 * s, 0.012, 0, 0, tipZ + 0.168, 24, true);
      if (D) {
        ringZ(g, DARK, 0.011 * s, 0.0288 * s, 0, 0, tipZ + 0.1742, 24);
        cylZ(g, hollow(DARK), 0.0105 * s, 0.0105 * s, 0.05, 0, 0, tipZ + 0.176, 18, true);
        // 警示环（红环）
        const warn = M('warn', { color: 0xb03a2a, metalness: 0.3, roughness: 0.6 });
        cylZ(g, warn, 0.0283 * s, 0.0283 * s, 0.006, 0, 0, tipZ + 0.052, 24);
      }
    }
    return g;
  }

  /* ===================== 前握把 ===================== */
  function buildGrip(id, z, detail) {
    const g = new THREE.Group();
    const m = scheme('black');
    const D = detail === 'high';
    if (!id || id === 'none') return g;
    // M-LOK 底座
    box(g, m.rail, 0.026, 0.008, 0.042, 0, -0.006, z);
    cylY(g, STEEL, 0.0035, 0.0035, 0.004, -0.009, -0.011, z - 0.012, 8);
    cylY(g, STEEL, 0.0035, 0.0035, 0.004, 0.009, -0.011, z - 0.012, 8);
    if (id === 'vertical') {
      box(g, m.poly, 0.028, 0.014, 0.03, 0, -0.016, z);
      cylY(g, m.poly, 0.0135, 0.016, 0.072, 0, -0.056, z, 16);
      box(g, m.poly, 0.031, 0.012, 0.032, 0, -0.094, z);
      if (D) {
        for (let i = 0; i < 4; i++) cylY(g, RUBBER, 0.0168, 0.0168, 0.0045, 0, -0.03 - i * 0.016, z, 16);
        // 底部 QD 孔
        cylY(g, DARK, 0.006, 0.006, 0.004, 0, -0.1, z, 10);
        box(g, DARK, 0.006, 0.006, 0.02, 0, -0.098, z);
      }
    } else if (id === 'angled') {
      const b = box(g, m.poly, 0.026, 0.078, 0.034, 0, -0.042, z + 0.008, 0.55, 0, 0);
      b.position.z = z + 0.012;
      box(g, m.poly, 0.03, 0.016, 0.05, 0, -0.078, z + 0.034, 0.35, 0, 0);
      if (D) {
        for (let i = 0; i < 3; i++) box(g, RUBBER, 0.028, 0.006, 0.03, 0, -0.028 - i * 0.018, z - 0.002 + i * 0.008, 0.55, 0, 0);
      }
    } else if (id === 'light') {
      box(g, m.poly, 0.024, 0.058, 0.028, 0, -0.04, z, 0.2, 0, 0);
      box(g, m.poly, 0.032, 0.012, 0.038, 0, -0.07, z + 0.008);
      if (D) {
        for (let i = 0; i < 3; i++) box(g, RUBBER, 0.026, 0.006, 0.026, 0, -0.03 - i * 0.016, z - 0.006 - i * 0.004, 0.2, 0, 0);
      }
    }
    return g;
  }

  /* ===================== 镭射指示器 ===================== */
  function buildLaser(z) {
    const g = new THREE.Group();
    const m = scheme('black');
    box(g, m.rail, 0.024, 0.008, 0.056, 0, 0.002, z);
    // 主体（PEQ 风格）
    box(g, m.body2, 0.036, 0.026, 0.062, 0, 0.014, z - 0.006);
    box(g, m.body2, 0.03, 0.02, 0.03, 0, 0.014, z - 0.05);
    // 红外镜头 + 可见激光镜头
    const ir = add(g, gCyl(0.0085, 0.0085, 0.004, 16), DARK, -0.008, 0.016, z - 0.066);
    ir.rotation.x = Math.PI / 2;
    const vis = add(g, gCyl(0.006, 0.006, 0.003, 16), LASER_R, 0.009, 0.016, z - 0.066);
    vis.rotation.x = Math.PI / 2;
    // 调节旋钮 + 开关
    cylY(g, DARK, 0.006, 0.006, 0.008, -0.014, 0.03, z + 0.004, 10);
    cylX(g, DARK, 0.007, 0.008, 0.019, 0.014, z - 0.02, 10);
    box(g, RUBBER, 0.012, 0.014, 0.016, 0.02, 0.002, z + 0.016);
    return g;
  }

  /* ===================== 弹匣 ===================== */
  function buildMagazine(type, cfg, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';
    if (type === 'belt') return g;

    if (type === 'stanag' || type === 'ak' || type === 'scar' || type === 'val') {
      const tilt = type === 'ak' ? 0.26 : (type === 'scar' ? 0.15 : 0.11);
      const w = type === 'scar' ? 0.031 : 0.0265;
      const d = type === 'ak' ? 0.063 : 0.072;
      const len = type === 'ak' ? 0.198 : (type === 'scar' ? 0.186 : 0.172);
      const pivot = new THREE.Group();
      pivot.position.set(0, -0.09, -0.002);
      pivot.rotation.x = tilt;
      g.add(pivot);
      // 主体（带轻微前弯）
      box(pivot, m.poly, w, len, d, 0, -len / 2, 0);
      box(pivot, m.poly, w + 0.0026, len * 0.92, d * 0.86, 0, -len / 2 - 0.004, -0.004);
      // 侧加强筋
      box(pivot, m.body2, w + 0.0018, len * 0.86, d * 0.3, 0, -len / 2, 0);
      // 前部防滑纹
      if (D) {
        for (let i = 0; i < 3; i++) {
          box(pivot, m.body2, w + 0.0028, 0.0022, d * 0.72, 0, -len * 0.16 - i * 0.016, 0);
          box(pivot, m.body2, w + 0.0028, 0.0022, d * 0.72, 0, -len * 0.7 - i * 0.016, 0);
        }
        // 侧向加强棱（纵向）
        box(pivot, m.body2, w + 0.0022, len * 0.8, 0.006, 0, -len * 0.46, d * 0.36);
        box(pivot, m.body2, w + 0.0022, len * 0.8, 0.006, 0, -len * 0.46, -d * 0.36);
        // 观察孔
        for (let i = 0; i < 3; i++) {
          box(pivot, DARK, w + 0.0026, 0.006, 0.006, 0, -len * 0.34 - i * 0.028, -d * 0.28);
          box(pivot, DARK, w + 0.0026, 0.006, 0.006, 0, -len * 0.34 - i * 0.028, d * 0.28);
        }
      }
      // 底板 + 底板卡扣
      box(pivot, m.body2, w + 0.0075, 0.017, d + 0.008, 0, -len - 0.004, 0);
      box(pivot, DARK, w * 0.5, 0.008, d + 0.01, 0, -len - 0.012, 0);
      if (D) {
        box(pivot, m.body2, w + 0.002, 0.012, 0.012, 0, -len + 0.008, -d * 0.5 - 0.002);
      }
      // 弹匣井卡榫
      box(g, m.body2, w + 0.008, 0.019, d + 0.009, 0, -0.104, 0.002);
      if (D) box(g, STEEL, 0.012, 0.008, 0.006, w * 0.5 + 0.004, -0.1, 0.03);
    } else if (type === 'mp5') {
      // 弧形弹匣：分段旋转
      const n = 6;
      for (let i = 0; i < n; i++) {
        const ang = -i * 0.13;
        const b = box(g, m.poly, 0.024, 0.046, 0.05, 0, -0.118 - i * 0.038, -0.004 - i * 0.014, ang, 0, 0);
        if (D && i % 2 === 0) box(g, DARK, 0.026, 0.005, 0.052, 0, -0.118 - i * 0.038, -0.004 - i * 0.014, ang, 0, 0);
      }
      box(g, m.body2, 0.028, 0.012, 0.056, 0, -0.32, 0.02, -0.5, 0, 0);
    } else if (type === 'vec') {
      box(g, m.poly, 0.031, 0.135, 0.052, 0, -0.172, 0.004, 0.05, 0, 0);
      box(g, m.body2, 0.033, 0.014, 0.054, 0, -0.238, 0.012);
      if (D) {
        box(g, DARK, 0.033, 0.006, 0.03, 0, -0.19, 0.004);
        box(g, DARK, 0.033, 0.006, 0.03, 0, -0.21, 0.008);
      }
    } else if (type === 'bolt') {
      box(g, m.body2, 0.028, 0.05, 0.072, 0, -0.118, -0.01);
      box(g, DARK, 0.03, 0.008, 0.076, 0, -0.094, -0.01);
      if (D) box(g, STEEL, 0.008, 0.012, 0.006, 0.016, -0.13, -0.04);
    } else if (type === 'pistol') {
      box(g, m.poly, 0.026, 0.1, 0.042, 0, -0.075, 0.035, 0.12, 0, 0);
      box(g, DARK, 0.03, 0.01, 0.046, 0, -0.128, 0.042);
      if (D) {
        for (let i = 0; i < 3; i++) box(g, DARK, 0.028, 0.005, 0.043, 0, -0.06 - i * 0.02, 0.036, 0.12, 0, 0);
      }
    }
    return g;
  }

  /* ===================== 枪托 ===================== */
  function buildStock(type, cfg, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';

    if (type === 'ctr') {
      // 缓冲管 + 卡箍 + 铸造型端板
      cylZ(g, m.body2, 0.0162, 0.0162, 0.15, 0, 0.004, 0.216, 22);
      cylZ(g, m.rail, 0.0195, 0.0195, 0.016, 0, 0.004, 0.148, 22);
      box(g, m.rail, 0.046, 0.032, 0.009, 0, 0.0, 0.156);
      if (D) cylZ(g, DARK, 0.0172, 0.0172, 0.004, 0, 0.004, 0.183, 22);
      // 托体：前部收窄的斜肩 + 主体 + 前端卡箍
      box(g, m.poly, 0.038, 0.052, 0.062, 0, -0.004, 0.238, 0.2, 0, 0);
      box(g, m.poly, 0.043, 0.076, 0.112, 0, -0.008, 0.307);
      cylZ(g, m.poly, 0.0225, 0.0225, 0.02, 0, 0.004, 0.262, 18);
      if (D) box(g, DARK, 0.02, 0.012, 0.008, 0, -0.044, 0.246);
      // 后踵收圆
      box(g, m.poly, 0.041, 0.02, 0.028, 0, -0.036, 0.358, -0.35, 0, 0);
      // 面部斜面（贴腮处）
      box(g, m.poly, 0.041, 0.02, 0.09, 0, 0.032, 0.302, -0.12, 0, 0);
      box(g, m.poly, 0.038, 0.012, 0.062, 0, 0.043, 0.318, -0.1, 0, 0);
      // 后托底板 + 缓冲垫
      box(g, RUBBER, 0.046, 0.086, 0.016, 0, -0.008, 0.366);
      if (D) {
        for (let i = 0; i < 4; i++) box(g, DARK, 0.042, 0.006, 0.004, 0, -0.032 + i * 0.018, 0.375);
        // 调节扳手（下方）
        box(g, m.body2, 0.012, 0.018, 0.028, 0, -0.046, 0.258, 0, 0, 0);
        box(g, RUBBER, 0.014, 0.012, 0.016, 0, -0.058, 0.262);
        // 背带槽 + QD 孔
        box(g, DARK, 0.008, 0.026, 0.034, -0.023, -0.004, 0.312);
        qdPoint(g, STEEL, 0.024, -0.028, 0.322, Math.PI / 2);
      }
    } else if (type === 'tactical') {
      cylZ(g, m.body2, 0.0155, 0.0155, 0.12, 0, 0.004, 0.208, 20);
      cylZ(g, m.rail, 0.0195, 0.0195, 0.014, 0, 0.004, 0.15, 20);
      box(g, m.poly, 0.048, 0.088, 0.158, 0, -0.008, 0.295);
      box(g, m.poly, 0.043, 0.038, 0.1, 0, 0.04, 0.28);
      box(g, RUBBER, 0.051, 0.102, 0.018, 0, -0.008, 0.378);
      if (D) {
        for (let i = 0; i < 4; i++) box(g, DARK, 0.049, 0.006, 0.005, 0, -0.04 + i * 0.02, 0.387);
        for (let i = 0; i < 3; i++) box(g, DARK, 0.006, 0.05, 0.008, 0.025, -0.01, 0.25 + i * 0.032);
        qdPoint(g, STEEL, -0.027, -0.03, 0.33, Math.PI / 2);
      }
    } else if (type === 'none') {
      cylZ(g, m.body2, 0.0145, 0.0145, 0.062, 0, 0.004, 0.192, 18);
      cylZ(g, m.rail, 0.0185, 0.0185, 0.012, 0, 0.004, 0.156, 18);
      box(g, RUBBER, 0.034, 0.05, 0.012, 0, 0.004, 0.222);
    } else if (type === 'ak') {
      cylZ(g, m.body2, 0.0135, 0.0135, 0.09, 0, 0.004, 0.2, 16);
      box(g, m.poly, 0.038, 0.082, 0.162, 0, -0.012, 0.3, 0.03, 0, 0);
      box(g, RUBBER, 0.04, 0.09, 0.013, 0, -0.014, 0.379);
      box(g, m.body2, 0.03, 0.012, 0.112, 0, 0.033, 0.28);
      if (D) {
        box(g, m.body2, 0.026, 0.018, 0.03, 0, 0.004, 0.19);
        for (let i = 0; i < 3; i++) box(g, DARK, 0.04, 0.005, 0.006, 0, -0.04 + i * 0.022, 0.383);
        qdPoint(g, STEEL, -0.021, -0.03, 0.33, Math.PI / 2);
      }
    } else if (type === 'scar') {
      cylZ(g, m.body2, 0.0145, 0.0145, 0.09, 0, 0.004, 0.2, 18);
      box(g, m.poly, 0.045, 0.078, 0.152, 0, -0.006, 0.29);
      box(g, m.poly, 0.041, 0.03, 0.082, 0, 0.033, 0.278);
      box(g, RUBBER, 0.049, 0.092, 0.015, 0, -0.006, 0.367);
      if (D) {
        box(g, m.body2, 0.014, 0.02, 0.02, 0.026, 0.02, 0.24);
        box(g, DARK, 0.006, 0.014, 0.03, 0.028, 0.0, 0.3);
        qdPoint(g, STEEL, -0.026, -0.028, 0.32, Math.PI / 2);
      }
    } else if (type === 'val') {
      box(g, m.body2, 0.036, 0.072, 0.022, 0, -0.006, 0.19);
      // 骨架托
      box(g, STEEL, 0.008, 0.008, 0.162, 0.014, 0.03, 0.272);
      box(g, STEEL, 0.008, 0.008, 0.162, -0.014, 0.03, 0.272);
      box(g, STEEL, 0.008, 0.008, 0.162, 0.014, -0.05, 0.272);
      box(g, STEEL, 0.008, 0.008, 0.162, -0.014, -0.05, 0.272);
      box(g, m.poly, 0.042, 0.092, 0.015, 0, -0.01, 0.353);
      if (D) {
        box(g, m.body2, 0.036, 0.012, 0.03, 0, 0.036, 0.24);
        box(g, RUBBER, 0.03, 0.03, 0.006, 0, 0.03, 0.35);
      }
    } else if (type === 'pkm') {
      box(g, m.poly, 0.038, 0.082, 0.182, 0, -0.02, 0.3, 0.05, 0, 0);
      box(g, m.body2, 0.023, 0.02, 0.132, 0, 0.023, 0.28);
      box(g, RUBBER, 0.04, 0.09, 0.015, 0, -0.022, 0.389);
      if (D) {
        box(g, m.body2, 0.03, 0.014, 0.04, 0, 0.035, 0.21);
        for (let i = 0; i < 3; i++) box(g, DARK, 0.041, 0.005, 0.006, 0, -0.05 + i * 0.026, 0.395);
      }
    } else if (type === 'bolt') {
      box(g, m.poly, 0.044, 0.092, 0.284, 0, -0.035, 0.24, 0.06, 0, 0);
      box(g, m.poly, 0.037, 0.056, 0.102, 0, 0.031, 0.2);
      box(g, RUBBER, 0.047, 0.112, 0.019, 0, -0.04, 0.387);
      if (D) {
        box(g, m.body2, 0.031, 0.012, 0.092, 0, 0.061, 0.185);
        // 可调腮托
        box(g, m.body2, 0.034, 0.014, 0.08, 0, 0.068, 0.26);
        box(g, DARK, 0.008, 0.014, 0.012, 0.02, 0.055, 0.25);
        qdPoint(g, STEEL, -0.024, -0.03, 0.34, Math.PI / 2);
      }
    } else if (type === 'awm') {
      box(g, m.poly, 0.046, 0.102, 0.302, 0, -0.04, 0.25, 0.05, 0, 0);
      box(g, m.poly, 0.039, 0.062, 0.122, 0, 0.026, 0.19);
      box(g, RUBBER, 0.049, 0.122, 0.021, 0, -0.045, 0.401);
      if (D) {
        box(g, m.body2, 0.051, 0.012, 0.062, 0, 0.052, 0.33);
        box(g, m.body2, 0.032, 0.02, 0.03, 0.02, 0.0, 0.36);
        // 托底调节旋钮
        cylX(g, STEEL, 0.008, 0.02, 0, -0.005, 0.4, 12);
        box(g, m.body2, 0.03, 0.014, 0.05, 0, 0.058, 0.24);
      }
    } else if (type === 'vec') {
      box(g, m.body2, 0.012, 0.012, 0.152, 0.018, 0.012, 0.24);
      box(g, m.body2, 0.012, 0.012, 0.152, -0.018, 0.012, 0.24);
      box(g, m.poly, 0.042, 0.062, 0.017, 0, 0.006, 0.319);
      if (D) box(g, RUBBER, 0.034, 0.05, 0.006, 0, 0.006, 0.328);
    } else if (type === 'mp5') {
      box(g, m.body2, 0.012, 0.012, 0.132, 0.016, 0.01, 0.24);
      box(g, m.body2, 0.012, 0.012, 0.132, -0.016, 0.01, 0.24);
      box(g, m.poly, 0.038, 0.056, 0.017, 0, 0.004, 0.311);
      box(g, m.body2, 0.03, 0.012, 0.102, 0, -0.024, 0.25);
      if (D) box(g, RUBBER, 0.032, 0.044, 0.006, 0, 0.004, 0.32);
    }
    return g;
  }

  /* ===================== 枪身：AR 系 ===================== */
  function buildARBody(g, cfg, detail) {
    const m = scheme(cfg.color);
    const D = detail === 'high';

    /* ---------- 上机匣 ---------- */
    box(g, m.body, 0.048, 0.058, 0.30, 0, 0.016, -0.005);
    box(g, m.body2, 0.05, 0.009, 0.288, 0, 0.0455, -0.005);
    // 前端加强环 + 后端
    box(g, m.body, 0.051, 0.022, 0.03, 0, 0.028, -0.147);
    box(g, m.body2, 0.05, 0.05, 0.026, 0, 0.014, 0.145);
    // 侧面减重槽
    if (D) {
      box(g, m.body2, 0.0016, 0.016, 0.104, 0.0243, 0.016, -0.05);
      box(g, m.body2, 0.0016, 0.016, 0.104, -0.0243, 0.016, -0.05);
      box(g, m.body2, 0.0016, 0.008, 0.14, 0.0243, 0.038, -0.02);
      box(g, m.body2, 0.0016, 0.008, 0.14, -0.0243, 0.038, -0.02);
    }
    // 抛壳窗 + 防尘盖
    box(g, DARK, 0.005, 0.026, 0.064, 0.0232, 0.016, 0.004);
    box(g, m.body2, 0.005, 0.03, 0.068, 0.0256, 0.013, 0.004, 0, 0, 0.07);
    box(g, m.rail, 0.003, 0.005, 0.06, 0.0268, 0.001, 0.004);
    // 抛壳挡板
    box(g, m.body2, 0.015, 0.017, 0.02, 0.022, 0.031, 0.045, 0, 0, 0.5);
    // 辅助推机柄
    cylX(g, m.rail, 0.0078, 0.023, 0.028, 0.005, 0.088, 14);
    cylX(g, DARK, 0.0055, 0.004, 0.0418, 0.005, 0.088, 10);
    // 拉机柄 + 锁扣
    box(g, m.body2, 0.054, 0.013, 0.022, 0, 0.0455, 0.152);
    box(g, m.body2, 0.03, 0.01, 0.014, 0, 0.0455, 0.166);
    box(g, DARK, 0.02, 0.011, 0.026, 0.03, 0.044, 0.156, 0, 0.25, -0.2);
    // 上机匣尾 / 缓冲管接口
    cylZ(g, m.body2, 0.0195, 0.0195, 0.038, 0, 0.012, 0.166, 20);
    cylZ(g, m.rail, 0.0205, 0.0205, 0.008, 0, 0.012, 0.184, 20);

    /* ---------- 下机匣 ---------- */
    box(g, m.body2, 0.044, 0.062, 0.19, 0, -0.03, 0.035);
    box(g, m.body, 0.046, 0.03, 0.05, 0, -0.05, 0.11);
    // 弹匣井（外扩喇叭口）
    box(g, m.body2, 0.042, 0.05, 0.09, 0, -0.056, -0.004, 0.05, 0, 0);
    box(g, m.body, 0.05, 0.014, 0.096, 0, -0.082, -0.004);
    box(g, DARK, 0.043, 0.006, 0.088, 0, -0.088, -0.004);
    // 弹匣释放按钮 + 空仓挂机
    box(g, m.body2, 0.01, 0.014, 0.018, 0.024, -0.052, 0.02);
    box(g, DARK, 0.006, 0.012, 0.022, 0.026, -0.052, 0.02);
    box(g, m.body2, 0.006, 0.012, 0.034, -0.024, -0.028, 0.045);
    // 快慢机（两侧） + 标记
    cylX(g, m.body2, 0.009, 0.01, -0.025, -0.004, 0.062, 12);
    box(g, DARK, 0.012, 0.008, 0.032, -0.03, -0.004, 0.05, 0, 0.4, 0);
    cylX(g, m.body2, 0.0085, 0.008, 0.025, -0.004, 0.062, 12);
    box(g, DARK, 0.01, 0.007, 0.03, 0.028, -0.004, 0.05, 0, -0.4, 0);
    if (D) {
      box(g, M('engrave', { color: 0x9a9a92, metalness: 0.4, roughness: 0.6 }), 0.001, 0.006, 0.026, 0.0225, -0.01, 0.085);
    }
    // 扳机护圈
    box(g, m.body2, 0.024, 0.006, 0.007, 0, -0.06, 0.006);
    box(g, m.body2, 0.024, 0.005, 0.05, 0, -0.084, 0.031);
    box(g, m.body2, 0.024, 0.032, 0.006, 0, -0.068, 0.058);
    box(g, m.body2, 0.007, 0.007, 0.046, 0.011, -0.082, 0.031);
    // 扳机（弧形）
    box(g, DARK, 0.0075, 0.026, 0.007, 0, -0.062, 0.032, 0.3, 0, 0);
    box(g, DARK, 0.0075, 0.012, 0.008, 0, -0.074, 0.036, 0.6, 0, 0);
    // 握把（带指槽与底板）
    const grip = box(g, m.poly, 0.036, 0.116, 0.056, 0, -0.1, 0.1, 0.3, 0, 0);
    grip.position.z = 0.1;
    // 掌托膨起 + 尾部手挡
    box(g, m.poly, 0.04, 0.05, 0.062, 0, -0.062, 0.086, 0.3, 0, 0);
    box(g, m.poly, 0.031, 0.018, 0.054, 0, -0.154, 0.129, 0.3, 0, 0);
    box(g, DARK, 0.032, 0.007, 0.056, 0, -0.163, 0.132, 0.3, 0, 0);
    if (D) {
      for (let i = 0; i < 5; i++) {
        box(g, RUBBER, 0.036, 0.007, 0.014, 0, -0.072 - i * 0.018, 0.078 + i * 0.006, 0.32, 0, 0);
      }
      // 后部防滑纹
      for (let i = 0; i < 4; i++) box(g, DARK, 0.006, 0.05, 0.006, -0.016, -0.1, 0.075 + i * 0.012, 0.32, 0, 0);
      // 机匣销
      cylX(g, STEEL, 0.0042, 0.05, 0.022, -0.03, 0.08, 10);
      cylX(g, STEEL, 0.0042, 0.05, 0.022, -0.03, -0.02, 10);
      cylX(g, DARK, 0.0052, 0.004, 0.0268, -0.03, 0.08, 10);
      screws(g, [[0.024, -0.055, 0.135], [-0.024, -0.055, 0.135]], detail);
    }
    return { magwellY: -0.075 };
  }

  /* ===================== 护木 ===================== */
  function buildHandguard(g, cfg, hgLen, detail) {
    const m = scheme(cfg.color);
    const D = detail === 'high';
    const z0 = -0.155;
    const z1 = -(0.155 + hgLen);
    const cz = (z0 + z1) / 2;

    if (cfg.handguard === 'ak') {
      box(g, m.poly, 0.052, 0.05, hgLen, 0, 0.006, cz);
      box(g, m.poly, 0.03, 0.028, hgLen * 0.9, 0, -0.028, cz, 0.05, 0, 0);
      // 护木散热槽
      if (D) {
        for (let i = 0; i < 6; i++) {
          const z = z0 + (z1 - z0) * (i + 0.5) / 6;
          box(g, DARK, 0.054, 0.004, 0.012, 0, 0.026, z);
          box(g, DARK, 0.004, 0.02, 0.012, 0.0265, 0.008, z);
          box(g, DARK, 0.004, 0.02, 0.012, -0.0265, 0.008, z);
        }
        // 前端护木帽
        box(g, m.rail, 0.048, 0.046, 0.012, 0, 0.006, z1 + 0.006);
      }
      return { z1: z1 };
    }

    if (cfg.handguard === 'val') {
      box(g, m.body2, 0.05, 0.058, hgLen, 0, 0.004, cz);
      for (let i = 0; i < 8; i++) {
        box(g, DARK, 0.054, 0.011, 0.006, 0, 0.004, z0 + (z1 - z0) * (i + 0.5) / 8);
      }
      if (D) {
        box(g, m.rail, 0.02, 0.008, hgLen * 0.8, 0, 0.036, cz);
        for (let i = 0; i < 5; i++) box(g, m.rail, 0.021, 0.006, 0.01, 0, 0.042, z0 + (z1 - z0) * (i + 0.5) / 5);
      }
      return { z1: z1 };
    }

    // 八角形护木：主体 + 四角倒角
    box(g, m.body, 0.044, 0.05, hgLen, 0, 0.006, cz);
    const ch = 0.0125;
    box(g, m.body2, ch, ch, hgLen, 0.0235, 0.0255, cz, 0, 0, Math.PI / 4);
    box(g, m.body2, ch, ch, hgLen, -0.0235, 0.0255, cz, 0, 0, Math.PI / 4);
    box(g, m.body2, ch, ch, hgLen, 0.0235, -0.0145, cz, 0, 0, Math.PI / 4);
    box(g, m.body2, ch, ch, hgLen, -0.0235, -0.0145, cz, 0, 0, Math.PI / 4);
    // 顶部导轨座
    box(g, m.body2, 0.026, 0.008, hgLen - 0.01, 0, 0.034, cz);
    // M-LOK：左右 + 下方
    mlokSlots(g, 0.0238, -0.004, z0 - 0.03, z1 + 0.03, 1, detail, D ? 4 : 3);
    mlokSlots(g, 0.0238, -0.004, z0 - 0.03, z1 + 0.03, -1, detail, D ? 4 : 3);
    if (D) {
      for (let i = 0; i < 5; i++) {
        const z = z0 - 0.02 + (z1 - z0 + 0.04) * (i + 0.5) / 5;
        box(g, DARK, 0.032, 0.004, 0.03, 0, -0.0192, z);
        box(g, DARK, 0.019, 0.002, 0.034, 0, -0.0212, z);
      }
    }
    // 枪管螺母 + 护木固定环
    cylZ(g, m.rail, 0.0235, 0.0235, 0.024, 0, 0.004, z0 + 0.006, 20);
    cylZ(g, m.body2, 0.025, 0.025, 0.008, 0, 0.004, z0 - 0.006, 20);
    if (D) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        box(g, DARK, 0.005, 0.005, 0.012, Math.cos(a) * 0.0215, 0.004 + Math.sin(a) * 0.0215, z0 - 0.016);
      }
      // 前端 QD 背带孔
      qdPoint(g, STEEL, 0.0225, -0.008, z1 + 0.03, Math.PI / 2);
      // 前端防撞环
      box(g, m.body2, 0.05, 0.05, 0.01, 0, 0.006, z1 + 0.005);
    }
    return { z1: z1 };
  }

  /* ===================== 组装 AR / AK / SCAR ===================== */
  function buildAR(cfg, att, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';
    const isAK = cfg.kind === 'ak';
    const isScar = cfg.handguard === 'scar';
    const barrelLen = Math.max(0.12, cfg.barrelLen + (att.barrel === 'long' ? 0.1 : att.barrel === 'short' ? -0.08 : 0));
    const hgLen = Math.max(0.1, (isAK ? 0.2 : 0.215) + (att.barrel === 'long' ? 0.1 : att.barrel === 'short' ? -0.08 : 0));

    buildARBody(g, cfg, detail);
    const hg = buildHandguard(g, cfg, hgLen, detail);

    /* ---------- 枪管组 ---------- */
    const bz0 = -0.155;
    const bz1 = -(0.155 + barrelLen);
    // 膛室（粗）
    cylZ(g, STEEL, 0.013, 0.0125, 0.06, 0, 0, bz0 - 0.03, 24);
    // 主枪管（中段）
    cylZ(g, m.body2, 0.0112, 0.0102, barrelLen * 0.62, 0, 0, bz0 - barrelLen * 0.35, 24);
    // 前段（细）+ 枪口螺纹
    cylZ(g, STEEL, 0.0098, 0.0092, barrelLen * 0.34, 0, 0, bz0 - barrelLen * 0.78, 24);
    cylZ(g, DARK, 0.0118, 0.0118, 0.012, 0, 0, bz1 + 0.006, 20);
    // 导气箍 + 导气管
    if (barrelLen > 0.2) {
      box(g, m.body2, 0.028, 0.03, 0.03, 0, 0.012, bz1 + 0.078);
      box(g, DARK, 0.012, 0.02, 0.034, 0, 0.022, bz1 + 0.078);
      cylZ(g, STEEL, 0.0038, 0.0038, hgLen * 0.72, 0, 0.027, (bz0 + bz1) / 2 + 0.055, 10);
      if (D) {
        box(g, STEEL, 0.006, 0.008, 0.01, 0, 0.03, bz1 + 0.062);
        screws(g, [[0.014, 0.006, bz1 + 0.088], [-0.014, 0.006, bz1 + 0.088]], detail);
      }
    }
    // 前准星（机械瞄具时）
    if (att.optic === 'iron') {
      box(g, m.rail, 0.022, 0.01, 0.024, 0, 0.028, bz1 + 0.05);
      box(g, m.body2, 0.007, 0.03, 0.008, -0.009, 0.046, bz1 + 0.05);
      box(g, m.body2, 0.007, 0.03, 0.008, 0.009, 0.046, bz1 + 0.05);
      box(g, m.body2, 0.026, 0.007, 0.008, 0, 0.061, bz1 + 0.05);
      box(g, DARK, 0.003, 0.012, 0.005, 0, 0.055, bz1 + 0.05);
    }
    // 顶部导轨
    if (cfg.rail) {
      picatinny(g, 0.05, -0.148, 0.14, 0.022, m.rail, detail);
      if (att.grip !== 'none' || att.laser === 'laser') picatinny(g, 0.05, hg.z1 + 0.03, -0.165, 0.022, m.rail, detail);
    }
    // 枪口
    if (!cfg.integral) {
      const mz = buildMuzzle(att.muzzle, bz1, detail, 1);
      g.add(mz);
      const mo = new THREE.Object3D();
      mo.position.set(0, 0, bz1 - (att.muzzle === 'suppressor' ? 0.17 : 0.065));
      g.add(mo);
      g.userData.muzzle = mo;
    } else {
      // 一体消音（AS VAL）
      cylZ(g, m.body2, 0.023, 0.023, 0.23, 0, 0, bz1 - 0.1, 20);
      for (let i = 0; i < 5; i++) box(g, DARK, 0.048, 0.006, 0.008, 0, 0, bz1 - 0.02 - i * 0.045);
      if (D) {
        cylZ(g, hollow(DARK), 0.0105, 0.0105, 0.01, 0, 0, bz1 - 0.214, 16, true);
        ringZ(g, DARK, 0.011, 0.0235, 0, 0, bz1 - 0.209, 20);
      }
      const mo = new THREE.Object3D();
      mo.position.set(0, 0, bz1 - 0.21);
      g.add(mo);
      g.userData.muzzle = mo;
    }
    // 握把 / 镭射 / 弹匣 / 枪托
    g.add(buildGrip(att.grip, hg.z1 + 0.075, detail));
    if (att.laser === 'laser') g.add(buildLaser(hg.z1 + 0.06));
    const mag = buildMagazine(cfg.mag, cfg, detail);
    mag.position.set(0, 0, 0.005);
    g.add(mag);
    g.userData.mag = mag;
    g.add(buildStock(att.stock === 'std' ? cfg.stock : att.stock, cfg, detail));
    // 瞄具
    const optic = buildOptic(att.optic, detail);
    optic.position.set(0, 0.0, -0.02);
    g.add(optic);
    // 抛壳点
    const ej = new THREE.Object3D();
    ej.position.set(0.03, 0.03, 0.02);
    g.add(ej);
    g.userData.eject = ej;
    g.userData.gripPoint = new THREE.Vector3(0, -0.11, 0.1);
    g.userData.forePoint = new THREE.Vector3(0, -0.04, hg.z1 + 0.08);
    return g;
  }

  /* ===================== 冲锋枪 ===================== */
  function buildSMG(cfg, att, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';
    const isVec = cfg.mag === 'vec';
    const barrelLen = Math.max(0.1, cfg.barrelLen + (att.barrel === 'long' ? 0.08 : att.barrel === 'short' ? -0.06 : 0));
    if (isVec) {
      box(g, m.body, 0.05, 0.07, 0.26, 0, 0.01, 0.0);
      box(g, m.body2, 0.046, 0.05, 0.1, 0, -0.03, 0.06, -0.2, 0, 0);
      box(g, m.poly, 0.044, 0.09, 0.06, 0, -0.075, 0.1, 0.2, 0, 0);
      if (D) {
        box(g, m.body2, 0.052, 0.008, 0.2, 0, 0.038, -0.01);
        for (let i = 0; i < 4; i++) box(g, DARK, 0.004, 0.03, 0.05, 0.026, 0.006, -0.06 + i * 0.06);
        // 拉机柄
        box(g, m.rail, 0.014, 0.012, 0.03, 0.03, 0.03, 0.075, 0, 0, 0.3);
      }
    } else {
      // MP5 式圆管机匣
      cylZ(g, m.body, 0.026, 0.026, 0.26, 0, 0.012, 0.0, 24);
      box(g, m.body2, 0.04, 0.05, 0.16, 0, -0.024, 0.02);
      box(g, m.poly, 0.036, 0.09, 0.05, 0, -0.078, 0.1, 0.2, 0, 0);
      box(g, m.body2, 0.042, 0.012, 0.26, 0, 0.036, 0.0);
      if (D) {
        cylZ(g, m.body2, 0.027, 0.027, 0.014, 0, 0.012, -0.118, 24);
        cylZ(g, m.body2, 0.027, 0.027, 0.012, 0, 0.012, 0.118, 24);
        // 拉机柄管
        cylZ(g, m.rail, 0.011, 0.011, 0.08, 0, 0.038, -0.06, 16);
        box(g, m.body2, 0.022, 0.01, 0.02, 0, 0.046, -0.012);
      }
    }
    // 护木
    box(g, isVec ? m.poly : m.body2, 0.046, 0.048, barrelLen + 0.06, 0, 0.008, -0.13 - (barrelLen + 0.06) / 2 + 0.03);
    if (D) {
      mlokSlots(g, 0.0232, 0.0, -0.16, -0.16 - barrelLen, 1, detail, 4);
      mlokSlots(g, 0.0232, 0.0, -0.16, -0.16 - barrelLen, -1, detail, 4);
      box(g, m.body2, 0.048, 0.008, barrelLen + 0.05, 0, 0.033, -0.145 - barrelLen / 2);
    }
    // 枪管
    const bz1 = -(0.155 + barrelLen);
    cylZ(g, STEEL, 0.011, 0.0105, barrelLen, 0, 0, -0.155 - barrelLen / 2, 20);
    cylZ(g, DARK, 0.013, 0.013, 0.01, 0, 0, bz1 + 0.005, 18);
    // 导轨 + 瞄具
    picatinny(g, 0.046, -0.14, 0.1, 0.02, m.rail, detail);
    if (att.grip !== 'none') picatinny(g, 0.046, -0.14 - barrelLen + 0.02, -0.17, 0.02, m.rail, detail);
    const optic = buildOptic(att.optic, detail);
    optic.position.set(0, 0.0, -0.03);
    g.add(optic);
    // 枪口
    const mz = buildMuzzle(att.muzzle, bz1, detail, 0.85);
    g.add(mz);
    const mo = new THREE.Object3D();
    mo.position.set(0, 0, bz1 - (att.muzzle === 'suppressor' ? 0.17 : 0.06));
    g.add(mo);
    g.userData.muzzle = mo;
    // 握把 / 弹匣 / 枪托
    g.add(buildGrip(att.grip, -0.19 - barrelLen * 0.35, detail));
    if (att.laser === 'laser') g.add(buildLaser(-0.2 - barrelLen * 0.3));
    const mag = buildMagazine(cfg.mag, cfg, detail);
    g.add(mag);
    g.userData.mag = mag;
    g.add(buildStock(att.stock === 'std' ? cfg.stock : att.stock, cfg, detail));
    const ej = new THREE.Object3D();
    ej.position.set(0.028, 0.03, 0.02);
    g.add(ej);
    g.userData.eject = ej;
    g.userData.gripPoint = new THREE.Vector3(0, -0.11, 0.1);
    g.userData.forePoint = new THREE.Vector3(0, -0.04, -0.2 - barrelLen * 0.3);
    return g;
  }

  /* ===================== 轻机枪 PKM ===================== */
  function buildLMG(cfg, att, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';
    const barrelLen = Math.max(0.2, cfg.barrelLen + (att.barrel === 'long' ? 0.1 : att.barrel === 'short' ? -0.1 : 0));
    // 机匣 + 铆钉
    box(g, m.body, 0.058, 0.075, 0.34, 0, 0.012, 0.0);
    box(g, m.body2, 0.05, 0.05, 0.18, 0, -0.036, 0.05);
    box(g, m.body2, 0.06, 0.014, 0.34, 0, 0.048, 0.0);
    if (D) {
      for (let i = 0; i < 8; i++) {
        cylX(g, m.rail, 0.0028, 0.062, 0, 0.03, -0.14 + i * 0.04, 8);
        cylX(g, m.rail, 0.0028, 0.062, 0, -0.02, -0.14 + i * 0.04, 8);
      }
    }
    // 顶盖 + 受弹器
    box(g, m.body2, 0.054, 0.014, 0.2, 0, 0.056, 0.02);
    box(g, m.body2, 0.05, 0.042, 0.1, 0, 0.032, -0.02);
    box(g, DARK, 0.03, 0.02, 0.05, 0, 0.03, -0.06);
    // 弹链箱
    box(g, m.poly, 0.078, 0.098, 0.135, 0, -0.086, 0.0);
    box(g, m.poly, 0.082, 0.014, 0.14, 0, -0.036, 0.0);
    if (D) {
      box(g, m.body2, 0.08, 0.012, 0.06, 0, -0.132, 0.0);
      box(g, STEEL, 0.012, 0.03, 0.012, 0.042, -0.09, -0.06);
      // 弹链 + 弹壳
      for (let i = 0; i < 7; i++) {
        const b = add(g, gCyl(0.0052, 0.0052, 0.032, 10), BRASS, -0.038 + i * 0.013, 0.046, -0.078 + i * 0.004);
        b.rotation.z = Math.PI / 2;
        box(g, m.rail, 0.008, 0.008, 0.006, -0.038 + i * 0.013, 0.046, -0.062 + i * 0.004);
      }
    }
    // 提把
    box(g, m.body2, 0.008, 0.026, 0.1, 0.022, 0.075, -0.06);
    box(g, m.body2, 0.008, 0.026, 0.1, -0.022, 0.075, -0.06);
    box(g, m.body2, 0.052, 0.009, 0.092, 0, 0.089, -0.06);
    // 枪管护罩 + 散热环
    cylZ(g, m.body, 0.026, 0.026, barrelLen, 0, 0.008, -0.19 - barrelLen / 2, 22);
    if (D) {
      for (let i = 0; i < 9; i++) cylZ(g, DARK, 0.0288, 0.0288, 0.006, 0, 0.008, -0.2 - i * barrelLen / 10, 22);
    }
    cylZ(g, STEEL, 0.0115, 0.0105, barrelLen * 0.5, 0, 0, -0.19 - barrelLen * 0.75, 20);
    cylZ(g, DARK, 0.0135, 0.0135, 0.012, 0, 0, -0.19 - barrelLen + 0.01, 18);
    // 两脚架
    limb(g, m.body2, [-0.02, -0.01, -0.36], [-0.1, -0.17, -0.42], 0.007, 0.006);
    limb(g, m.body2, [0.02, -0.01, -0.36], [0.1, -0.17, -0.42], 0.007, 0.006);
    box(g, DARK, 0.034, 0.008, 0.032, 0, -0.005, -0.36);
    if (D) {
      box(g, RUBBER, 0.014, 0.01, 0.02, -0.1, -0.175, -0.42);
      box(g, RUBBER, 0.014, 0.01, 0.02, 0.1, -0.175, -0.42);
    }
    // 导轨 / 瞄具
    picatinny(g, 0.063, -0.13, 0.1, 0.022, m.rail, detail);
    const optic = buildOptic(att.optic, detail);
    optic.position.set(0, 0.002, -0.03);
    g.add(optic);
    // 枪口
    const bz1 = -0.19 - barrelLen;
    g.add(buildMuzzle(att.muzzle, bz1, detail, 1.15));
    const mo = new THREE.Object3D();
    mo.position.set(0, 0.008, bz1 - (att.muzzle === 'suppressor' ? 0.18 : 0.07));
    g.add(mo);
    g.userData.muzzle = mo;
    // 握把 / 枪托
    g.add(buildGrip(att.grip, -0.28 - barrelLen * 0.2, detail));
    box(g, m.poly, 0.036, 0.115, 0.05, 0, -0.1, 0.115, 0.3, 0, 0);
    box(g, RUBBER, 0.038, 0.02, 0.054, 0, -0.152, 0.148, 0.3, 0, 0);
    g.add(buildStock(att.stock === 'std' ? 'pkm' : att.stock, cfg, detail));
    const ej = new THREE.Object3D();
    ej.position.set(0.035, 0.02, 0.02);
    g.add(ej);
    g.userData.eject = ej;
    g.userData.gripPoint = new THREE.Vector3(0, -0.11, 0.12);
    g.userData.forePoint = new THREE.Vector3(0, -0.05, -0.25 - barrelLen * 0.2);
    return g;
  }

  /* ===================== 栓动狙击枪 ===================== */
  function buildBolt(cfg, att, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';
    const barrelLen = Math.max(0.3, cfg.barrelLen + (att.barrel === 'long' ? 0.1 : att.barrel === 'short' ? -0.1 : 0));
    // 机匣
    cylZ(g, m.body, 0.021, 0.021, 0.3, 0, 0.008, 0.0, 22);
    box(g, m.body2, 0.042, 0.03, 0.26, 0, -0.018, 0.0);
    if (D) {
      // 抛壳窗
      box(g, DARK, 0.012, 0.014, 0.05, 0.017, 0.014, 0.03);
      // 机匣顶部导轨座
      box(g, m.body2, 0.03, 0.008, 0.26, 0, 0.024, 0.0);
    }
    // 枪管（阶梯）
    cylZ(g, STEEL, 0.0145, 0.0128, barrelLen * 0.55, 0, 0.008, -0.15 - barrelLen * 0.28, 24);
    cylZ(g, STEEL, 0.0122, 0.0108, barrelLen * 0.48, 0, 0.008, -0.15 - barrelLen * 0.76, 24);
    cylZ(g, m.body, 0.019, 0.019, 0.055, 0, 0.008, -0.16, 22);
    if (D) {
      for (let i = 0; i < 6; i++) box(g, DARK, 0.004, 0.004, 0.008, 0.014, 0.012, -0.17 - i * 0.012);
    }
    // 制退器
    const bz1 = -0.15 - barrelLen;
    g.add(buildMuzzle(att.muzzle, bz1, detail, 1.0));
    const mo = new THREE.Object3D();
    mo.position.set(0, 0.008, bz1 - (att.muzzle === 'suppressor' ? 0.17 : 0.07));
    g.add(mo);
    g.userData.muzzle = mo;
    // 枪机与拉柄
    const bolt = new THREE.Group();
    cylZ(bolt, STEEL, 0.0125, 0.0125, 0.14, 0, 0.008, 0.19, 18);
    cylX(bolt, STEEL, 0.0072, 0.07, 0.036, 0.008, 0.185, 14);
    ball(bolt, m.rail, 0.0145, 0.07, 0.008, 0.185, 1, 1, 1);
    if (D) {
      cylX(bolt, DARK, 0.005, 0.02, 0.058, 0.008, 0.185, 12);
      box(bolt, m.body2, 0.02, 0.012, 0.03, 0.02, 0.008, 0.2);
    }
    g.add(bolt);
    g.userData.bolt = bolt;
    // 扳机组
    box(g, m.body2, 0.026, 0.008, 0.05, 0, -0.055, 0.06);
    box(g, DARK, 0.008, 0.028, 0.008, 0, -0.04, 0.058, 0.2, 0, 0);
    box(g, m.body2, 0.026, 0.006, 0.05, 0, -0.075, 0.075);
    if (D) {
      box(g, m.body2, 0.006, 0.03, 0.03, 0, -0.06, 0.08);
      // 保险
      cylX(g, DARK, 0.006, 0.02, -0.016, -0.02, 0.1, 10);
    }
    // 弹匣
    const mag = buildMagazine('bolt', cfg, detail);
    g.add(mag);
    g.userData.mag = mag;
    // 导轨
    picatinny(g, 0.03, -0.12, 0.13, 0.022, m.rail, detail);
    // 瞄具
    const optic = buildOptic(att.optic, detail);
    optic.position.set(0, -0.012, -0.02);
    g.add(optic);
    // 枪托
    g.add(buildStock(att.stock === 'std' ? cfg.stock : att.stock, cfg, detail));
    // 握把
    box(g, m.poly, 0.034, 0.1, 0.048, 0, -0.085, 0.115, 0.3, 0, 0);
    if (D) {
      for (let i = 0; i < 4; i++) box(g, RUBBER, 0.036, 0.006, 0.012, 0, -0.06 - i * 0.018, 0.1 + i * 0.005, 0.3, 0, 0);
    }
    // 脚架（哑光金属 + 脚垫）
    limb(g, m.body2, [-0.02, -0.005, -0.42], [-0.09, -0.13, -0.5], 0.006, 0.005);
    limb(g, m.body2, [0.02, -0.005, -0.42], [0.09, -0.13, -0.5], 0.006, 0.005);
    box(g, RUBBER, 0.014, 0.01, 0.02, -0.09, -0.135, -0.5);
    box(g, RUBBER, 0.014, 0.01, 0.02, 0.09, -0.135, -0.5);
    if (att.laser === 'laser') g.add(buildLaser(-0.3 - barrelLen * 0.3));
    const ej = new THREE.Object3D();
    ej.position.set(0.03, 0.03, 0.02);
    g.add(ej);
    g.userData.eject = ej;
    g.userData.gripPoint = new THREE.Vector3(0, -0.09, 0.115);
    g.userData.forePoint = new THREE.Vector3(0, -0.05, -0.28);
    return g;
  }

  /* ===================== 手枪 ===================== */
  function buildPistol(cfg, att, detail) {
    const g = new THREE.Group();
    const m = scheme(cfg.color);
    const D = detail === 'high';
    // 套筒
    box(g, m.body, 0.03, 0.036, 0.188, 0, 0.024, -0.03);
    box(g, m.body2, 0.026, 0.026, 0.188, 0, -0.004, -0.03);
    // 套筒防滑纹
    if (D) {
      for (let i = 0; i < 7; i++) {
        box(g, DARK, 0.032, 0.028, 0.0028, 0, 0.024, 0.026 + i * 0.007);
      }
      // 抛壳窗
      box(g, DARK, 0.006, 0.016, 0.04, 0.016, 0.028, -0.02);
      // 后照门 / 前准星
      box(g, m.rail, 0.024, 0.008, 0.01, 0, 0.045, 0.05);
      box(g, DARK, 0.005, 0.005, 0.006, -0.007, 0.05, 0.05);
      box(g, DARK, 0.005, 0.005, 0.006, 0.007, 0.05, 0.05);
      box(g, DARK, 0.004, 0.007, 0.006, 0, 0.048, -0.11);
      // 套筒前切削
      box(g, m.body2, 0.032, 0.012, 0.03, 0, 0.03, -0.09, 0, 0, 0);
    }
    // 枪管
    cylZ(g, STEEL, 0.0085, 0.0085, 0.06, 0, 0.024, -0.15, 18);
    cylZ(g, DARK, 0.0068, 0.0068, 0.004, 0, 0.024, -0.181, 16);
    // 握把
    box(g, m.poly, 0.03, 0.118, 0.056, 0, -0.056, 0.045, 0.18, 0, 0);
    box(g, m.body2, 0.032, 0.042, 0.06, 0, -0.018, 0.045, 0.18, 0, 0);
    if (D) {
      for (let i = 0; i < 6; i++) box(g, DARK, 0.034, 0.0045, 0.032, 0, -0.03 - i * 0.014, 0.039 + i * 0.003, 0.18, 0, 0);
      box(g, m.body2, 0.034, 0.012, 0.06, 0, -0.12, 0.056, 0.18, 0, 0);
    }
    // 扳机护圈
    box(g, m.body2, 0.022, 0.006, 0.052, 0, -0.035, 0.0);
    box(g, m.body2, 0.022, 0.03, 0.006, 0, -0.02, -0.023);
    box(g, DARK, 0.006, 0.022, 0.006, 0, -0.018, 0.0, 0.2, 0, 0);
    // 弹匣
    const mag = buildMagazine('pistol', cfg, detail);
    g.add(mag);
    g.userData.mag = mag;
    // 瞄具
    if (att.optic !== 'iron') {
      const optic = buildOptic(att.optic === 'scope8' ? 'reddot' : att.optic, detail);
      optic.position.set(0, -0.006, -0.03);
      optic.scale.setScalar(0.85);
      g.add(optic);
    }
    if (att.laser === 'laser') {
      const l = buildLaser(0.0);
      l.position.set(0, -0.03, -0.06);
      l.scale.setScalar(0.8);
      g.add(l);
    }
    if (att.muzzle !== 'none') {
      const mz = buildMuzzle(att.muzzle === 'suppressor' ? 'suppressor' : 'comp', -0.165, detail, 0.7);
      g.add(mz);
    }
    const mo = new THREE.Object3D();
    mo.position.set(0, 0.024, att.muzzle === 'suppressor' ? -0.26 : -0.19);
    g.add(mo);
    g.userData.muzzle = mo;
    const ej = new THREE.Object3D();
    ej.position.set(0.03, 0.03, 0.01);
    g.add(ej);
    g.userData.eject = ej;
    g.userData.gripPoint = new THREE.Vector3(0, -0.07, 0.05);
    g.userData.forePoint = new THREE.Vector3(0, -0.06, 0.06);
    return g;
  }

  /* ===================== 第一人称手部 ===================== */
  function buildArms(g, gripPoint, forePoint) {
    const arms = new THREE.Group();
    boxDetail = 'high';
    boxSeg = 3;

    /* 右手：握持握把（四指环握 + 拇指 + 指节护片） */
    const rh = new THREE.Group();
    rh.position.set(0.006, -0.1, 0.104);
    rh.rotation.set(0.34, 0, 0);
    arms.add(rh);
    box(rh, GLOVE, 0.046, 0.072, 0.084, 0, 0, 0);
    box(rh, GLOVE2, 0.048, 0.024, 0.074, 0, -0.036, 0.004);
    // 指节护片
    for (let i = 0; i < 4; i++) box(rh, GLOVE3, 0.041, 0.014, 0.016, 0.002, 0.03 - i * 0.017, -0.036);
    // 四指（两段，绕到握把前侧）
    for (let i = 0; i < 4; i++) {
      const y = 0.026 - i * 0.017;
      box(rh, GLOVE2, 0.04, 0.014, 0.03, -0.004, y, -0.052);
      box(rh, GLOVE2, 0.038, 0.012, 0.022, -0.012, y - 0.002, -0.072, 0, 0.4, 0);
    }
    // 拇指
    box(rh, GLOVE, 0.018, 0.018, 0.05, 0.026, 0.014, -0.02, 0, -0.3, 0);
    box(rh, GLOVE2, 0.016, 0.015, 0.024, 0.03, 0.02, -0.045, 0, -0.5, 0);
    // 腕口 + 魔术贴
    box(rh, SLEEVE, 0.052, 0.028, 0.062, 0, -0.046, 0.036);
    box(rh, SLEEVE2, 0.054, 0.012, 0.064, 0, -0.05, 0.038);
    box(rh, GLOVE3, 0.03, 0.008, 0.02, 0, -0.038, 0.05);

    /* 左手：托住护木（四指上包 + 拇指在上） */
    const lh = new THREE.Group();
    lh.position.set(-0.014, -0.066, forePoint.z + 0.03);
    arms.add(lh);
    box(lh, GLOVE, 0.052, 0.052, 0.088, 0, 0, 0, 0, 0, 0.08);
    box(lh, GLOVE2, 0.058, 0.016, 0.078, 0, -0.028, 0.002, 0, 0, 0.08);
    for (let i = 0; i < 4; i++) box(lh, GLOVE3, 0.012, 0.014, 0.066, -0.028, 0.012 - i * 0.014, 0.004);
    // 四指绕过护木上缘
    for (let i = 0; i < 4; i++) {
      const z = -0.026 + i * 0.018;
      box(lh, GLOVE2, 0.014, 0.03, 0.015, 0.028, 0.012, z);
      box(lh, GLOVE2, 0.026, 0.013, 0.014, 0.016, 0.026, z);
    }
    // 拇指
    box(lh, GLOVE, 0.018, 0.036, 0.018, 0.006, 0.038, -0.038, 0.5, 0, 0);
    // 腕口
    box(lh, SLEEVE, 0.056, 0.03, 0.06, -0.006, -0.04, 0.044, 0, 0, 0.1);
    box(lh, SLEEVE2, 0.058, 0.012, 0.062, -0.006, -0.044, 0.046, 0, 0, 0.1);

    g.add(arms);
    return arms;
  }

  /* ===================== 对外：构建武器 ===================== */
  function buildGun(def, att, opts) {
    opts = opts || {};
    const detail = opts.detail || 'high';
    boxDetail = detail;
    boxSeg = detail === 'high' ? 3 : 2;
    const g = new THREE.Group();
    let gun;
    const kind = def.model.kind;
    if (kind === 'ar' || kind === 'ak') gun = buildAR(def.model, att, detail);
    else if (kind === 'smg') gun = buildSMG(def.model, att, detail);
    else if (kind === 'lmg') gun = buildLMG(def.model, att, detail);
    else if (kind === 'bolt') gun = buildBolt(def.model, att, detail);
    else if (kind === 'pistol') gun = buildPistol(def.model, att, detail);
    else gun = buildAR(def.model, att, detail);
    g.add(gun);
    g.userData.muzzle = gun.userData.muzzle;
    g.userData.eject = gun.userData.eject;
    g.userData.mag = gun.userData.mag;
    g.userData.bolt = gun.userData.bolt;
    g.userData.gripPoint = gun.userData.gripPoint;
    g.userData.forePoint = gun.userData.forePoint;
    const sightTable = { iron: 0.104, reddot: 0.095, holo: 0.1, scope2: 0.094, scope4: 0.094, scope8: 0.094 };
    g.userData.sightHeight = kind === 'pistol' ? 0.062 : (sightTable[att.optic] || 0.09);
    if (opts.arms !== false && detail === 'high') {
      g.userData.arms = buildArms(g, gun.userData.gripPoint, gun.userData.forePoint);
    }
    if (detail === 'low') mergeDirect(g);
    if (detail === 'low') mergeDirect(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = true; } });
    boxDetail = 'high';
    boxSeg = 3;
    return g;
  }

  /* 将一棵子树（可指定停止节点）按顶点色合并为单一网格：
     敌人/远景 LOD 专用，把 100+ 个零件压成 1 个 draw call */
  function mergeColored(root, stops, tex, opts) {
    if (!root) return 0;
    opts = opts || {};
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const meshes = [];
    const walk = (node) => {
      const ch = node.children;
      for (let i = 0; i < ch.length; i++) {
        const c = ch[i];
        if (stops && stops.indexOf(c) >= 0) continue;
        if (c.isMesh) meshes.push(c);
        else if (c.children && c.children.length) walk(c);
      }
    };
    walk(root);
    if (!meshes.length) return 0;
    const tmpM = new THREE.Matrix4();
    const geos = [];
    let total = 0;
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      tmpM.multiplyMatrices(inv, m.matrixWorld);
      g.applyMatrix4(tmpM);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const n = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      }
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      const c = (mat && mat.color) ? mat.color : null;
      const e = (mat && mat.emissive) ? mat.emissive : null;
      const ei = (mat && mat.emissiveIntensity !== undefined) ? mat.emissiveIntensity : 1;
      g.userData = {
        r: c ? c.r : 1, g: c ? c.g : 1, b: c ? c.b : 1,
        er: e ? e.r * Math.min(1, ei) : 0, eg: e ? e.g * Math.min(1, ei) : 0, eb: e ? e.b * Math.min(1, ei) : 0
      };
      total += g.attributes.position.count;
      geos.push(g);
    }
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    const col = new Float32Array(total * 3);
    let i3 = 0;
    for (let k = 0; k < geos.length; k++) {
      const g = geos[k];
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, i3 * 3);
      nor.set(g.attributes.normal.array, i3 * 3);
      uv.set(g.attributes.uv.array, i3 * 2);
      const d = g.userData;
      for (let v = 0; v < n; v++) {
        const o = (i3 + v) * 3;
        col[o] = Math.min(1, d.r + d.er);
        col[o + 1] = Math.min(1, d.g + d.eg);
        col[o + 2] = Math.min(1, d.b + d.eb);
      }
      i3 += n;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
    merged.computeBoundingSphere();
    const mat2 = new THREE.MeshStandardMaterial({
      map: tex || null, vertexColors: true,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.9,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.08
    });
    const mesh = new THREE.Mesh(merged, mat2);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    root.add(mesh);
    // 保留挂点（枪口 / 抛壳口）
    ['muzzle', 'eject'].forEach(k => {
      const ref = root.userData[k];
      if (ref && ref.isObject3D) {
        const p = new THREE.Vector3();
        ref.getWorldPosition(p);
        root.worldToLocal(p);
        const holder = new THREE.Object3D();
        holder.position.copy(p);
        root.add(holder);
        root.userData[k] = holder;
      }
    });
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      if (m.parent) m.parent.remove(m);
    }
    return meshes.length;
  }

  function mergeRigColored(model, tex) {
    // 上半身（躯干+头+双臂）合并为一体，双腿各两段保留行走动画
    const stops = [model.gunMount, model.legR.pivot, model.legL.pivot];
    let n = mergeColored(model.body, stops, tex, { roughness: 0.93, metalness: 0.05 });
    [model.legR, model.legL].forEach(l => {
      n += mergeColored(l.pivot, [l.shin], tex, { roughness: 0.93, metalness: 0.05 });
      n += mergeColored(l.shin, null, tex, { roughness: 0.9, metalness: 0.08 });
    });
    return n;
  }

  function mergeDirect(group) {    const meshes = group.children.filter(c => c.isMesh);
    if (meshes.length < 2) return;
    const byMat = new Map();
    meshes.forEach(m => {
      m.updateMatrix();
      const arr = byMat.get(m.material) || [];
      arr.push(m);
      byMat.set(m.material, arr);
    });
    byMat.forEach((list, mat) => {
      if (list.length < 2) return;
      let total = 0;
      const geos = list.map(m => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrix);
        total += g.attributes.position.count;
        return g;
      });
      const pos = new Float32Array(total * 3);
      const nor = new Float32Array(total * 3);
      const uv = new Float32Array(total * 2);
      let i3 = 0, i2 = 0;
      geos.forEach(g => {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, i3);
        if (g.attributes.normal) nor.set(g.attributes.normal.array, i3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, i2);
        i3 += n * 3; i2 += n * 2;
        g.dispose();
      });
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      group.add(mesh);
      list.forEach(m => group.remove(m));
    });
  }

  function buildOperator(variant) {
    const isEnemy = variant === 'enemy';
    const isAlly = variant === 'ally';
    const k = isEnemy ? 'e' : isAlly ? 'a' : 'p';
    const camo = isEnemy ? [0x5c6047, 0x4b4f3a, 0x6d7153, 0x3b3f2e]
      : isAlly ? [0x4a5661, 0x3c4854, 0x5a6873, 0x303b45]
        : [0x5f624e, 0x4e5140, 0x70735b, 0x424636];
    const gearCamo = isEnemy ? [0x3d4034, 0x33362a, 0x474a3c, 0x282b20]
      : isAlly ? [0x313b46, 0x28323c, 0x3a4653, 0x1f2831]
        : [0x3e4236, 0x34382c, 0x484c3f, 0x292d23];

    const clothTex = texCamo(camo);
    const gearTex = texCamo(gearCamo);
    const grain = texGrain();

    const cloth = M('cl_' + k, { map: clothTex, bumpMap: grain, bumpScale: 0.0006, metalness: 0.03, roughness: 0.95 });
    const cloth2 = M('cl2_' + k, { map: clothTex, color: 0xa9a698, bumpMap: grain, bumpScale: 0.0006, metalness: 0.03, roughness: 0.94 });
    const gear = M('gr_' + k, { map: gearTex, bumpMap: grain, bumpScale: 0.0008, metalness: 0.12, roughness: 0.87 });
    const gear2 = M('gr2_' + k, { map: gearTex, color: 0x8f8d80, bumpMap: grain, bumpScale: 0.0008, metalness: 0.14, roughness: 0.85 });
    const helmetMat = M('hm_' + k, { map: gearTex, color: 0xa5a294, bumpMap: grain, bumpScale: 0.0006, metalness: 0.22, roughness: 0.72 });
    const patchMat = M('pt_' + k, { color: isEnemy ? 0x8e3a28 : (isAlly ? 0x3f6fa0 : 0x9a7a3a), metalness: 0, roughness: 0.88 });
    const skin = M('skin', { color: 0x8a6a52, metalness: 0.0, roughness: 0.9 });
    const rubber = M('boot', { color: 0x191a17, metalness: 0.05, roughness: 0.96, bumpMap: texStipple(), bumpScale: 0.001 });
    const metal = M('opmetal', { color: 0x3b4045, metalness: 0.82, roughness: 0.42 });
    const strap = M('strap', { color: 0x23251e, metalness: 0.03, roughness: 0.92 });
    const dark = M('opdark', { color: 0x14161a, metalness: 0.3, roughness: 0.8 });
    const gogg = M('gogg', { color: 0x24404d, metalness: 0.6, roughness: 0.16, transparent: true, opacity: 0.5 });
    const nvgGlass = M('nvg', { color: 0x1d8a55, emissive: 0x14a35f, emissiveIntensity: 0.45, metalness: 0.2, roughness: 0.4 });
    const webbing = M('webbing_' + k, { color: 0x3a3e33, metalness: 0.04, roughness: 0.95 });
    const buckle = M('buckle', { color: 0x1a1c18, metalness: 0.25, roughness: 0.7 });
    const patch2 = M('pt2_' + k, { color: 0xcfc8b0, metalness: 0, roughness: 0.9 });

    boxDetail = 'high';
    boxSeg = 2;

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    /* ---------------- 躯干（收腰 + 胸廓） ---------------- */
    box(body, cloth, 0.315, 0.18, 0.225, 0, 1.03, 0);            // 骨盆
    box(body, cloth2, 0.29, 0.09, 0.21, 0, 0.955, 0.005);        // 下摆
    box(body, cloth, 0.305, 0.15, 0.205, 0, 1.185, 0);           // 腰腹（收窄）
    box(body, cloth, 0.37, 0.2, 0.238, 0, 1.33, 0);              // 下胸
    box(body, cloth, 0.385, 0.14, 0.245, 0, 1.47, 0);            // 上胸
    box(body, cloth, 0.30, 0.055, 0.22, 0, 1.555, 0);            // 斜方肌
    box(body, gear, 0.15, 0.06, 0.15, 0, 1.588, 0.006);          // 立领
    // 腰带
    box(body, strap, 0.322, 0.062, 0.232, 0, 1.105, 0);
    box(body, metal, 0.062, 0.046, 0.02, 0, 1.105, -0.122);
    box(body, buckle, 0.042, 0.03, 0.012, 0, 1.105, -0.128);
    // 腰带侧包
    box(body, gear2, 0.082, 0.095, 0.085, -0.155, 1.09, -0.075);
    box(body, gear2, 0.075, 0.085, 0.08, 0.16, 1.09, -0.07);
    box(body, webbing, 0.078, 0.016, 0.088, 0.16, 1.125, -0.07);

    /* ---------------- 防弹背心 ---------------- */
    box(body, gear, 0.34, 0.30, 0.055, 0, 1.41, -0.132);         // 前板
    box(body, gear, 0.325, 0.28, 0.05, 0, 1.41, 0.128);          // 后板
    box(body, gear2, 0.062, 0.14, 0.205, -0.168, 1.30, 0);       // 侧围
    box(body, gear2, 0.062, 0.14, 0.205, 0.168, 1.30, 0);
    // 前板分割 + 肩带
    box(body, gear2, 0.008, 0.27, 0.012, 0, 1.41, -0.162);
    box(body, strap, 0.075, 0.24, 0.05, -0.135, 1.585, -0.04, 0, 0, 0.11);
    box(body, strap, 0.075, 0.24, 0.05, 0.135, 1.585, -0.04, 0, 0, -0.11);
    box(body, buckle, 0.046, 0.028, 0.018, -0.133, 1.7, -0.048, 0, 0, 0.11);
    box(body, buckle, 0.046, 0.028, 0.018, 0.133, 1.7, -0.048, 0, 0, -0.11);
    // MOLLE 织带（前板 4 排）
    for (let r = 0; r < 4; r++) {
      const y = 1.31 + r * 0.058;
      box(body, webbing, 0.30, 0.013, 0.01, 0, y, -0.162);
      for (let c = 0; c < 5; c++) box(body, webbing, 0.007, 0.013, 0.012, -0.13 + c * 0.065, y, -0.163);
    }
    // 三联手枪弹匣袋
    for (let i = 0; i < 3; i++) {
      const x = -0.093 + i * 0.093;
      box(body, gear2, 0.084, 0.125, 0.052, x, 1.275, -0.172);
      box(body, gear2, 0.088, 0.026, 0.058, x, 1.336, -0.174);
      box(body, buckle, 0.024, 0.02, 0.01, x, 1.332, -0.202);
      box(body, buckle, 0.007, 0.05, 0.008, x, 1.305, -0.202);
      box(body, patch2, 0.044, 0.007, 0.004, x, 1.35, -0.204);
    }
    // 电台 + 天线
    box(body, gear2, 0.105, 0.15, 0.062, 0.145, 1.44, -0.17);
    box(body, dark, 0.046, 0.026, 0.02, 0.145, 1.5, -0.203);
    cylY(body, metal, 0.0048, 0.0034, 0.46, 0.176, 1.73, -0.19, 8);
    cylY(body, buckle, 0.0075, 0.0075, 0.011, 0.176, 1.5, -0.19, 10);
    box(body, patch2, 0.056, 0.018, 0.005, 0.145, 1.385, -0.202);
    // 识別章 / 名条
    box(body, patchMat, 0.07, 0.088, 0.01, -0.176, 1.45, -0.02);
    box(body, patchMat, 0.07, 0.088, 0.01, 0.176, 1.45, -0.02);
    box(body, patch2, 0.085, 0.026, 0.006, -0.085, 1.53, -0.163);
    // IFAK / 止血带 / 快挂
    box(body, gear2, 0.095, 0.085, 0.048, -0.15, 1.19, -0.155);
    box(body, strap, 0.099, 0.012, 0.052, -0.15, 1.222, -0.157);
    cylX(body, cloth, 0.013, 0.046, 0.152, 1.245, -0.165, 8);
    add(body, gTorus(0.014, 0.003, 12, 6), metal, 0.1, 1.1, -0.15);

    /* ---------------- 背包 ---------------- */
    box(body, gear, 0.30, 0.38, 0.175, 0, 1.44, 0.235);
    box(body, gear2, 0.27, 0.115, 0.065, 0, 1.56, 0.318);
    box(body, gear2, 0.25, 0.08, 0.05, 0, 1.3, 0.31);
    box(body, strap, 0.05, 0.06, 0.14, -0.09, 1.63, 0.215);
    box(body, strap, 0.05, 0.06, 0.14, 0.09, 1.63, 0.215);
    box(body, webbing, 0.31, 0.014, 0.01, 0, 1.5, 0.318);
    box(body, webbing, 0.31, 0.014, 0.01, 0, 1.37, 0.318);
    box(body, buckle, 0.026, 0.024, 0.012, -0.115, 1.5, 0.325);
    box(body, buckle, 0.026, 0.024, 0.012, 0.115, 1.37, 0.325);
    box(body, gear2, 0.09, 0.15, 0.1, -0.225, 1.17, 0.075);
    box(body, gear2, 0.08, 0.12, 0.09, 0.225, 1.19, 0.06);
    box(body, strap, 0.016, 0.26, 0.016, 0.185, 1.5, 0.15, 0.16, 0, 0.2);

    /* ---------------- 头 ---------------- */
    const head = new THREE.Group();
    head.position.set(0, 1.6, 0);
    body.add(head);
    // 脖颈
    cylY(head, skin, 0.052, 0.058, 0.1, 0, -0.022, 0.004, 14);
    // 颅骨 + 下颌 + 鼻 + 眉弓
    ball(head, skin, 0.102, 0, 0.095, -0.002, 1, 1.06, 1.0);
    box(head, skin, 0.118, 0.072, 0.112, 0, 0.03, -0.026);
    box(head, skin, 0.024, 0.026, 0.026, 0, 0.076, -0.098);
    box(head, skin, 0.128, 0.018, 0.024, 0, 0.116, -0.092);
    // 眼窝
    box(head, dark, 0.022, 0.013, 0.01, -0.036, 0.104, -0.1);
    box(head, dark, 0.022, 0.013, 0.01, 0.036, 0.104, -0.1);
    // 下半脸面罩 / 颈套
    box(head, dark, 0.126, 0.062, 0.05, 0, 0.036, -0.074, 0.12, 0, 0);
    box(head, gear2, 0.126, 0.05, 0.05, 0, -0.004, -0.07);
    // 护目镜：框 + 镜片 + 头带 + 侧扣
    box(head, dark, 0.164, 0.046, 0.028, 0, 0.132, -0.108);
    box(head, gogg, 0.15, 0.032, 0.02, 0, 0.132, -0.12);
    box(head, dark, 0.168, 0.007, 0.024, 0, 0.15, -0.106);
    box(head, dark, 0.168, 0.006, 0.024, 0, 0.114, -0.106);
    box(head, strap, 0.196, 0.042, 0.028, 0, 0.135, -0.075);
    box(head, buckle, 0.026, 0.03, 0.026, -0.096, 0.135, -0.078);
    box(head, buckle, 0.026, 0.03, 0.026, 0.096, 0.135, -0.078);
    // 头盔：半球壳 + 盔沿 + 罩布边
    const dome = add(head, gDome(0.126, 24, 14, 0.66), helmetMat, 0, 0.152, 0.004);
    dome.scale.set(1.06, 0.96, 1.1);
    const rim = add(head, gTorus(0.124, 0.009, 24, 6), helmetMat, 0, 0.128, 0.004);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.05, 1.08, 1);
    // 头盔导轨
    box(head, metal, 0.028, 0.016, 0.13, -0.122, 0.156, 0);
    box(head, metal, 0.028, 0.016, 0.13, 0.122, 0.156, 0);
    box(head, dark, 0.005, 0.008, 0.042, -0.135, 0.156, -0.016);
    // 夜视支架 + 双筒 + 物镜
    box(head, dark, 0.044, 0.042, 0.052, 0, 0.19, -0.082);
    box(head, metal, 0.028, 0.022, 0.026, 0, 0.2, -0.114);
    cylZ(head, dark, 0.018, 0.02, 0.075, -0.036, 0.195, -0.148, 16);
    cylZ(head, dark, 0.018, 0.02, 0.075, 0.036, 0.195, -0.148, 16);
    cylZ(head, metal, 0.02, 0.02, 0.01, -0.036, 0.195, -0.184, 16);
    cylZ(head, metal, 0.02, 0.02, 0.01, 0.036, 0.195, -0.184, 16);
    cylZ(head, nvgGlass, 0.014, 0.015, 0.005, -0.036, 0.195, -0.189, 16);
    cylZ(head, nvgGlass, 0.014, 0.015, 0.005, 0.036, 0.195, -0.189, 16);
    // 后配重 + 弹力绳
    box(head, gear2, 0.112, 0.062, 0.05, 0, 0.158, 0.105);
    box(head, strap, 0.128, 0.008, 0.008, 0, 0.176, 0.082);
    // 耳机 + 麦杆
    box(head, dark, 0.032, 0.054, 0.054, -0.105, 0.082, 0.008);
    box(head, dark, 0.032, 0.054, 0.054, 0.105, 0.082, 0.008);
    box(head, metal, 0.006, 0.006, 0.062, 0.078, 0.062, -0.052, 0, 0.5, 0);
    box(head, dark, 0.018, 0.014, 0.016, 0.044, 0.05, -0.086);
    // 下颌带
    box(head, strap, 0.016, 0.09, 0.016, -0.09, 0.05, 0.016, 0, 0, 0.16);
    box(head, strap, 0.016, 0.09, 0.016, 0.09, 0.05, 0.016, 0, 0, -0.16);
    box(head, buckle, 0.024, 0.016, 0.014, -0.048, -0.002, -0.052);
    if (isEnemy) {
      box(head, M('redled_', { color: 0xff3322, emissive: 0xff2211, emissiveIntensity: 2.0, metalness: 0 }), 0.024, 0.014, 0.012, 0.068, 0.172, -0.062);
    }
    mergeDirect(head);

    /* ---------------- 手臂（圆柱 + 关节球） ---------------- */
    const mkArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.212, 1.525, 0);
      body.add(pivot);
      // 三角肌 + 肩带
      ball(pivot, cloth, 0.072, side * 0.008, -0.008, 0, 1.0, 0.86, 1.02);
      box(pivot, gear2, 0.07, 0.05, 0.09, side * 0.03, 0.03, 0, 0, 0, side * 0.25);
      // 上臂
      cylY(pivot, cloth, 0.052, 0.046, 0.27, 0, -0.155, 0, 16);
      // 袖口魔术贴
      box(pivot, strap, 0.104, 0.014, 0.104, 0, -0.05, 0);
      box(pivot, buckle, 0.022, 0.016, 0.012, side * 0.05, -0.05, -0.018);
      // 肘护具
      box(pivot, gear2, 0.086, 0.07, 0.094, 0, -0.288, 0);
      box(pivot, dark, 0.075, 0.026, 0.018, 0, -0.298, -0.05);
      mergeDirect(pivot);

      const fore = new THREE.Group();
      fore.position.set(0, -0.30, 0);
      pivot.add(fore);
      cylY(fore, cloth2, 0.048, 0.041, 0.23, 0, -0.115, 0, 16);
      box(fore, gear, 0.096, 0.05, 0.1, 0, -0.24, 0);
      // 手套：掌 + 四指 + 拇指 + 指节片
      box(fore, rubber, 0.086, 0.095, 0.108, 0, -0.288, -0.012);
      box(fore, rubber, 0.08, 0.05, 0.088, 0, -0.335, -0.046);
      for (let i = 0; i < 4; i++) {
        box(fore, rubber, 0.017, 0.034, 0.019, -0.029 + i * 0.019, -0.345, -0.075, 0.5, 0, 0);
        box(fore, rubber, 0.015, 0.022, 0.016, -0.029 + i * 0.019, -0.363, -0.086, 0.9, 0, 0);
      }
      box(fore, rubber, 0.019, 0.026, 0.028, 0.04, -0.32, -0.052, 0, 0, 0.5);
      for (let i = 0; i < 4; i++) box(fore, dark, 0.017, 0.012, 0.01, -0.029 + i * 0.019, -0.325, -0.014);
      box(fore, strap, 0.09, 0.014, 0.11, 0, -0.258, -0.01);
      mergeDirect(fore);
      return { pivot, fore };
    };
    const armR = mkArm(1);
    const armL = mkArm(-1);

    /* ---------------- 腿（圆柱 + 护膝 + 战术靴） ---------------- */
    const mkLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.108, 1.01, 0);
      body.add(pivot);
      cylY(pivot, cloth, 0.088, 0.072, 0.42, 0, -0.215, 0, 18);
      // 大腿绑带 + 侧袋 / 腿套
      box(pivot, strap, 0.17, 0.014, 0.18, 0, -0.4, 0);
      box(pivot, gear2, 0.075, 0.13, 0.055, side * 0.088, -0.24, -0.02);
      box(pivot, strap, 0.078, 0.012, 0.06, side * 0.088, -0.18, -0.02);
      // 护膝
      box(pivot, gear2, 0.145, 0.115, 0.15, 0, -0.43, -0.018);
      box(pivot, dark, 0.125, 0.045, 0.026, 0, -0.43, -0.088);
      mergeDirect(pivot);

      const shin = new THREE.Group();
      shin.position.set(0, -0.44, 0);
      pivot.add(shin);
      cylY(shin, cloth, 0.072, 0.058, 0.3, 0, -0.15, 0, 16);
      // 绑腿
      box(shin, strap, 0.148, 0.04, 0.156, 0, -0.3, 0);
      box(shin, strap, 0.144, 0.024, 0.152, 0, -0.25, 0);
      // 战术靴
      box(shin, rubber, 0.138, 0.135, 0.255, 0, -0.42, -0.03);
      box(shin, rubber, 0.142, 0.085, 0.275, 0, -0.495, -0.042);
      box(shin, rubber, 0.146, 0.042, 0.30, 0, -0.545, -0.048);
      box(shin, rubber, 0.132, 0.05, 0.08, 0, -0.53, -0.185, -0.25, 0, 0);   // 鞋头
      box(shin, dark, 0.128, 0.028, 0.05, 0, -0.462, -0.165);
      box(shin, dark, 0.13, 0.05, 0.06, 0, -0.53, 0.075);                    // 后跟
      for (let i = 0; i < 4; i++) box(shin, dark, 0.09, 0.007, 0.007, 0, -0.42 - i * 0.02, -0.135);
      mergeDirect(shin);
      return { pivot, shin };
    };
    const legR = mkLeg(1);
    const legL = mkLeg(-1);

    mergeDirect(body);

    // 武器挂点
    const gunMount = new THREE.Group();
    gunMount.position.set(0.14, 1.36, -0.38);
    body.add(gunMount);

    // 接地阴影
    const sc = document.createElement('canvas');
    sc.width = sc.height = 64;
    const sctx = sc.getContext('2d');
    const grd = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = grd;
    sctx.fillRect(0, 0, 64, 64);
    const shadow = new THREE.Mesh(gPlane(1.35, 1.35), new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false
    }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    boxDetail = 'high';
    boxSeg = 3;
    return { root: root, body: body, head: head, armR: armR, armL: armL, legR: legR, legL: legL, gunMount: gunMount, shadow: shadow, camo: clothTex };
  }

  /* ===================== 场景道具 ===================== */
  function buildCrate(kind) {
    const g = new THREE.Group();
    boxDetail = 'high';
    boxSeg = 2;
    if (kind === 'toolbox') {
      box(g, M('toolred', { color: 0xa33a2a, metalness: 0.5, roughness: 0.5 }), 0.8, 0.5, 0.5, 0, 0.25, 0);
      box(g, DARK, 0.82, 0.06, 0.52, 0, 0.47, 0);
      box(g, STEEL, 0.1, 0.04, 0.06, 0, 0.5, 0.2);
      box(g, STEEL, 0.08, 0.04, 0.06, 0, 0.5, -0.2);
      // 锁扣与提手
      box(g, STEEL, 0.06, 0.06, 0.02, -0.2, 0.42, 0.26);
      box(g, STEEL, 0.06, 0.06, 0.02, 0.2, 0.42, 0.26);
      add(g, gTorus(0.05, 0.008, 12, 6), DARK, 0, 0.52, 0).rotation.y = Math.PI / 2;
    } else if (kind === 'safe') {
      box(g, M('safegray', { color: 0x4a4f55, metalness: 0.7, roughness: 0.45 }), 0.9, 1.1, 0.7, 0, 0.55, 0);
      box(g, DARK, 0.92, 0.04, 0.72, 0, 1.1, 0);
      cylX(g, STEEL, 0.09, 0.03, 0, 0.7, -0.36, 18);
      cylX(g, DARK, 0.055, 0.035, 0, 0.7, -0.375, 14);
      box(g, DARK, 0.6, 0.05, 0.02, 0, 0.45, -0.36);
      box(g, STEEL, 0.05, 0.12, 0.03, -0.28, 0.75, -0.355);
      box(g, DARK, 0.02, 0.02, 0.02, 0.28, 0.9, -0.355);
    } else if (kind === 'medbag') {
      box(g, M('medwhite', { color: 0xd8d6cc, metalness: 0.1, roughness: 0.8 }), 0.7, 0.4, 0.45, 0, 0.2, 0);
      box(g, M('medred', { color: 0xb63a30, metalness: 0.1, roughness: 0.7 }), 0.26, 0.08, 0.02, 0, 0.22, -0.23);
      box(g, M('medred', { color: 0xb63a30, metalness: 0.1, roughness: 0.7 }), 0.08, 0.26, 0.02, 0, 0.22, -0.23);
      // 提手 + 拉链
      add(g, gTorus(0.06, 0.007, 12, 6), DARK, 0, 0.41, 0).rotation.y = Math.PI / 2;
      box(g, DARK, 0.68, 0.012, 0.012, 0, 0.39, -0.2);
    } else {
      // 木箱：板条 + 角铁 + 钉子
      const wood = M('crate', { color: 0x8a6b43, metalness: 0.05, roughness: 0.9 });
      const edge = M('crateEdge', { color: 0x5f4a2e, metalness: 0.1, roughness: 0.9 });
      box(g, wood, 0.9, 0.7, 0.7, 0, 0.35, 0);
      for (let i = 0; i < 4; i++) {
        box(g, edge, 0.906, 0.02, 0.706, 0, 0.09 + i * 0.19, 0);
      }
      box(g, edge, 0.94, 0.06, 0.74, 0, 0.68, 0);
      box(g, edge, 0.94, 0.06, 0.74, 0, 0.03, 0);
      box(g, edge, 0.06, 0.7, 0.74, -0.45, 0.35, 0);
      box(g, edge, 0.06, 0.7, 0.74, 0.45, 0.35, 0);
      // 角铁护角
      for (let sx = -1; sx <= 1; sx += 2) {
        for (let sy = 0; sy <= 1; sy++) {
          for (let sz = -1; sz <= 1; sz += 2) {
            box(g, M('crateMetal', { color: 0x4a4a46, metalness: 0.75, roughness: 0.5 }),
              0.09, 0.09, 0.09, sx * 0.43, sy ? 0.65 : 0.06, sz * 0.33);
          }
        }
      }
      // 钉子
      for (let i = 0; i < 4; i++) {
        add(g, gCyl(0.006, 0.006, 0.004, 6), STEEL, -0.3 + i * 0.2, 0.35, -0.353).rotation.x = Math.PI / 2;
      }
    }
    mergeDirect(g);
    mergeDirect(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    boxDetail = 'high';
    boxSeg = 3;
    return g;
  }

  return {
    buildGun: buildGun,
    buildOperator: buildOperator,
    buildCrate: buildCrate,
    mergeRigColored: mergeRigColored,
    mergeColored: mergeColored,
    materials: {
      steel: STEEL, dark: DARK, rubber: RUBBER, brass: BRASS,
      glass: GLASS, dot: DOT, laser: LASER_R, glove: GLOVE
    },
    scheme: scheme,
    geo: { box: gBox, rbox: gRBox, cyl: gCyl, sphere: gSph, plane: gPlane, torus: gTorus },
    add: add,
    box: box
  };
})();
