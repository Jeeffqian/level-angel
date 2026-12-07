/* =========================================================
   DELTA FORCE : ZERO DAM  —  物品 / 背包 / 交易行 / 经济
   ========================================================= */
window.DF = window.DF || {};

/* ------------------------- 物品数据库 -------------------------
   w/h = 网格占位（1 格 ≈ 4cm 视觉单位）  weight = kg  price = 哈夫币 */
DF.Items = {
  /* 医疗 */
  med_kit: { name: '军用急救包', cat: 'med', w: 2, h: 2, weight: 1.1, price: 980, stack: 4, rarity: 2, tag: 'MED', color: '#d0574a', desc: '恢复 55 点生命，使用时间 2.4 秒' },
  bandage: { name: '止血绷带', cat: 'med', w: 1, h: 1, weight: 0.25, price: 240, stack: 8, rarity: 1, tag: 'BND', color: '#c98a86', desc: '快速止血，恢复 18 点生命' },
  surgery: { name: '战地手术包', cat: 'med', w: 2, h: 3, weight: 2.4, price: 3200, stack: 2, rarity: 3, tag: 'SRG', color: '#b04a6a', desc: '完全治疗并修复出血' },
  /* 护甲 */
  plate_4: { name: '四级护甲片', cat: 'plate', w: 2, h: 2, weight: 2.2, price: 760, stack: 3, rarity: 2, tag: 'P4', color: '#6f9a76', desc: '修复/补充 60 点护甲' },
  plate_5: { name: '五级护甲片', cat: 'plate', w: 2, h: 2, weight: 2.5, price: 1480, stack: 3, rarity: 3, tag: 'P5', color: '#6f8ec4', desc: '修复/补充 80 点护甲' },
  armor_4: { name: '四级防弹衣', cat: 'armor', level: 4, w: 2, h: 3, weight: 6.5, price: 4200, stack: 1, rarity: 3, tag: 'A4', color: '#6f9a76', desc: '四级复合防弹衣，抗击 4 级以下弹药' },
  armor_5: { name: '五级防弹衣', cat: 'armor', level: 5, w: 2, h: 3, weight: 7.8, price: 8800, stack: 1, rarity: 4, tag: 'A5', color: '#6f8ec4', desc: '五级陶瓷插板，抗击 5 级弹药' },
  helmet_4: { name: '四级战术头盔', cat: 'helmet', level: 4, w: 2, h: 2, weight: 2.0, price: 2600, stack: 1, rarity: 3, tag: 'H4', color: '#7d8a99', desc: '带面罩接口的四级头盔' },
  helmet_5: { name: '五级重型头盔', cat: 'helmet', level: 5, w: 2, h: 2, weight: 3.1, price: 5600, stack: 1, rarity: 4, tag: 'H5', color: '#c2a04e', desc: '带 NVG 基座的重型头盔' },
  /* 投掷物与弹药 */
  nade: { name: '破片手雷', cat: 'nade', w: 1, h: 1, weight: 0.45, price: 620, stack: 6, rarity: 2, tag: 'FRG', color: '#7b8452', desc: '延时 3.1 秒的破片手雷' },
  smoke: { name: '烟雾弹', cat: 'nade', w: 1, h: 1, weight: 0.5, price: 380, stack: 6, rarity: 1, tag: 'SMK', color: '#8d949a', desc: '制造遮蔽烟幕' },
  ammo_556: { name: '5.56×45 弹药', cat: 'ammo', caliber: '5.56', w: 1, h: 1, weight: 0.012, price: 34, stack: 120, rarity: 2, tag: '5.56', color: '#c9a24a', desc: '30 发一组，可直接补入弹袋' },
  ammo_762: { name: '7.62×39 弹药', cat: 'ammo', caliber: '7.62', w: 1, h: 1, weight: 0.016, price: 42, stack: 120, rarity: 2, tag: '7.62', color: '#b08a3e', desc: '30 发一组，可直接补入弹袋' },
  ammo_9: { name: '9×19 弹药', cat: 'ammo', caliber: '9mm', w: 1, h: 1, weight: 0.009, price: 22, stack: 150, rarity: 1, tag: '9mm', color: '#8b939c', desc: '手枪/冲锋枪弹药' },
  ammo_338: { name: '.338 狙击弹', cat: 'ammo', caliber: '.338', w: 1, h: 1, weight: 0.03, price: 220, stack: 60, rarity: 3, tag: '.338', color: '#d9a441', desc: '高价值大口径狙击弹' },
  /* 贵重物 / 情报 */
  gold_bar: { name: '金条', cat: 'valuable', w: 1, h: 2, weight: 1.6, price: 9800, stack: 2, rarity: 4, tag: 'AU', color: '#e0b64a', desc: '交易行高价收购' },
  watch: { name: '军用机械表', cat: 'valuable', w: 1, h: 1, weight: 0.12, price: 3600, stack: 2, rarity: 3, tag: 'WCH', color: '#b8a06a', desc: '收藏级腕表' },
  hdd: { name: '加密硬盘', cat: 'valuable', w: 1, h: 1, weight: 0.35, price: 4200, stack: 3, rarity: 3, tag: 'HDD', color: '#5a86c4', desc: '情报部门高价回收' },
  intel: { name: '作战情报文件', cat: 'valuable', w: 1, h: 2, weight: 0.2, price: 6200, stack: 2, rarity: 4, tag: 'DOC', color: '#c4553b', desc: '未解密的前线情报' },
  chip: { name: '制导芯片', cat: 'valuable', w: 1, h: 1, weight: 0.08, price: 2800, stack: 4, rarity: 3, tag: 'IC', color: '#57b07a', desc: '军工级元件' },
  rolex: { name: '战利品金表', cat: 'valuable', w: 1, h: 1, weight: 0.15, price: 12400, stack: 1, rarity: 4, tag: 'RLX', color: '#d9a441', desc: '黑市抢手货' },
  /* 材料 */
  parts: { name: '武器零件', cat: 'material', w: 1, h: 2, weight: 0.6, price: 520, stack: 5, rarity: 2, tag: 'PRT', color: '#8a8f96', desc: '改装与维修通用' },
  battery: { name: '军用电池', cat: 'material', w: 1, h: 1, weight: 0.4, price: 340, stack: 5, rarity: 1, tag: 'BAT', color: '#57b07a', desc: '通用电源' },
  fuel: { name: '燃料罐', cat: 'material', w: 2, h: 2, weight: 3.2, price: 460, stack: 2, rarity: 1, tag: 'FUL', color: '#b08a3e', desc: '工业燃料，可回收' },
  /* 背包 */
  bp_small: { name: '突击背包', cat: 'backpack', w: 2, h: 3, weight: 1.2, price: 2400, stack: 1, rarity: 2, tag: 'BP1', color: '#5f624e', desc: '8×5 格，负重 +6kg' },
  bp_large: { name: '战术背包', cat: 'backpack', w: 3, h: 3, weight: 2.4, price: 7200, stack: 1, rarity: 3, tag: 'BP2', color: '#3e4236', desc: '9×6 格，负重 +12kg' },
  bp_huge: { name: '重装登山包', cat: 'backpack', w: 3, h: 4, weight: 3.6, price: 16800, stack: 1, rarity: 4, tag: 'BP3', color: '#313b46', desc: '10×7 格，负重 +20kg' }
};

