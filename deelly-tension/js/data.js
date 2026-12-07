/* =========================================================
   DELTA FORCE : ZERO DAM  —  数据层
   武器 / 配件 / 弹药 / 护甲 / 干员 / 战利品
   ========================================================= */
window.DF = window.DF || {};

DF.VERSION = '1.0.0';
DF.MAP_NAME = '零号大坝';

/* ------------------------- 弹药 ------------------------- */
DF.CALIBERS = {
  '5.56': { name: '5.56×45mm', short: '5.56' },
  '7.62': { name: '7.62×39mm', short: '7.62' },
  '.45': { name: '.45 ACP', short: '.45' },
  '9mm': { name: '9×19mm', short: '9mm' },
  '9x39': { name: '9×39mm', short: '9×39' },
  '.338': { name: '.338 Lapua', short: '.338' }
};

/* 弹药穿透等级：等级越高，对高等级护甲越有效 */
DF.AMMO_TIERS = [
  { tier: 1, name: '一级弹', pen: 1, dmgMul: 0.96, color: '#8b939c' },
  { tier: 2, name: '二级弹', pen: 2, dmgMul: 1.00, color: '#7fa87a' },
  { tier: 3, name: '三级弹', pen: 3, dmgMul: 1.04, color: '#6fa4cf' },
  { tier: 4, name: '四级弹', pen: 4, dmgMul: 1.08, color: '#c9a24a' }
];

/* ------------------------- 护甲 ------------------------- */
DF.ARMOR_LEVELS = {
  3: { name: '三级甲', color: '#7d8a99' },
  4: { name: '四级甲', color: '#6f9a76' },
  5: { name: '五级甲', color: '#6f8ec4' },
  6: { name: '六级甲', color: '#c2a04e' }
};

