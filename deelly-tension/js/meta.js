/* =========================================================
   DELTA FORCE : ZERO DAM  —  背包 / 摸箱 / 交易行 界面
   ========================================================= */
window.DF = window.DF || {};

DF.Meta = (function () {
  const el = (id) => document.getElementById(id);
  let game = null;
  let selectedUid = null;
  let selectedIn = 'raid';
  let lootTarget = null;
  let lootTimer = null;
  let lootReveal = 0;
  let bagOpen = false;
  let bagMode = 'raid';
  let lootOpen = false;
  let marketOpen = false;
  let marketTab = 'sell';

  const RARITY = { 1: '#8b939c', 2: '#6fa4cf', 3: '#a97bd6', 4: '#d9a441' };

  /* ------------------------- 初始化 ------------------------- */
  function init(g) {
    game = g;
    DF.Inv.onRerender(() => {
      if (marketOpen) renderMarket();
      if (bagOpen) renderBag();
      updateWallet();
    });
    bind();
    updateWallet();
  }

  function bind() {
    const click = (id, fn) => { const n = el(id); if (n) n.addEventListener('click', fn); };
    click('btn-bag', () => toggleBag());
    click('btn-market', () => openMarket(true));
    click('bag-close', () => closeBag());
    click('mk-close', () => openMarket(false));
    click('loot-close', () => closeLoot());
    click('loot-all', () => takeAll());
    click('btn-stash', () => openStash());
    document.querySelectorAll('.mk-tab').forEach(t => {
      t.addEventListener('click', () => {
        marketTab = t.dataset.tab;
        document.querySelectorAll('.mk-tab').forEach(x => x.classList.toggle('active', x === t));
        renderMarket();
      });
    });
    // 键盘
    window.addEventListener('keydown', (e) => {
      if (!game || (game.state !== 'playing' && game.state !== 'paused')) return;
      if (e.code === 'KeyB') {
        e.preventDefault();
        toggleBag();
      } else if (e.code === 'Escape') {
        if (lootOpen) closeLoot();
        else if (bagOpen) toggleBag(false);
      }
    });
  }

  function updateWallet() {
    const m = DF.Inv.state.money;
    ['menu-money', 'bag-money', 'mk-money'].forEach(id => {
      const n = el(id);
      if (n) n.textContent = m.toLocaleString('en-US');
    });
  }

  /* ------------------------- 背包 ------------------------- */
  function toggleBag(force) {
    if (!game) return;
    const want = force === undefined ? !bagOpen : force;
    if (!want) return closeBag();
    if (game.state === 'menu' || game.state === 'result') return openStash();
    if (game.state !== 'playing') return;
    bagMode = 'raid';
    bagOpen = true;
    game.metaOpen = true;
    el('bagpanel').classList.remove('hidden');
    selectedUid = null;
    renderBag();
    DF.UI.toast('背包已打开 · B 关闭', 1200);
    if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
  }

  function openStash() {
    if (!game) return;
    bagMode = 'stash';
    bagOpen = true;
    game.metaOpen = true;
    el('menu').classList.add('hidden');
    el('loadout').classList.add('hidden');
    el('result').classList.add('hidden');
    el('bagpanel').classList.remove('hidden');
    el('bag-title').textContent = '行动仓库';
    el('bag-sub').textContent = 'STASH · 撤离带回的战利品';
    selectedUid = null;
    renderBag(true);
  }

  function closeBag() {
    bagOpen = false;
    game.metaOpen = false;
    el('bagpanel').classList.add('hidden');
    if (bagMode === 'stash') {
      el('menu').classList.remove('hidden');
    } else if (game.state === 'playing' && game.requestLock) {
      game.requestLock();
    }
  }

  function renderBag(stashMode) {
    if (!bagOpen) return;
    const isStash = bagMode === 'stash';
    const bag = isStash ? DF.Inv.state.stash : DF.Inv.state.raid;
    selectedIn = isStash ? 'stash' : 'raid';
    if (el('bag-title')) el('bag-title').textContent = isStash ? '行动仓库' : '战术背包';
    if (el('bag-sub')) el('bag-sub').textContent = isStash ? 'STASH · 撤离带回的战利品' : 'TACTICAL INVENTORY · 战局内携带';
    const grid = el('bag-grid');
    if (!grid) return;
    const cellSize = 40;
    grid.style.gridTemplateColumns = 'repeat(' + bag.w + ', ' + cellSize + 'px)';
    grid.style.gridTemplateRows = 'repeat(' + bag.h + ', ' + cellSize + 'px)';
    let html = '';
    for (let i = 0; i < bag.w * bag.h; i++) html += '<div class="bg-cell"></div>';
    bag.items.forEach(it => {
      const d = DF.Inv.item(it.id);
      if (!d) return;
      const sel = it.uid === selectedUid ? ' sel' : '';
      const area = it.w * it.h;
      const sizeCls = area <= 1 ? ' sm' : (area <= 2 ? ' xs' : '');
      html += '<div class="bg-item r' + d.rarity + sel + sizeCls + '" data-uid="' + it.uid + '" style="grid-column:' + (it.x + 1) + ' / span ' + it.w + ';grid-row:' + (it.y + 1) + ' / span ' + it.h + ';">' +
        '<span class="bi-tag" style="color:' + d.color + '">' + d.tag + '</span>' +
        '<span class="bi-name">' + d.name + '</span>' +
        ((it.qty || 1) > 1 ? '<span class="bi-qty">×' + it.qty + '</span>' : '') +
        '</div>';
    });
    grid.innerHTML = html;
    grid.querySelectorAll('.bg-item').forEach(n => {
      n.addEventListener('click', () => {
        selectedUid = n.dataset.uid;
        renderBag();
      });
    });
    // 重量 / 估值
    const w = DF.Inv.bagWeight(bag);
    const maxW = DF.Inv.maxWeight();
    el('bag-weight').textContent = w.toFixed(1) + ' / ' + maxW + ' kg';
    el('bag-weight').classList.toggle('over', w > maxW);
    el('bag-value').textContent = '估值 ' + DF.Inv.bagValue(bag).toLocaleString('en-US');
    el('bag-name').textContent = isStash ? '仓库容量 ' + bag.w + '×' + bag.h : '背包 ' + bag.w + '×' + bag.h;
    // 装备栏 + 操作
    renderEquip(isStash);
    renderActions(bag, isStash);
  }

  function renderEquip(isStash) {
    const host = el('bag-equip');
    if (!host) return;
    const p = game.player;
    const lo = (DF.UI && DF.UI.state && DF.UI.state.loadout) || {};
    if (!p) {
      const def = DF.WEAPONS[lo.primaryId] || DF.WEAPONS.m4a1;
      host.innerHTML =
        '<div class="eq-row"><span>主武器</span><b>' + def.name + '</b></div>' +
        '<div class="eq-row"><span>护甲</span><b>' + (lo.armorLevel || 4) + ' 级</b></div>' +
        '<div class="eq-row"><span>头盔</span><b>' + (lo.helmetLevel || 4) + ' 级</b></div>' +
        '<div class="eq-row"><span>背包</span><b>' + (DF.Inv.state.backpackTier === 3 ? '重装登山包' : DF.Inv.state.backpackTier === 2 ? '战术背包' : '突击背包') + '</b></div>' +
        '<div class="eq-row"><span>负重上限</span><b>' + DF.Inv.maxWeight() + ' kg</b></div>';
      return;
    }
    const w = p.weapon;
    host.innerHTML =
      '<div class="eq-row"><span>主武器</span><b>' + (w ? w.def.name : '空') + '</b></div>' +
      '<div class="eq-row"><span>护甲</span><b>' + p.armor.level + ' 级 · ' + Math.ceil(p.armor.dur) + '/' + Math.ceil(p.armor.max) + '</b></div>' +
      '<div class="eq-row"><span>头盔</span><b>' + p.helmet.level + ' 级</b></div>' +
      '<div class="eq-row"><span>背包</span><b>' + (DF.Inv.state.backpackTier === 3 ? '重装登山包' : DF.Inv.state.backpackTier === 2 ? '战术背包' : '突击背包') + '</b></div>' +
      '<div class="eq-row"><span>负重上限</span><b>' + DF.Inv.maxWeight() + ' kg</b></div>';
  }

  function renderActions(bag, isStash) {
    const host = el('bag-actions');
    if (!host) return;
    if (!selectedUid) {
      host.innerHTML = '<div class="ba-hint">点击物品查看操作</div>';
      return;
    }
    const it = bag.items.filter(i => i.uid === selectedUid)[0];
    if (!it) { host.innerHTML = '<div class="ba-hint">点击物品查看操作</div>'; return; }
    const d = DF.Inv.item(it.id);
    let html = '<div class="ba-head"><b style="color:' + d.color + '">' + d.name + '</b><span>×' + (it.qty || 1) + '</span></div>' +
      '<p class="ba-desc">' + d.desc + '</p>' +
      '<div class="ba-stats"><span>单重 ' + d.weight + ' kg</span><span>单价 ' + DF.Inv.marketPrice(it.id).toLocaleString('en-US') + '</span></div>';
    const acts = [];
    if (isStash) {
      if (d.cat === 'weapon') acts.push(['equipw', '装备为主武器']);
      if (d.cat === 'armor' || d.cat === 'helmet') acts.push(['equipa', '穿戴']);
      if (d.cat === 'backpack') acts.push(['equipb', '更换背包']);
      acts.push(['sell1', '卖出 1 个']);
      acts.push(['sellall', '全部卖出 (' + (DF.Inv.sellPrice(it.id) * (it.qty || 1)).toLocaleString('en-US') + ')']);
    } else {
      if (d.cat === 'med') acts.push(['use', '使用']);
      if (d.cat === 'plate') acts.push(['use', '使用']);
      if (d.cat === 'weapon') acts.push(['equipw', '装备']);
      if (d.cat === 'armor' || d.cat === 'helmet') acts.push(['equipa', '穿戴']);
      if (d.cat === 'backpack') acts.push(['equipb', '更换背包']);
      acts.push(['drop', '丢弃']);
    }
    html += '<div class="ba-btns">' + acts.map(a => '<button data-act="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>';
    host.innerHTML = html;
    host.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => doAction(b.dataset.act, bag, it, isStash));
    });
  }

  function doAction(act, bag, it, isStash) {
    const d = DF.Inv.item(it.id);
    if (act === 'sell1') {
      DF.Inv.sell(it.uid, 1);
      selectedUid = null;
    } else if (act === 'sellall') {
      DF.Inv.sell(it.uid);
      selectedUid = null;
    } else if (act === 'drop') {
      DF.Inv.remove(bag, it.uid);
      selectedUid = null;
      DF.UI.toast('已丢弃 ' + d.name, 1200);
    } else if (act === 'use') {
      useItem(bag, it, d);
    } else if (act === 'equipw') {
      equipWeapon(bag, it, d, isStash);
    } else if (act === 'equipa') {
      equipArmor(bag, it, d);
    } else if (act === 'equipb') {
      equipBackpack(bag, it, d);
    }
    renderBag(isStash);
    syncSupplies();
  }

  function useItem(bag, it, d) {
    const p = game.player;
    if (!p || !p.alive) return;
    if (d.cat === 'med') {
      if (p.health >= p.maxHealth) { DF.UI.toast('生命值已满', 1200); return; }
      DF.Inv.remove(bag, it.uid, 1);
      p.health = Math.min(p.maxHealth, p.health + (it.id === 'surgery' ? 100 : it.id === 'bandage' ? 22 : 55));
      p.bleed = 0;
      DF.UI.toast('使用 ' + d.name, 1200);
      game.audio && game.audio.healDone();
    } else if (d.cat === 'plate') {
      DF.Inv.remove(bag, it.uid, 1);
      p.armor.dur = Math.min(p.armor.max, p.armor.dur + (it.id === 'plate_5' ? 80 : 60));
      DF.UI.toast('护甲已修复', 1200);
      game.audio && game.audio.uiClick();
    }
    selectedUid = null;
  }

  function equipWeapon(bag, it, d, isStash) {
    const p = game.player;
    if (!p) return;
    const old = p.slots[0];
    if (old && !isStash) {
      const oid = 'w_' + old.def.id;
      if (!DF.Inv.add(bag, oid, 1)) { DF.UI.toast('背包空间不足，无法更换', 1600); return; }
    }
    DF.Inv.remove(bag, it.uid);
    const def = DF.WEAPONS[d.weaponId];
    const att = DF.defaultAttachments(def);
    att.optic = 'reddot';
    p.slots[0] = { def: def, att: att, stats: DF.computeStats(def, att), ammo: DF.computeStats(def, att).mag, reserve: def.reserve };
    p.cur = 0;
    p.rebuildView();
    if (DF.UI.state) {
      DF.UI.state.loadout.primaryId = def.id;
      DF.UI.state.loadout.att[def.id] = att;
      try { localStorage.setItem('df_zero_dam_loadout', JSON.stringify(DF.UI.state.loadout)); } catch (e) { }
    }
    DF.UI.toast('已装备 ' + def.name, 1400);
    selectedUid = null;
  }

  function equipArmor(bag, it, d) {
    const p = game.player;
    if (!p) return;
    DF.Inv.remove(bag, it.uid);
    if (d.cat === 'armor') {
      p.armor.level = d.level;
      p.armor.max = d.level * 26 + 20;
      p.armor.dur = p.armor.max;
      if (DF.UI.state) DF.UI.state.loadout.armorLevel = d.level;
    } else {
      p.helmet.level = d.level;
      p.helmet.dur = 55 + (d.level - 4) * 8;
      p.helmet.max = p.helmet.dur;
      if (DF.UI.state) DF.UI.state.loadout.helmetLevel = d.level;
    }
    try { if (DF.UI.state) localStorage.setItem('df_zero_dam_loadout', JSON.stringify(DF.UI.state.loadout)); } catch (e) { }
    DF.UI.toast('已穿戴 ' + d.name, 1400);
    selectedUid = null;
  }

  function equipBackpack(bag, it, d) {
    const tier = it.id === 'bp_huge' ? 3 : it.id === 'bp_large' ? 2 : 1;
    if (tier <= DF.Inv.state.backpackTier) { DF.UI.toast('当前背包容量更大', 1200); return; }
    DF.Inv.remove(bag, it.uid);
    DF.Inv.state.backpackTier = tier;
    DF.Inv.save();
    // 扩容：重建战局背包并把旧物品搬过去
    const oldBag = DF.Inv.state.raid;
    const nw = tier === 3 ? 10 : tier === 2 ? 9 : 8;
    const nh = tier === 3 ? 7 : tier === 2 ? 6 : 5;
    DF.Inv.state.raid = DF.Inv.emptyBag(nw, nh);
    oldBag.items.forEach(it2 => DF.Inv.add(DF.Inv.state.raid, it2.id, it2.qty || 1, { silent: true }));
    DF.UI.toast('背包已扩容 · ' + nw + '×' + nh, 1600);
    selectedUid = null;
  }

  /* ------------------------- 摸箱子 ------------------------- */
  function openLoot(container) {
    if (!container || lootOpen) return;
    lootTarget = container;
    lootOpen = true;
    game.metaOpen = true;
    if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
    const panel = el('lootpanel');
    panel.classList.remove('hidden');
    el('loot-title').textContent = container.label || '补给容器';
    el('loot-state').textContent = '搜索中…';
    el('loot-items').innerHTML = '';
    const def = DF.CONTAINER_DEFS[container.kind] || DF.CONTAINER_DEFS.toolbox;
    const speed = (game.player && game.player.operator && game.player.operator.perk.search) || 1;
    const dur = (def.time || 1.4) * speed;
    const bar = el('loot-bar');
    bar.style.width = '0%';
    lootReveal = 0;
    const start = performance.now();
    if (lootTimer) clearInterval(lootTimer);
    lootTimer = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / (dur * 1000));
      bar.style.width = (t * 100).toFixed(0) + '%';
      const revealN = Math.floor(t * container.items.length);
      while (lootReveal < revealN) {
        addLootRow(container, lootReveal);
        lootReveal++;
      }
      if (t >= 1) {
        clearInterval(lootTimer);
        lootTimer = null;
        el('loot-state').textContent = '已搜索 · 点击物品拿取';
        while (lootReveal < container.items.length) {
          addLootRow(container, lootReveal);
          lootReveal++;
        }
        game.audio && game.audio.pickup();
      }
    }, 80);
    renderLootCount();
  }

  function addLootRow(container, i) {
    const it = container.items[i];
    if (!it) return;
    const d = DF.Inv.item(it.id);
    if (!d) return;
    const host = el('loot-items');
    const row = document.createElement('div');
    row.className = 'loot-row r' + d.rarity;
    row.dataset.i = i;
    row.innerHTML =
      '<span class="lr-tag" style="color:' + d.color + '">' + d.tag + '</span>' +
      '<div class="lr-main"><b>' + d.name + '</b><em>' + (it.qty > 1 ? '×' + it.qty + ' · ' : '') + DF.Inv.marketPrice(it.id).toLocaleString('en-US') + ' 哈夫币</em></div>' +
      '<button class="lr-take">拿取</button>';
    row.querySelector('.lr-take').addEventListener('click', (e) => {
      e.stopPropagation();
      takeOne(container, i, row);
    });
    host.appendChild(row);
    row.style.animationDelay = '0ms';
  }

  function takeOne(container, i, row) {
    const it = container.items[i];
    if (!it) return;
    const d = DF.Inv.item(it.id);
    const placed = giveItem(it.id, it.qty || 1, d);
    if (placed <= 0) {
      DF.UI.toast('背包已满或负重不足', 1400);
      return;
    }
    if (placed < (it.qty || 1)) {
      it.qty -= placed;
      DF.UI.toast('背包已满，部分拿取', 1400);
    } else {
      container.items[i] = null;
      if (row) { row.classList.add('taken'); setTimeout(() => row.remove(), 180); }
    }
    game.audio && game.audio.pickup();
    renderLootCount();
  }

  function takeAll() {
    if (!lootTarget) return;
    let n = 0;
    lootTarget.items.forEach((it, i) => {
      if (!it) return;
      const d = DF.Inv.item(it.id);
      const placed = giveItem(it.id, it.qty || 1, d, n > 0);
      if (placed > 0) n++;
      if (placed >= (it.qty || 1)) lootTarget.items[i] = null;
      else if (placed > 0) it.qty -= placed;
    });
    el('loot-items').querySelectorAll('.loot-row').forEach(r => {
      const i = parseInt(r.dataset.i, 10);
      if (!lootTarget.items[i]) { r.classList.add('taken'); setTimeout(() => r.remove(), 180); }
    });
    DF.UI.toast(n > 0 ? '已拿取 ' + n + ' 件物品' : '背包已满', 1400);
    renderLootCount();
    syncSupplies();
  }

  function renderLootCount() {
    if (!lootTarget) return;
    const left = lootTarget.items.filter(Boolean).length;
    el('loot-count').textContent = left > 0 ? '剩余 ' + left + ' 件' : '已搜空';
    el('loot-all').disabled = left === 0;
  }

  function closeLoot() {
    if (!lootOpen) return;
    lootOpen = false;
    game.metaOpen = false;
    if (lootTimer) { clearInterval(lootTimer); lootTimer = null; }
    el('lootpanel').classList.add('hidden');
    if (lootTarget) {
      lootTarget.searched = true;
      if (lootTarget.items.every(x => !x)) {
        lootTarget.opened = true;
        if (lootTarget.marker) lootTarget.marker.visible = false;
        if (lootTarget.mesh) { lootTarget.mesh.rotation.z = 0.14; lootTarget.mesh.position.y = -0.05; }
      }
    }
    lootTarget = null;
    if (game.state === 'playing' && game.requestLock) game.requestLock();
  }

  /* 把物品放入战局背包；弹药直接补入弹袋 */
  function giveItem(id, qty, d, silent) {
    if (!d) return 0;
    if (d.cat === 'ammo') {
      const p = game.player;
      let ok = 0;
      if (p) p.slots.forEach(s => {
        if (s.def.caliber === d.caliber) {
          s.reserve = Math.min(Math.round(s.def.reserve * 2.2), s.reserve + qty);
          ok = qty;
        }
      });
      if (ok > 0) {
        if (!silent) DF.UI.toast('+' + qty + ' 发 ' + d.tag + ' 弹药', 1200);
        return ok;
      }
      // 没有匹配口径的枪械：弹药进背包
    }
    const w = DF.Inv.bagWeight(DF.Inv.state.raid) + d.weight * qty;
    const maxW = DF.Inv.maxWeight();
    if (w > maxW) {
      if (!silent) DF.UI.toast('超出负重上限', 1400);
      return 0;
    }
    const n = DF.Inv.add(DF.Inv.state.raid, id, qty);
    if (n > 0) {
      if (!silent) DF.UI.toast('+ ' + d.name + (qty > 1 ? ' ×' + qty : ''), 1300);
      syncSupplies();
    }
    return n;
  }

  /* 补给品数量与背包同步 */
  function syncSupplies() {
    const p = game && game.player;
    if (!p || !DF.Inv.state.raidActive) return;
    const bag = DF.Inv.state.raid;
    p.meds = DF.Inv.count(bag, 'med');
    p.plates = DF.Inv.count(bag, 'plate');
    p.grenades = DF.Inv.count(bag, 'nade') + ((p.operator.perk && p.operator.perk.grenade) || 0);
  }

  function consume(cat) {
    if (!DF.Inv.state.raidActive) return;
    const bag = DF.Inv.state.raid;
    const it = bag.items.filter(i => {
      const d = DF.Inv.item(i.id);
      return d && d.cat === cat;
    })[0];
    if (!it) return;
    DF.Inv.remove(bag, it.uid, 1);
  }

  function startRaid(loadout) {
    const bag = DF.Inv.newRaid();
    const meds = loadout.meds !== undefined ? loadout.meds : 2;
    const plates = loadout.plates !== undefined ? loadout.plates : 2;
    const nades = loadout.grenades !== undefined ? loadout.grenades : 2;
    if (meds > 0) DF.Inv.add(bag, 'med_kit', meds, { silent: true });
    if (plates > 0) DF.Inv.add(bag, 'plate_4', plates, { silent: true });
    if (nades > 0) DF.Inv.add(bag, 'nade', nades, { silent: true });
    syncSupplies();
    DF.Inv.save();
  }

  function endRaid(extracted) {
    if (!DF.Inv.state.raidActive) return { moved: 0 };
    const v = DF.Inv.bagValue(DF.Inv.state.raid);
    const r = DF.Inv.endRaid(extracted);
    if (extracted) DF.UI.toast('战利品已存入仓库 · 估值 ' + v.toLocaleString('en-US'), 2600);
    return r;
  }

  /* ------------------------- 交易行 ------------------------- */
  const BUY_LISTS = {
    supply: ['med_kit', 'bandage', 'surgery', 'plate_4', 'plate_5', 'nade', 'smoke', 'ammo_556', 'ammo_762', 'ammo_9', 'ammo_338', 'bp_small', 'bp_large', 'bp_huge'],
    gear: ['armor_4', 'armor_5', 'helmet_4', 'helmet_5'],
    weapon: DF.WEAPON_ORDER.map(id => 'w_' + id)
  };

  function openMarket(open) {
    marketOpen = open;
    const s = el('market');
    if (!s) return;
    s.classList.toggle('hidden', !open);
    if (open) {
      if (game.state !== 'menu') return;
      hideMenuScreens();
      el('menu').classList.add('hidden');
      el('loadout').classList.add('hidden');
      renderMarket();
      updateWallet();
    } else {
      el('menu').classList.remove('hidden');
    }
  }

  function hideMenuScreens() {
    el('menu').classList.add('hidden');
    el('loadout').classList.add('hidden');
    el('result').classList.add('hidden');
  }

  function renderMarket() {
    const host = el('mk-list');
    if (!host) return;
    let html = '';
    if (marketTab === 'sell') {
      const items = DF.Inv.state.stash.items;
      if (!items.length) html = '<div class="mk-empty">仓库里还没有战利品。进入战局搜索补给箱，撤离后即可在这里出售。</div>';
      const byId = {};
      items.forEach(it => {
        if (!byId[it.id]) byId[it.id] = { id: it.id, qty: 0, uids: [] };
        byId[it.id].qty += it.qty || 1;
        byId[it.id].uids.push(it.uid);
      });
      Object.keys(byId).forEach(id => {
        const g = byId[id];
        const d = DF.Inv.item(id);
        if (!d) return;
        html += '<div class="mk-row r' + d.rarity + '">' +
          '<span class="lr-tag" style="color:' + d.color + '">' + d.tag + '</span>' +
          '<div class="lr-main"><b>' + d.name + '</b><em>×' + g.qty + ' · 单价 ' + DF.Inv.sellPrice(id).toLocaleString('en-US') + '</em></div>' +
          '<div class="mk-price">' + (DF.Inv.sellPrice(id) * g.qty).toLocaleString('en-US') + '</div>' +
          '<button class="mk-btn" data-sell="' + id + '">全部卖出</button></div>';
      });
    } else {
      const list = BUY_LISTS[marketTab] || BUY_LISTS.supply;
      list.forEach(id => {
        const d = DF.Inv.item(id);
        if (!d) return;
        const price = DF.Inv.marketPrice(id);
        const can = DF.Inv.state.money >= price;
        html += '<div class="mk-row r' + d.rarity + '">' +
          '<span class="lr-tag" style="color:' + d.color + '">' + d.tag + '</span>' +
          '<div class="lr-main"><b>' + d.name + '</b><em>' + d.desc + '</em></div>' +
          '<div class="mk-price">' + price.toLocaleString('en-US') + '</div>' +
          '<button class="mk-btn' + (can ? '' : ' dim') + '" data-buy="' + id + '">' + (can ? '购买' : '余额不足') + '</button></div>';
      });
    }
    host.innerHTML = html;
    host.querySelectorAll('[data-sell]').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.dataset.sell;
        const uids = DF.Inv.state.stash.items.filter(i => i.id === id).map(i => i.uid);
        uids.forEach(u => DF.Inv.sell(u));
        DF.UI.toast('已卖出 ' + (DF.Inv.item(id) || {}).name, 1400);
        game.audio && game.audio.uiClick();
      });
    });
    host.querySelectorAll('[data-buy]').forEach(b => {
      b.addEventListener('click', () => {
        const r = DF.Inv.buy(b.dataset.buy, 1);
        if (r.ok) {
          DF.UI.toast('已购入 ' + DF.Inv.item(b.dataset.buy).name, 1400);
          game.audio && game.audio.pickup();
          renderMarket();
        } else {
          DF.UI.toast(r.msg, 1400);
          game.audio && game.audio.denied();
        }
      });
    });
  }

  return {
    init: init,
    openLoot: openLoot,
    closeLoot: closeLoot,
    openLootPanel: openLoot,
    toggleBag: toggleBag,
    openStash: openStash,
    closeBag: closeBag,
    openMarket: openMarket,
    renderMarket: renderMarket,
    startRaid: startRaid,
    endRaid: endRaid,
    syncSupplies: syncSupplies,
    consume: consume,
    updateWallet: updateWallet,
    get bagOpen() { return bagOpen; },
    get lootOpen() { return lootOpen; },
    get marketOpen() { return marketOpen; }
  };
})();