/* 武器物品（自动生成） */
DF.WEAPON_ORDER.forEach(id => {
  const def = DF.WEAPONS[id];
  DF.Items['w_' + id] = {
    name: def.name, cat: 'weapon', weaponId: id, w: 2, h: 4, weight: 3.4,
    price: Math.round((def.dmg * 60 + def.rpm * 4 + def.range[1] * 26) / 100) * 100,
    stack: 1, rarity: def.cat === '狙击步枪' ? 4 : 3, tag: def.caliber.replace('.', ''),
    color: '#8a8f96', desc: def.cat + ' · ' + DF.CALIBERS[def.caliber].name
  };
});

/* ------------------------- 容器战利品表 ------------------------- */
DF.CONTAINER_DEFS = {
  ammo: { name: '弹药箱', time: 1.1, rolls: [3, 5], table: [['ammo_556', 3], ['ammo_762', 2], ['ammo_9', 2], ['ammo_338', 0.6], ['nade', 1.1], ['smoke', 0.7], ['parts', 0.5]] },
  medbag: { name: '医疗箱', time: 1.4, rolls: [2, 4], table: [['med_kit', 3], ['bandage', 3], ['surgery', 0.6], ['plate_4', 1.4], ['plate_5', 0.5]] },
  toolbox: { name: '工具箱', time: 1.2, rolls: [2, 4], table: [['parts', 3], ['battery', 2.4], ['fuel', 1.2], ['watch', 0.5], ['chip', 0.7], ['ammo_9', 1]] },
  safe: { name: '保险箱', time: 2.6, rolls: [2, 3], table: [['gold_bar', 1], ['intel', 0.8], ['hdd', 1.1], ['rolex', 0.5], ['chip', 1.3], ['w_m4a1', 0.35], ['w_mp5', 0.4]] },
  weapon: { name: '武器箱', time: 1.8, rolls: [1, 2], table: [['w_m4a1', 1], ['w_ak12', 1], ['w_k416', 1], ['w_vector', 1], ['w_scarh', 0.7], ['w_m700', 0.5], ['w_awm', 0.3], ['ammo_556', 2], ['ammo_762', 2]] },
  corpse: { name: '敌人尸体', time: 0.9, rolls: [2, 3], table: [['med_kit', 1.4], ['bandage', 1.6], ['plate_4', 1], ['ammo_556', 2], ['ammo_762', 2], ['nade', 0.8], ['watch', 0.3], ['hdd', 0.2]] },
  airdrop: { name: '空投补给', time: 2.2, rolls: [4, 5], table: [['w_awm', 0.5], ['armor_5', 1], ['helmet_5', 1], ['gold_bar', 1], ['intel', 0.8], ['med_kit', 2], ['plate_5', 1.4], ['bp_huge', 0.4]] }
};