/* ------------------------ 配件定义 ----------------------- */
/* spreadMul / recoilMul 为乘算，adsAdd / reloadAdd 为加算秒数 */
DF.ATTACHMENTS = {
  optic: [
    { id: 'iron', name: '机械瞄具', desc: '标配机械瞄具，视野最开阔，机动性最佳', zoom: 1.0, adsAdd: 0, spreadMul: 1.0, reticle: 'iron' },
    { id: 'reddot', name: '红点瞄准镜', desc: '单倍光学镜，快速捕捉近距离目标', zoom: 1.25, adsAdd: 0.02, spreadMul: 0.94, reticle: 'dot' },
    { id: 'holo', name: '全息瞄准镜', desc: '全息分划，视野通透，中近距离稳定', zoom: 1.3, adsAdd: 0.03, spreadMul: 0.92, reticle: 'holo' },
    { id: 'scope2', name: '2 倍战术镜', desc: '中距离精确射击，兼顾视野', zoom: 2.0, adsAdd: 0.06, spreadMul: 0.88, reticle: 'cross', scopeView: true },
    { id: 'scope4', name: '4 倍 ACOG', desc: '中远距离压制，开镜略慢', zoom: 4.0, adsAdd: 0.11, spreadMul: 0.84, reticle: 'cross', scopeView: true },
    { id: 'scope8', name: '8 倍狙击镜', desc: '远距离精确狙杀，视野狭窄', zoom: 8.0, adsAdd: 0.17, spreadMul: 0.80, reticle: 'mildot', scopeView: true }
  ],
  muzzle: [
    { id: 'none', name: '无枪口', desc: '不安装枪口配件', recoilMul: 1.0, flash: 1.0, sound: 1.0 },
    { id: 'flash', name: '消焰器', desc: '大幅削弱枪口火焰，轻微改善后坐', recoilMul: 0.96, flash: 0.35, sound: 0.95 },
    { id: 'comp', name: '补偿器', desc: '有效抑制垂直后坐力', recoilMul: 0.86, flash: 0.7, sound: 1.0 },
    { id: 'suppressor', name: '消音器', desc: '枪声大幅降低，暴露范围更小，略微降低伤害', recoilMul: 0.92, flash: 0.08, sound: 0.28, dmgAdd: -1, silenced: true }
  ],
  grip: [
    { id: 'none', name: '无握把', desc: '不安装前握把', recoilMul: 1.0, adsAdd: 0, spreadMul: 1.0 },
    { id: 'vertical', name: '垂直握把', desc: '大幅降低垂直后坐力，略增开镜时间', recoilMul: 0.88, adsAdd: 0.02, spreadMul: 1.0 },
    { id: 'angled', name: '三角握把', desc: '平衡后坐与开镜速度', recoilMul: 0.94, adsAdd: -0.01, spreadMul: 0.98 },
    { id: 'light', name: '轻型握把', desc: '提升腰射与开镜精度', recoilMul: 0.97, adsAdd: -0.015, spreadMul: 0.93 }
  ],
  magazine: [
    { id: 'std', name: '标准弹匣', desc: '原厂弹匣，换弹最快', magAdd: 0, reloadAdd: 0 },
    { id: 'ext', name: '扩容弹匣', desc: '增加弹容量，换弹变慢', magAdd: 10, reloadAdd: 0.35 },
    { id: 'quick', name: '快速弹匣', desc: '换弹速度大幅提升，弹容略减', magAdd: -5, reloadAdd: -0.32 }
  ],
  stock: [
    { id: 'std', name: '标准枪托', desc: '原厂枪托，性能均衡', recoilMul: 1.0, adsAdd: 0, mobilityAdd: 0 },
    { id: 'tactical', name: '战术枪托', desc: '后坐控制更佳，开镜稍慢', recoilMul: 0.9, adsAdd: 0.03, mobilityAdd: -2 },
    { id: 'light', name: '轻型枪托', desc: '开镜更快，后坐略增', recoilMul: 1.06, adsAdd: -0.05, mobilityAdd: 4 },
    { id: 'none', name: '折叠/无托', desc: '极致机动，后坐力显著增加', recoilMul: 1.14, adsAdd: -0.08, mobilityAdd: 7 }
  ],
  barrel: [
    { id: 'std', name: '标准枪管', desc: '原厂枪管，性能均衡', rangeMul: 1.0, recoilMul: 1.0, adsAdd: 0, spreadMul: 1.0, lenAdd: 0 },
    { id: 'long', name: '长枪管', desc: '射程与精度提升，机动下降', rangeMul: 1.28, recoilMul: 0.94, adsAdd: 0.03, spreadMul: 0.92, lenAdd: 0.1, mobilityAdd: -3 },
    { id: 'short', name: '短枪管', desc: '机动性提升，射程下降', rangeMul: 0.78, recoilMul: 1.08, adsAdd: -0.03, spreadMul: 1.08, lenAdd: -0.08, mobilityAdd: 5 }
  ],
  laser: [
    { id: 'none', name: '无镭射', desc: '不安装镭射指示器', spreadMul: 1.0, laser: false },
    { id: 'laser', name: '镭射指示器', desc: '腰射散布大幅降低，可见红色光束', spreadMul: 0.78, laser: true }
  ]
};

DF.SLOT_NAMES = {
  optic: '瞄准镜', muzzle: '枪口', grip: '前握把',
  magazine: '弹匣', stock: '枪托', barrel: '枪管', laser: '镭射'
};

/* ------------------------ 武器定义 ----------------------- */
/* dmg 单发基础伤害 · rpm 射速 · spreadHip/ADS 弧度 · recoilV/H 度 */
DF.WEAPONS = {
  m4a1: {
    id: 'm4a1', name: 'M4A1', cat: '突击步枪', caliber: '5.56',
    dmg: 26, rpm: 800, mag: 30, reserve: 150, reload: 2.15, bolt: false,
    spreadHip: 0.032, spreadADS: 0.0034, recoilV: 1.02, recoilH: 0.5, recoilRecover: 7.0,
    adsTime: 0.25, range: [30, 115], mobility: 62, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'magazine', 'stock', 'barrel', 'laser'],
    model: { kind: 'ar', color: 'black', handguard: 'mlok', stock: 'ctr', mag: 'stanag', barrelLen: 0.30, rail: true },
    desc: '模块化程度最高的制式突击步枪，后坐柔和，全面均衡。'
  },
  k416: {
    id: 'k416', name: 'K416', cat: '突击步枪', caliber: '5.56',
    dmg: 25, rpm: 850, mag: 30, reserve: 150, reload: 2.1, bolt: false,
    spreadHip: 0.030, spreadADS: 0.0030, recoilV: 0.9, recoilH: 0.46, recoilRecover: 7.6,
    adsTime: 0.24, range: [30, 120], mobility: 64, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'magazine', 'stock', 'barrel', 'laser'],
    model: { kind: 'ar', color: 'tan', handguard: 'mlok', stock: 'ctr', mag: 'stanag', barrelLen: 0.31, rail: true },
    desc: '短行程活塞步枪，射速高、后坐极稳，适合中近距离缠斗。'
  },
  ak12: {
    id: 'ak12', name: 'AK-12', cat: '突击步枪', caliber: '7.62',
    dmg: 34, rpm: 650, mag: 30, reserve: 150, reload: 2.35, bolt: false,
    spreadHip: 0.036, spreadADS: 0.0042, recoilV: 1.35, recoilH: 0.72, recoilRecover: 6.2,
    adsTime: 0.27, range: [30, 108], mobility: 58, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'magazine', 'stock', 'barrel', 'laser'],
    model: { kind: 'ak', color: 'black', handguard: 'ak', stock: 'ak', mag: 'ak', barrelLen: 0.30, rail: true },
    desc: '7.62 口径的俄系改进型，单发伤害高，后坐力偏大。'
  },
  scarh: {
    id: 'scarh', name: 'SCAR-H', cat: '战斗步枪', caliber: '7.62',
    dmg: 38, rpm: 600, mag: 20, reserve: 140, reload: 2.5, bolt: false,
    spreadHip: 0.038, spreadADS: 0.0038, recoilV: 1.6, recoilH: 0.8, recoilRecover: 6.0,
    adsTime: 0.29, range: [35, 130], mobility: 55, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'magazine', 'stock', 'barrel', 'laser'],
    model: { kind: 'ar', color: 'tan', handguard: 'scar', stock: 'scar', mag: 'scar', barrelLen: 0.34, rail: true },
    desc: '重型战斗步枪，三发即可击倒无甲目标，代价是较大的后坐。'
  },
  asval: {
    id: 'asval', name: 'AS Val', cat: '突击步枪', caliber: '9x39',
    dmg: 30, rpm: 900, mag: 20, reserve: 120, reload: 2.3, bolt: false,
    spreadHip: 0.031, spreadADS: 0.0036, recoilV: 1.05, recoilH: 0.44, recoilRecover: 7.4,
    adsTime: 0.23, range: [22, 80], mobility: 66, auto: true, integral: true,
    slots: ['optic', 'grip', 'magazine', 'stock', 'laser'],
    model: { kind: 'val', color: 'black', handguard: 'val', stock: 'val', mag: 'val', barrelLen: 0.26, rail: true },
    desc: '一体式消音特种步枪，亚音速重弹，近距离极为致命。'
  },
  vector: {
    id: 'vector', name: 'Vector', cat: '冲锋枪', caliber: '.45',
    dmg: 22, rpm: 1100, mag: 25, reserve: 150, reload: 1.95, bolt: false,
    spreadHip: 0.026, spreadADS: 0.0044, recoilV: 0.62, recoilH: 0.34, recoilRecover: 9.0,
    adsTime: 0.19, range: [12, 55], mobility: 78, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'magazine', 'stock', 'laser'],
    model: { kind: 'smg', color: 'black', handguard: 'vec', stock: 'vec', mag: 'vec', barrelLen: 0.16, rail: true },
    desc: '超高射速的 .45 冲锋枪，近距离爆发极强，弹道下坠明显。'
  },
  mp5: {
    id: 'mp5', name: 'MP5', cat: '冲锋枪', caliber: '9mm',
    dmg: 19, rpm: 900, mag: 30, reserve: 180, reload: 1.85, bolt: false,
    spreadHip: 0.024, spreadADS: 0.0038, recoilV: 0.55, recoilH: 0.3, recoilRecover: 9.4,
    adsTime: 0.18, range: [14, 62], mobility: 80, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'magazine', 'stock', 'laser'],
    model: { kind: 'smg', color: 'black', handguard: 'mp5', stock: 'mp5', mag: 'mp5', barrelLen: 0.18, rail: true },
    desc: '经典滚轮闭锁冲锋枪，后坐极小，室内清点利器。'
  },
  pkm: {
    id: 'pkm', name: 'PKM', cat: '轻机枪', caliber: '7.62',
    dmg: 33, rpm: 650, mag: 100, reserve: 200, reload: 5.2, bolt: false,
    spreadHip: 0.05, spreadADS: 0.0046, recoilV: 1.5, recoilH: 0.9, recoilRecover: 5.2,
    adsTime: 0.36, range: [40, 140], mobility: 40, auto: true,
    slots: ['optic', 'muzzle', 'grip', 'stock', 'barrel', 'laser'],
    model: { kind: 'lmg', color: 'black', handguard: 'pkm', stock: 'pkm', mag: 'belt', barrelLen: 0.42, rail: true },
    desc: '弹链供弹的通用机枪，火力压制与穿墙能力极强。'
  },
  m700: {
    id: 'm700', name: 'M700', cat: '精确射手步枪', caliber: '7.62',
    dmg: 82, rpm: 55, mag: 5, reserve: 40, reload: 3.0, bolt: true,
    spreadHip: 0.06, spreadADS: 0.0012, recoilV: 3.4, recoilH: 0.7, recoilRecover: 4.2,
    adsTime: 0.38, range: [60, 240], mobility: 44, auto: false,
    slots: ['optic', 'muzzle', 'magazine', 'stock', 'barrel', 'laser'],
    model: { kind: 'bolt', color: 'black', handguard: 'bolt', stock: 'bolt', mag: 'bolt', barrelLen: 0.50, rail: true },
    desc: '旋转后拉枪机式精确步枪，命中躯干两发即可终结战斗。'
  },
  awm: {
    id: 'awm', name: 'AWM', cat: '狙击步枪', caliber: '.338',
    dmg: 122, rpm: 42, mag: 5, reserve: 30, reload: 3.4, bolt: true,
    spreadHip: 0.07, spreadADS: 0.0008, recoilV: 4.2, recoilH: 0.8, recoilRecover: 3.6,
    adsTime: 0.45, range: [80, 320], mobility: 34, auto: false,
    slots: ['optic', 'muzzle', 'magazine', 'stock', 'barrel', 'laser'],
    model: { kind: 'bolt', color: 'tan', handguard: 'bolt', stock: 'awm', mag: 'bolt', barrelLen: 0.56, rail: true },
    desc: '大口径反器材狙击步枪，躯干命中几乎必定击倒。'
  }
};