DF.rollContainer = function (kind, quality) {
  const def = DF.CONTAINER_DEFS[kind] || DF.CONTAINER_DEFS.toolbox;
  const n = def.rolls[0] + Math.floor(Math.random() * (def.rolls[1] - def.rolls[0] + 1));
  const out = [];
  const qMul = 0.7 + (quality || 2) * 0.14;
  for (let i = 0; i < n; i++) {
    // 按权重抽取
    let total = 0;
    def.table.forEach(t => total += t[1]);
    let r = Math.random() * total, pick = def.table[0][0];
    for (let k = 0; k < def.table.length; k++) {
      r -= def.table[k][1];
      if (r <= 0) { pick = def.table[k][0]; break; }
    }
    // 高价值物品出现概率受品质影响
    const it = DF.Items[pick];
    if (!it) continue;
    if (it.rarity >= 3 && Math.random() > qMul) {
      const fallback = pick.indexOf('w_') === 0 ? 'ammo_556' : 'bandage';
      out.push({ id: fallback, qty: 1 });
      continue;
    }
    let qty = 1;
    if (it.cat === 'ammo') qty = 20 + Math.floor(Math.random() * 41);
    else if (it.stack > 1) qty = 1 + Math.floor(Math.random() * Math.min(it.stack, 3));
    out.push({ id: pick, qty: qty });
  }
  return out;
};