DF.PISTOL = {
  id: 'g17', name: 'G17', cat: '手枪', caliber: '9mm',
  dmg: 24, rpm: 380, mag: 17, reserve: 68, reload: 1.6, bolt: false,
  spreadHip: 0.028, spreadADS: 0.0055, recoilV: 1.5, recoilH: 0.6, recoilRecover: 8.0,
  adsTime: 0.16, range: [8, 40], mobility: 92, auto: false,
  slots: ['optic', 'muzzle', 'laser'],
  model: { kind: 'pistol', color: 'black', handguard: 'none', stock: 'none', mag: 'pistol', barrelLen: 0.10, rail: true },
  desc: '副武器手枪，主武器弹药耗尽时的最后手段。'
};

DF.WEAPON_ORDER = ['m4a1', 'k416', 'ak12', 'scarh', 'asval', 'vector', 'mp5', 'pkm', 'm700', 'awm'];

/* 配件默认值 / 属性结算 */
DF.defaultAttachments = function (def) {
  const a = {};
  const slots = def.slots || [];
  slots.forEach(s => {
    if (s === 'optic') a[s] = 'iron';
    else if (s === 'muzzle') a[s] = 'none';
    else if (s === 'grip') a[s] = 'none';
    else if (s === 'magazine') a[s] = 'std';
    else if (s === 'stock') a[s] = 'std';
    else if (s === 'barrel') a[s] = 'std';
    else if (s === 'laser') a[s] = 'none';
  });
  return a;
};

DF.getAttachment = function (slot, id) {
  const list = DF.ATTACHMENTS[slot] || [];
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return list[0];
};