/* ------------------------- 背包模型 ------------------------- */
DF.Inv = (function () {
  const SAVE_KEY = 'df_meta_v2';
  const CELL = 1;

  function emptyBag(w, h) { return { w: w, h: h, items: [] }; }

  const state = {
    money: 12000,
    stash: emptyBag(10, 7),
    raid: emptyBag(8, 5),
    backpackTier: 1,
    raidActive: false,
    marketSeed: Math.random(),
    sold: 0,
    bought: 0,
    valueMul: 1
  };

  let uidSeq = 1;
  function uid() { return 'i' + (uidSeq++) + '_' + Math.floor(Math.random() * 1e6); }

  function itemDef(id) { return DF.Items[id]; }

  function fits(bag, x, y, w, h, skip) {
    if (x < 0 || y < 0 || x + w > bag.w || y + h > bag.h) return false;
    for (let i = 0; i < bag.items.length; i++) {
      const it = bag.items[i];
      if (it === skip) continue;
      if (x < it.x + it.w && x + w > it.x && y < it.y + it.h && y + h > it.y) return false;
    }
    return true;
  }

  function findSpot(bag, w, h) {
    for (let y = 0; y <= bag.h - h; y++) {
      for (let x = 0; x <= bag.w - w; x++) {
        if (fits(bag, x, y, w, h)) return { x: x, y: y, rot: false, w: w, h: h };
      }
    }
    // 旋转 90°
    if (w !== h) {
      for (let y = 0; y <= bag.h - w; y++) {
        for (let x = 0; x <= bag.w - h; x++) {
          if (fits(bag, x, y, h, w)) return { x: x, y: y, rot: true, w: h, h: w };
        }
      }
    }
    return null;
  }

  function bagWeight(bag) {
    let t = 0;
    bag.items.forEach(it => {
      const d = itemDef(it.id);
      if (d) t += d.weight * (it.qty || 1);
    });
    return t;
  }

  function bagValue(bag) {
    let t = 0;
    bag.items.forEach(it => {
      const d = itemDef(it.id);
      if (d) t += d.price * (it.qty || 1);
    });
    return t;
  }

  function count(bag, cat) {
    let n = 0;
    bag.items.forEach(it => {
      const d = itemDef(it.id);
      if (d && d.cat === cat) n += (it.qty || 1);
    });
    return n;
  }

  function maxWeight() {
    const bp = state.backpackTier === 3 ? 20 : state.backpackTier === 2 ? 12 : 6;
    let extra = 0;
    const g = window.DF && window.DF.game;
    if (g && g.player && g.player.operator && g.player.operator.perk) extra = g.player.operator.perk.weight || 0;
    return 16 + bp + extra;
  }

  /* 添加物品：先堆叠，再找空位；返回实际放入数量 */
  function add(bag, id, qty, opts) {
    const d = itemDef(id);
    if (!d) return 0;
    qty = qty === undefined ? 1 : qty;
    opts = opts || {};
    let added = 0;
    if (d.stack > 1) {
      for (let i = 0; i < bag.items.length && qty > 0; i++) {
        const it = bag.items[i];
        if (it.id !== id) continue;
        const space = d.stack - (it.qty || 1);
        if (space <= 0) continue;
        const put = Math.min(space, qty);
        it.qty = (it.qty || 1) + put;
        qty -= put; added += put;
      }
    }
    while (qty > 0) {
      const spot = findSpot(bag, d.w, d.h);
      if (!spot) break;
      const put = Math.min(qty, d.stack > 1 ? d.stack : 1);
      bag.items.push({ uid: uid(), id: id, qty: put, x: spot.x, y: spot.y, w: spot.w, h: spot.h, rot: spot.rot });
      qty -= put; added += put;
    }
    if (added > 0 && !opts.silent) save();
    return added;
  }

  function remove(bag, uidStr, qty) {
    const idx = bag.items.findIndex(i => i.uid === uidStr);
    if (idx < 0) return null;
    const it = bag.items[idx];
    const d = itemDef(it.id);
    if (qty === undefined || qty >= (it.qty || 1) || !d || d.stack <= 1) {
      bag.items.splice(idx, 1);
      save();
      return it;
    }
    it.qty -= qty;
    save();
    return { id: it.id, qty: qty };
  }

  function moveItem(fromBag, toBag, uidStr) {
    const idx = fromBag.items.findIndex(i => i.uid === uidStr);
    if (idx < 0) return false;
    const it = fromBag.items[idx];
    const d = itemDef(it.id);
    const spot = findSpot(toBag, it.rot ? it.h : it.w, it.rot ? it.w : it.h);
    if (!spot) return false;
    fromBag.items.splice(idx, 1);
    it.x = spot.x; it.y = spot.y;
    if (spot.rot !== it.rot && d.w !== d.h) {
      const t = it.w; it.w = it.h; it.h = t; it.rot = spot.rot;
    }
    toBag.items.push(it);
    save();
    return true;
  }

  /* ------------------------- 经济 ------------------------- */
  function hash(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return h / 997;
  }
  function marketPrice(id) {
    const d = itemDef(id);
    if (!d) return 0;
    const wave = 0.86 + hash(id) * 0.1 + Math.sin(state.marketSeed * 12 + hash(id) * 20) * 0.07;
    return Math.max(10, Math.round(d.price * wave / 10) * 10);
  }
  function sellPrice(id) {
    const d = itemDef(id);
    if (!d) return 0;
    const mul = state.valueMul || 1;
    if (d.cat === 'valuable') return Math.round(marketPrice(id) * 0.92 * mul / 10) * 10;
    return Math.round(marketPrice(id) * 0.56 * mul / 10) * 10;
  }

  function sell(uidStr, qty) {
    const idx = state.stash.items.findIndex(i => i.uid === uidStr);
    if (idx < 0) return 0;
    const it = state.stash.items[idx];
    const d = itemDef(it.id);
    if (!d) return 0;
    const have = it.qty || 1;
    const n = qty === undefined ? have : Math.min(qty, have);
    const gain = sellPrice(it.id) * n;
    it.qty = have - n;
    if (it.qty <= 0) state.stash.items.splice(idx, 1);
    state.money += gain;
    state.sold += gain;
    save();
    rerender();
    return gain;
  }

  function buy(id, qty) {
    const d = itemDef(id);
    if (!d) return { ok: false, msg: '无此商品' };
    qty = qty || 1;
    const cost = marketPrice(id) * qty;
    if (state.money < cost) return { ok: false, msg: '哈夫币不足' };
    if (bagWeight(state.stash) + d.weight * qty > 60) return { ok: false, msg: '仓库负重已满' };
    const put = add(state.stash, id, qty, { silent: true });
    if (put <= 0) return { ok: false, msg: '仓库空间不足' };
    state.money -= Math.round(cost * put / qty);
    state.bought += 1;
    save();
    rerender();
    return { ok: true, put: put };
  }

  /* ------------------------- 战局背包 ------------------------- */
  function newRaid() {
    const tier = state.backpackTier;
    const w = tier === 3 ? 10 : tier === 2 ? 9 : 8;
    const h = tier === 3 ? 7 : tier === 2 ? 6 : 5;
    state.raid = emptyBag(w, h);
    state.raidActive = true;
    save();
    return state.raid;
  }

  function endRaid(extracted) {
    let moved = 0;
    if (extracted) {
      state.raid.items.slice().forEach(it => {
        const n = add(state.stash, it.id, it.qty || 1, { silent: true });
        if (n > 0) moved++;
      });
      state.money += 800;   // 撤离奖励
    }
    state.raid = emptyBag(8, 5);
    state.raidActive = false;
    save();
    return { moved: moved };
  }

  /* ------------------------- 持久化 ------------------------- */
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        money: state.money,
        stash: state.stash,
        backpackTier: state.backpackTier,
        sold: state.sold,
        bought: state.bought
      }));
    } catch (e) { }
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const o = JSON.parse(raw);
      if (typeof o.money === 'number') state.money = o.money;
      if (o.stash && o.stash.items) state.stash = o.stash;
      if (o.backpackTier) state.backpackTier = o.backpackTier;
      if (o.sold) state.sold = o.sold;
      if (o.bought) state.bought = o.bought;
    } catch (e) { }
  }

  let rerenderHook = null;
  function onRerender(fn) { rerenderHook = fn; }
  function rerender() { if (rerenderHook) rerenderHook(); }
  function reset() {
    state.money = 12000;
    state.stash = emptyBag(10, 7);
    state.backpackTier = 1;
    state.sold = 0; state.bought = 0;
    save();
    rerender();
  }

  load();

  return {
    state: state,
    item: itemDef,
    add: add, remove: remove, moveItem: moveItem,
    bagWeight: bagWeight, bagValue: bagValue, count: count,
    maxWeight: maxWeight, newRaid: newRaid, endRaid: endRaid,
    sell: sell, buy: buy, marketPrice: marketPrice, sellPrice: sellPrice,
    save: save, reset: reset, onRerender: onRerender, rerender: rerender,
    findSpot: findSpot, fits: fits, emptyBag: emptyBag
  };
})();