DF.computeStats = function (def, att) {
  const s = {
    dmg: def.dmg, rpm: def.rpm, mag: def.mag, reload: def.reload,
    spreadHip: def.spreadHip, spreadADS: def.spreadADS,
    recoilV: def.recoilV, recoilH: def.recoilH,
    recoilRecover: def.recoilRecover || 7,
    adsTime: def.adsTime, rangeMin: def.range[0], rangeMax: def.range[1],
    zoom: 1, reticle: 'iron', scopeView: false, silenced: false, laser: false,
    mobility: def.mobility, flash: 1.0, sound: 1.0, bolt: def.bolt
  };
  const slots = def.slots || [];
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const a = DF.getAttachment(slot, att[slot]);
    if (!a) continue;
    if (slot === 'optic') {
      s.zoom = a.zoom || 1;
      s.reticle = a.reticle || 'iron';
      s.scopeView = !!a.scopeView;
      s.spreadADS *= (a.spreadMul || 1);
      s.adsTime += (a.adsAdd || 0);
    } else if (slot === 'muzzle') {
      s.recoilV *= (a.recoilMul || 1);
      s.recoilH *= (a.recoilMul || 1);
      s.flash = a.flash !== undefined ? a.flash : 1;
      s.sound = a.sound !== undefined ? a.sound : 1;
      s.silenced = !!a.silenced;
      s.dmg += (a.dmgAdd || 0);
    } else if (slot === 'grip') {
      s.recoilV *= (a.recoilMul || 1);
      s.recoilH *= (a.recoilMul || 1) * 0.94;
      s.recoilRecover *= 1 + (1 - (a.recoilMul || 1)) * 0.6;
      s.adsTime += (a.adsAdd || 0);
      s.spreadHip *= (a.spreadMul || 1);
    } else if (slot === 'magazine') {
      s.mag += (a.magAdd || 0);
      s.reload += (a.reloadAdd || 0);
    } else if (slot === 'stock') {
      s.recoilV *= (a.recoilMul || 1);
      s.recoilH *= (a.recoilMul || 1);
      s.recoilRecover *= 1 + (1 - (a.recoilMul || 1)) * 0.6;
      s.adsTime += (a.adsAdd || 0);
      s.mobility += (a.mobilityAdd || 0);
    } else if (slot === 'barrel') {
      s.rangeMin *= (a.rangeMul || 1);
      s.rangeMax *= (a.rangeMul || 1);
      s.recoilV *= (a.recoilMul || 1);
      s.adsTime += (a.adsAdd || 0);
      s.spreadADS *= (a.spreadMul || 1);
      s.mobility += (a.mobilityAdd || 0);
    } else if (slot === 'laser') {
      s.spreadHip *= (a.spreadMul || 1);
      s.laser = !!a.laser;
    }
  }
  s.mag = Math.max(1, Math.round(s.mag));
  s.reload = Math.max(0.7, s.reload);
  s.adsTime = Math.max(0.1, s.adsTime);
  s.mobility = Math.max(10, Math.min(100, s.mobility));
  return s;
};

/* 0-100 展示用评分 */
DF.statBars = function (def, att) {
  const s = DF.computeStats(def, att);
  const dmgScore = Math.max(6, Math.min(100, s.dmg / 1.3));
  const rofScore = Math.max(6, Math.min(100, s.rpm / 12.5));
  const accScore = Math.max(6, Math.min(100, 100 - s.spreadADS * 14000));
  const ctrlScore = Math.max(6, Math.min(100, 130 - s.recoilV * 46));
  const mobScore = Math.max(6, Math.min(100, s.mobility));
  const rangeScore = Math.max(6, Math.min(100, s.rangeMax / 3.2));
  return {
    stats: s,
    bars: [
      { key: '伤害', v: dmgScore },
      { key: '射速', v: rofScore },
      { key: '精准', v: accScore },
      { key: '控制', v: ctrlScore },
      { key: '机动', v: mobScore },
      { key: '射程', v: rangeScore }
    ]
  };
};

/* ------------------------- 干员 ------------------------- */
DF.OPERATORS = [
  {
    id: 'honglang', name: '红狼', role: '突击', color: '#c4553b', codename: 'WOLF-01',
    desc: '突击型干员，移动速度 +8%，后坐控制 +5%。',
    perk: { speed: 1.08, recoil: 0.95 }
  },
  {
    id: 'fengyi', name: '蜂医', role: '支援', color: '#57b07a', codename: 'MED-07',
    desc: '支援型干员，治疗速度 +50%，初始护甲 +20。',
    perk: { heal: 1.5, armorAdd: 20 }
  },
  {
    id: 'muyangren', name: '牧羊人', role: '侦察', color: '#5a86c4', codename: 'SCOUT-03',
    desc: '侦察型干员，开镜速度 +12%，敌人标记距离 +50%。',
    perk: { ads: 0.88, spotRange: 1.5 }
  },
  {
    id: 'wulian', name: '无连', role: '工程', color: '#b08a3e', codename: 'ENG-12',
    desc: '工程型干员，换弹速度 +15%，可携带额外手雷。',
    perk: { reload: 0.85, grenade: 1 }
  },
  {
    id: 'haizhua', name: '骇爪', role: '侦察', color: '#4fb3a5', codename: 'SIG-09',
    desc: '电子战干员，搜索容器速度 +35%，脚步声响降低 45%。',
    perk: { search: 0.65, quiet: 0.55 }
  },
  {
    id: 'tiebi', name: '铁壁', role: '重装', color: '#8a8f5a', codename: 'SHL-04',
    desc: '重装干员，初始护甲 +40，受到伤害 -8%。',
    perk: { armorAdd: 40, dmgReduce: 0.92 }
  },
  {
    id: 'yeying', name: '夜莺', role: '狙击', color: '#7d6fb0', codename: 'SNI-02',
    desc: '狙击干员，开镜晃动 -50%，开镜速度 +8%。',
    perk: { breath: 2.0, ads: 0.92 }
  },
  {
    id: 'youqi', name: '游骑', role: '突击', color: '#c47a3b', codename: 'RNG-06',
    desc: '机动干员，移动速度 +12%，但后坐控制略降。',
    perk: { speed: 1.12, recoil: 1.03 }
  },
  {
    id: 'shihuang', name: '拾荒', role: '工程', color: '#9aa44e', codename: 'JNK-08',
    desc: '拾荒专家，负重上限 +8kg，战利品售价 +15%。',
    perk: { weight: 8, valueMul: 1.15 }
  },
  {
    id: 'youling', name: '幽灵', role: '渗透', color: '#4a6377', codename: 'GHO-05',
    desc: '渗透干员，脚步与枪声暴露范围 -60%，敌人视野 -25%。',
    perk: { quiet: 0.4, spotRange: 0.75 }
  },
  {
    id: 'huokong', name: '火控', role: '支援', color: '#b0563e', codename: 'FCO-11',
    desc: '火力支援，备弹 +50%，换弹速度 +6%。',
    perk: { ammoCap: 1.5, reload: 0.94 }
  },
  {
    id: 'shanyue', name: '山岳', role: '重装', color: '#6f7f6a', codename: 'MTN-10',
    desc: '重装干员，后坐控制 +12%，移动速度 -4%。',
    perk: { recoil: 0.88, speed: 0.96, armorAdd: 20 }
  }
];

/* ------------------------ 战利品 ------------------------ */
DF.QUALITY = {
  1: { name: '普通', color: '#9aa4ad' },
  2: { name: '精良', color: '#6fa4cf' },
  3: { name: '稀有', color: '#a97bd6' },
  4: { name: '传说', color: '#d9a441' }
};

DF.rollLoot = function (quality) {
  const out = [];
  const roll = (n) => {
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      if (r < 0.34) {
        out.push({ kind: 'ammo', amount: 20 + Math.floor(Math.random() * 20), label: '弹药补给', q: 1 });
      } else if (r < 0.55) {
        out.push({ kind: 'med', amount: 1, label: '急救包', q: 2 });
      } else if (r < 0.68) {
        out.push({ kind: 'plate', amount: 1, label: '护甲片', q: 2 });
      } else if (r < 0.8) {
        const lv = quality >= 3 ? 5 : 4;
        out.push({ kind: 'armor', level: lv, label: DF.ARMOR_LEVELS[lv].name, q: quality });
      } else if (r < 0.88) {
        out.push({ kind: 'helmet', level: quality >= 3 ? 5 : 4, label: '战术头盔', q: quality });
      } else if (r < 0.97) {
        out.push({ kind: 'cash', amount: 400 + Math.floor(Math.random() * 900) * quality, label: '哈夫币', q: quality });
      } else {
        const ids = DF.WEAPON_ORDER;
        const w = DF.WEAPONS[ids[Math.floor(Math.random() * ids.length)]];
        out.push({ kind: 'weapon', weaponId: w.id, label: w.name, q: 4 });
      }
    }
  };
  roll(quality >= 3 ? 3 : 2);
  return out;
};

/* ------------------------ 战绩评分 ----------------------- */
DF.calcScore = function (stats) {
  const base = stats.kills * 300 + Math.floor(stats.damage * 2.2) + Math.floor(stats.loot * 0.12);
  const bonus = stats.extracted ? Math.floor(base * 0.6) + 1500 : 0;
  return base + bonus;
};
