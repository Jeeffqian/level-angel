/* =========================================================
   DELTA FORCE : ZERO DAM  —  人机 AI
   ========================================================= */
window.DF = window.DF || {};

DF.Bots = (function () {
  const NAMES = [
    '蝰蛇', '幽灵', '铁砧', '游隼', '夜枭', '短剑', '山猫', '碎石',
    '东风', '苍狼', '扳机', '灰狗', '钢针', '白鲨', '冷锋', '红隼',
    '雷电', '铁锤', '雨燕', '北极星', '毒蜂', '火蜥', '沙暴', '孤狼'
  ];
  const SKILLS = ['新兵', '老兵', '精锐', '王牌'];

  function rand(a, b) { return a + Math.random() * (b - a); }

  class Bot {
    constructor(game, index, opts) {
      opts = opts || {};
      this.game = game;
      this.index = index;
      this.name = 'AI·' + NAMES[index % NAMES.length];
      this.skillTier = opts.skill !== undefined ? opts.skill : Math.min(3, Math.floor(Math.random() * 3.4));
      this.skill = 0.42 + this.skillTier * 0.17 + rand(-0.05, 0.05);
      this.maxHealth = 100;
      this.health = 100;
      this.armor = { level: opts.armorLevel || (3 + Math.min(2, this.skillTier)), dur: 70, max: 70 };
      this.helmet = { level: 3, dur: 45, max: 45 };
      this.pos = new THREE.Vector3();
      this.vel = new THREE.Vector3();
      this.yaw = 0;
      this.alive = true;
      this.state = 'patrol';
      this.target = null;
      this.lastSeen = null;
      this.lastSeenTime = -99;
      this.alertPoint = null;
      this.path = null;
      this.pathIdx = 0;
      this.repathTimer = Math.random() * 2.2;
      this.thinkTimer = Math.random() * 0.2;
      this.fireTimer = 0;
      this.burstLeft = 0;
      this.burstPause = 0;
      this.hasLOS = false;
      this.losTimer = 0;
      this.reactionTimer = 0;
      this.deadTime = 0;
      this.walkPhase = Math.random() * 6.28;
      this.moving = false;
      this.spottedTimer = 0;
      this.strafeDir = Math.random() < 0.5 ? 1 : -1;
      this.strafeTimer = rand(1, 3);
      this.weapon = this.pickWeapon();
      this.weaponName = this.weapon.name;
      this.ammo = this.weapon.mag;
      this.reloadTimer = 0;
      this.grenadeCd = rand(20, 40);
      this.damageFlash = 0;

      const model = DF.Models.buildOperator('enemy');
      this.model = model;
      this.root = model.root;
      this.root.position.copy(this.pos);
      // 低模武器
      this.gun = DF.Models.buildGun(this.weapon, this.defaultAttachments(this.weapon), { detail: 'low', arms: false });
      this.gun.scale.setScalar(0.95);
      model.gunMount.add(this.gun);
      this.gun.rotation.set(0, 0, 0);
      this.gun.position.set(0, 0, 0);
      // 持枪姿态
      model.armR.pivot.rotation.set(0.2, 0.08, 0.2);
      model.armR.fore.rotation.x = 1.25;
      model.armL.pivot.rotation.set(0.62, -0.12, -0.42);
      model.armL.fore.rotation.x = 1.02;

      // 血条
      const barBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x1a1c1e, transparent: true, opacity: 0.75, depthTest: false }));
      barBg.scale.set(0.9, 0.1, 1);
      barBg.position.set(0, 2.24, 0);
      barBg.visible = false;
      this.root.add(barBg);
      const barFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xd9463a, transparent: true, depthTest: false }));
      barFg.scale.set(0.86, 0.06, 1);
      barFg.position.set(0, 2.24, 0.01);
      barFg.visible = false;
      this.root.add(barFg);
      this.barBg = barBg;
      this.barFg = barFg;

      // LOD：整具模型与武器压成极少数 draw call（约为原来的 1/10）
      if (!opts.fullDetail) {
        DF.Models.mergeRigColored(model, model.camo);
        DF.Models.mergeColored(this.gun, null, null, { roughness: 0.55, metalness: 0.4 });
      }
    }

    pickWeapon() {
      const pool = ['m4a1', 'ak12', 'k416', 'vector', 'mp5', 'scarh', 'pkm', 'm700'];
      const w = DF.WEAPONS[pool[Math.floor(Math.random() * pool.length)]];
      return w;
    }
    defaultAttachments(def) {
      const a = DF.defaultAttachments(def);
      if (this.skillTier >= 2) a.optic = 'reddot';
      if (this.skillTier >= 3) { a.muzzle = 'comp'; a.grip = 'vertical'; }
      return a;
    }

    spawn(x, z) {
      this.pos.set(x, 0, z);
      this.root.position.copy(this.pos);
      this.alive = true;
      this.health = this.maxHealth;
      this.armor.dur = this.armor.max;
      this.root.rotation.set(0, 0, 0);
      this.root.visible = true;
      this.barBg.visible = false;
      this.barFg.visible = false;
      this.state = 'patrol';
      this.path = null;
      this.pathIdx = 0;
      this.repathTimer = 0;
      this.yaw = Math.random() * Math.PI * 2;
      this.root.rotation.y = this.yaw;
    }

    get eyeY() { return 1.58; }

    /* ------------------- 感知 ------------------- */
    canSee(targetPos, targetCrouch, targetMoving, skipLOS) {
      const dx = targetPos.x - this.pos.x;
      const dz = targetPos.z - this.pos.z;
      const dy = targetPos.y - (this.pos.y + 1.5);
      const dist = Math.sqrt(dx * dx + dz * dz + dy * dy);
      let range = 34 + this.skill * 24;
      if (targetCrouch) range *= 0.82;
      if (dist > range) return false;
      const ang = Math.atan2(-dx, -dz);
      let diff = Math.abs(((ang - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const fov = this.state === 'combat' ? Math.PI * 0.95 : Math.PI * 0.62;
      if (diff > fov && dist > 6) return false;
      if (skipLOS) return true;
      const from = new THREE.Vector3(this.pos.x, this.pos.y + 1.68, this.pos.z);
      const to = targetPos.clone();
      to.y = Math.max(targetPos.y + 0.6, targetPos.y + (targetCrouch ? 0.85 : 1.45));
      return this.game.hasLOS(from, to);
    }

    /* ------------------- 伤害 ------------------- */
    takeDamage(amount, opt) {
      if (!this.alive) return 0;
      opt = opt || {};
      const zone = opt.zone || 'body';
      let dmg = amount;
      if (zone === 'head') {
        const helm = this.helmet;
        if (helm && helm.dur > 0) {
          const diff = (opt.pen || 3) - helm.level;
          dmg *= diff >= 0 ? 1.55 : Math.max(0.35, 1.15 + diff * 0.22);
          helm.dur = Math.max(0, helm.dur - amount * 0.7);
          this.game.stats.armorBroken += 0.7;
        } else {
          dmg *= 2.1;
        }
      } else if (zone === 'limb') {
        dmg *= 0.82;
      }
      if (zone !== 'head' && this.armor.dur > 0) {
        const diff = (opt.pen || 3) - this.armor.level;
        if (diff >= 0) {
          dmg *= 0.82;
          this.armor.dur = Math.max(0, this.armor.dur - amount * 0.36);
        } else {
          dmg *= Math.max(0.16, 0.58 + diff * 0.12);
          this.armor.dur = Math.max(0, this.armor.dur - amount * 0.95);
        }
      }
      dmg = Math.max(1, Math.round(dmg));
      this.health -= dmg;
      this.damageFlash = 0.15;
      this.barBg.visible = true;
      this.barFg.visible = true;
      this.barFg.scale.x = 0.86 * Math.max(0, this.health / this.maxHealth);
      // 感知到攻击者
      if (opt.from) {
        this.lastSeen = opt.from.clone();
        this.lastSeenTime = this.game.time;
        this.alertPoint = opt.from.clone();
        if (this.state !== 'combat') this.state = 'alert';
        this.reactionTimer = 0.5 + (1 - this.skill) * 0.45;
      }
      if (this.health <= 0) {
        this.die(opt);
        return dmg;
      }
      return dmg;
    }

    die(opt) {
      this.alive = false;
      this.state = 'dead';
      this.deadTime = 0;
      this.barBg.visible = false;
      this.barFg.visible = false;
      this.model.armL.pivot.rotation.x = 1.0;
      this.model.armR.pivot.rotation.x = 1.0;
      this.game.onBotKilled(this, opt || {});
    }

    /* ------------------- 目标选择 ------------------- */
    findTarget() {
      const g = this.game;
      let best = null, bestDist = 1e9;
      const consider = (pos, ref, isPlayer) => {
        const dx = pos.x - this.pos.x, dz = pos.z - this.pos.z;
        const d = dx * dx + dz * dz;
        if (d > 1600) return;
        if (d < bestDist) {
          if (isPlayer) {
            if (!g.player.alive) return;
            if (!this.canSee(pos, g.player.crouching, g.player.speed2d > 2)) return;
            best = ref; bestDist = d;
          } else {
            if (!ref.alive) return;
            // 远距离 AI 互射跳过射线检测以控制开销
            if (!this.canSee(pos, false, ref.moving, d > 625)) return;
            best = ref; bestDist = d;
          }
        }
      };
      consider(g.player.pos, g.player, true);
      const nearPlayer = Math.hypot(this.pos.x - g.player.pos.x, this.pos.z - g.player.pos.z) < 85;
      if (g.mode === 'br' && nearPlayer) {
        for (let i = 0; i < g.bots.length; i++) {
          const b = g.bots[i];
          if (b === this || !b.alive) continue;
          consider(b.pos, b, false);
        }
      }
      return best;
    }

    /* ------------------- 更新 ------------------- */
    update(dt, game) {
      if (!this.alive) {
        this.deadTime += dt;
        const t = Math.min(1, this.deadTime * 2.6);
        this.root.rotation.x = -t * Math.PI * 0.48;
        this.root.position.y = -Math.min(0.35, this.deadTime * 0.25);
        this.root.position.y += 0;
        return;
      }
      this.damageFlash = Math.max(0, this.damageFlash - dt);
      this.repathTimer -= dt;
      const distToPlayer = this.pos.distanceTo(game.player.pos);

      /* --- 思考 --- */
      this.thinkTimer -= dt;
      if (this.thinkTimer <= 0) {
        this.thinkTimer = 0.16 + Math.random() * 0.12;
        const prev = this.target;
        const t = this.findTarget();
        if (t) {
          if (!prev || prev !== t) this.reactionTimer = 0.55 + (1 - this.skill) * 0.7 + Math.random() * 0.3;
          this.target = t;
          this.lastSeen = t.pos.clone();
          this.lastSeenTime = game.time;
          if (this.state !== 'combat') {
            this.state = 'combat';
            this.burstLeft = 0;
          }
        } else if (this.state === 'combat') {
          this.state = 'search';
          this.target = null;
          this.setPath(this.lastSeen ? this.lastSeen.x : this.pos.x, this.lastSeen ? this.lastSeen.z : this.pos.z, true);
        } else if (this.state === 'search' && game.time - this.lastSeenTime > 9) {
          this.state = 'patrol';
        }
      }

      /* --- 状态机 --- */
      if (this.state === 'combat' && this.target) {
        const tpos = this.target.pos;
        const dx = tpos.x - this.pos.x, dz = tpos.z - this.pos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        const desired = Math.atan2(-dx, -dz);
        this.yaw = this.turnTo(this.yaw, desired, dt * (1.7 + this.skill * 1.7));
        const idealMin = this.weapon.slots.includes('grip') ? 12 : 10;
        const idealMax = this.weapon.dmg > 60 ? 60 : (this.weapon.rpm > 800 ? 16 : 26);
        this.strafeTimer -= dt;
        if (this.strafeTimer <= 0) { this.strafeTimer = rand(0.9, 2.4); this.strafeDir *= -1; }
        let moveX = 0, moveZ = 0;
        if (dist > idealMax) {
          moveX = dx / dist; moveZ = dz / dist;
        } else if (dist < idealMin) {
          moveX = -dx / dist; moveZ = -dz / dist;
        } else {
          moveX = -dz / dist * this.strafeDir * 0.75;
          moveZ = dx / dist * this.strafeDir * 0.75;
        }
        this.move(moveX, moveZ, dt, game, 3.6 + this.skill * 1.4);
        // 开火
        this.reactionTimer -= dt;
        if (this.reactionTimer <= 0) {
          this.tryShoot(dt, game, dist);
        }
      } else if (this.state === 'search' && this.lastSeen) {
        if (this.repathTimer <= 0 || !this.path) this.setPath(this.lastSeen.x, this.lastSeen.z, true);
        this.followPath(dt, game, 4.4);
        if (!this.path || this.pathIdx >= this.path.length) {
          if (game.time - this.lastSeenTime > 2.5) this.state = 'patrol';
        }
      } else if (this.state === 'alert' && this.alertPoint) {
        const dx = this.alertPoint.x - this.pos.x, dz = this.alertPoint.z - this.pos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        this.yaw = this.turnTo(this.yaw, Math.atan2(-dx, -dz), dt * 2.2);
        if (dist > 4) {
          if (this.repathTimer <= 0 || !this.path) this.setPath(this.alertPoint.x, this.alertPoint.z, false);
          this.followPath(dt, game, 3.6);
        } else if (game.time - this.lastSeenTime > 6) {
          this.state = 'patrol';
          this.path = null;
        }
      } else {
        // 巡逻
        if (!this.path || this.pathIdx >= this.path.length) {
          this.moving = false;
          if (this.repathTimer <= 0) {
            const p = game.randomNavPoint(this.pos, 18, 70);
            if (p) this.setPath(p.x, p.z, false);
            this.repathTimer = rand(2, 6);
          }
        } else {
          this.followPath(dt, game, 2.4);
        }
      }

      /* --- 视觉表现 --- */
      const moving = this.moving;
      if (moving) this.walkPhase += dt * (this.state === 'combat' ? 9 : 6);
      const sw = moving ? Math.sin(this.walkPhase) * 0.6 : 0;
      this.model.legR.pivot.rotation.x = sw;
      this.model.legL.pivot.rotation.x = -sw;
      this.model.legR.shin.rotation.x = Math.max(0, -sw) * 0.7;
      this.model.legL.shin.rotation.x = Math.max(0, sw) * 0.7;
      this.model.body.position.y = moving ? Math.abs(Math.sin(this.walkPhase * 2)) * 0.03 : 0;
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      // 命中闪红
      if (this.damageFlash > 0) {
        this.model.body.position.x = (Math.random() - 0.5) * 0.03;
      } else {
        this.model.body.position.x = 0;
      }
      this.spottedTimer = Math.max(0, this.spottedTimer - dt);
      if (distToPlayer < 70 && game.isVisibleToPlayer(this)) {
        this.spottedTimer = 4;
      }
      // 换弹
      if (this.ammo <= 0) {
        this.reloadTimer += dt;
        if (this.reloadTimer > 2.4) { this.ammo = this.weapon.mag; this.reloadTimer = 0; }
      }
    }

    turnTo(cur, target, maxStep) {
      let diff = target - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= maxStep) return target;
      return cur + Math.sign(diff) * maxStep;
    }

    checkPath(game, tx, tz) {
      if (!this.path || this.repathTimer <= 0) {
        const goal = (tx !== undefined) ? { x: tx, z: tz } : (this.target ? this.target.pos : null);
        if (goal) {
          this.setPath(goal.x, goal.z, false);
          this.repathTimer = rand(1.4, 2.6);
        }
      }
    }

    setPath(tx, tz, exact) {
      // 全局限流：每帧最多 3 次 A*，避免同帧大批寻路卡顿
      const g = this.game;
      if (g._pathBudget === undefined) g._pathBudget = 3;
      if (g._pathBudget <= 0) { this.path = null; return; }
      g._pathBudget--;
      const nav = this.game.world.nav;
      let path = nav.findPath(this.pos.x, this.pos.z, tx, tz);
      if (!path || !path.length) {
        path = [{ x: tx, z: tz }];
      }
      this.path = path;
      this.pathIdx = 0;
      this.repathTimer = rand(1.4, 2.8);
    }

    followPath(dt, game, speed) {
      if (!this.path || this.pathIdx >= this.path.length) { this.moving = false; return; }
      const wp = this.path[this.pathIdx];
      const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 1.1) {
        this.pathIdx++;
        if (this.pathIdx >= this.path.length) { this.moving = false; return; }
        return;
      }
      const desired = Math.atan2(-dx, -dz);
      this.yaw = this.turnTo(this.yaw, desired, dt * 5.5);
      this.move(dx / dist, dz / dist, dt, game, speed);
    }

    /* ------------------- 移动与碰撞 ------------------- */
    move(nx, nz, dt, game, speed) {
      if (!nx && !nz) { this.moving = false; return; }
      const len = Math.hypot(nx, nz) || 1;
      nx /= len; nz /= len;
      this.moving = true;
      const v = speed * dt;
      const r = 0.38;
      const world = game.world;
      let px = this.pos.x + nx * v;
      let pz = this.pos.z + nz * v;
      // 与其他 AI 分离
      for (let i = 0; i < game.bots.length; i++) {
        const b = game.bots[i];
        if (b === this || !b.alive) continue;
        const ddx = px - b.pos.x, ddz = pz - b.pos.z;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < 1.0 && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          px += (ddx / d) * (1 - d) * 0.5;
          pz += (ddz / d) * (1 - d) * 0.5;
        }
      }
      // AABB 碰撞
      for (let i = 0; i < world.colliders.length; i++) {
        const c = world.colliders[i];
        if (c.maxY < 0.35 || c.minY > 1.7) continue;
        if (px + r > c.minX && px - r < c.maxX && pz + r > c.minZ && pz - r < c.maxZ) {
          // 沿最小穿透方向推出
          const dxL = (px + r) - c.minX, dxR = c.maxX - (px - r);
          const dzL = (pz + r) - c.minZ, dzR = c.maxZ - (pz - r);
          const m = Math.min(dxL, dxR, dzL, dzR);
          if (m === dxL) px = c.minX - r;
          else if (m === dxR) px = c.maxX + r;
          else if (m === dzL) pz = c.minZ - r;
          else pz = c.maxZ + r;
        }
      }
      this.pos.x = Math.max(-96, Math.min(96, px));
      this.pos.z = Math.max(-96, Math.min(96, pz));
    }

    /* ------------------- 射击 ------------------- */
    tryShoot(dt, game, dist) {
      if (this.ammo <= 0) return;
      if (this.reloadTimer > 0) return;
      if (!this.target) return;
      if (!this.hasLOS) {
        this.losTimer -= dt;
        if (this.losTimer <= 0) {
          this.losTimer = 0.12;
          const from = new THREE.Vector3(this.pos.x, 1.68, this.pos.z);
          const to = this.target.pos.clone();
          to.y += this.target === game.player ? (game.player.crouching ? 0.85 : 1.42) : 1.3;
          this.hasLOS = game.hasLOS(from, to);
        }
        return;
      }
      // 对准检查
      const dx = this.target.pos.x - this.pos.x, dz = this.target.pos.z - this.pos.z;
      const desired = Math.atan2(-dx, -dz);
      let diff = Math.abs(((desired - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff > 0.22) return;

      if (this.burstPause > 0) {
        this.burstPause -= dt;
        return;
      }
      this.fireTimer -= dt;
      if (this.fireTimer > 0) return;
      if (this.burstLeft <= 0) {
        this.burstLeft = 2 + Math.floor(this.skill * 3);
        this.burstPause = rand(0.95, 2.05) * (1.2 - this.skill * 0.3);
        return;
      }
      const rpm = this.weapon.rpm;
      const vsPlayer = this.target === game.player;
      this.fireTimer = (60 / rpm) * (vsPlayer ? 1.45 : 1.12);
      this.burstLeft--;
      this.ammo--;
      this.hasLOS = false;
      this.losTimer = 0;

      const muzzle = new THREE.Vector3(this.pos.x, 1.44, this.pos.z);
      const targetPos = this.target.pos.clone();
      const isPlayer = this.target === game.player;
      const headY = isPlayer ? (game.player.crouching ? 1.05 : 1.7) : 1.72;
      targetPos.y = targetPos.y + headY;
      // 命中判定
      // 基础命中率随距离明显衰减，近距离也不再是激光枪
      const distFall = 1 - Math.max(0, Math.min(1, (dist - 8) / 58)) * 0.62;
      let chance = (0.24 + this.skill * 0.13) * distFall;
      if (!isPlayer) chance *= 0.8;
      if (isPlayer) {
        if (game.player.crouching) chance *= 0.8;
        if (game.player.speed2d > 3) chance *= 0.76;
        if (game.player.ads) chance *= 0.94;
      } else if (this.target.moving) {
        chance *= 0.85;
      }
      chance = Math.max(0.03, Math.min(0.4, chance));
      const hit = Math.random() < chance;
      let end;
      if (hit) {
        end = targetPos.clone();
      } else {
        const spread = 0.4 + dist * 0.02;
        end = targetPos.clone().add(new THREE.Vector3(rand(-spread, spread), rand(-spread * 0.6, spread * 0.6), rand(-spread, spread)));
      }
      // 枪口位置修正
      const dir = end.clone().sub(muzzle).normalize();
      const start = muzzle.clone().addScaledVector(dir, 0.5);
      game.effects.tracer(start, end, this.weapon.integral ? 0xffd27a : 0xffe2a0, 0.055);
      game.effects.muzzleFlash(this.pos.clone().add(new THREE.Vector3(Math.sin(this.yaw) * -0.55, 1.44, Math.cos(this.yaw) * -0.55)), 0.5);
      game.audio.shotAt(this.pos, this.weapon, this.weapon.integral);
      if (hit) {
        const headChance = 0.04 + this.skill * 0.1;
        const zone = Math.random() < headChance ? 'head' : (Math.random() < 0.24 ? 'limb' : 'body');
        let dmg = this.weapon.dmg * (0.82 + Math.random() * 0.26);
        if (!isPlayer) dmg *= 0.3;
        else dmg *= 0.66;  // 对玩家稍作削弱，拉长 TTK
        if (isPlayer) {
          game.damagePlayer(dmg, 3, zone, this.name, this.pos, this.weapon.name);
        } else {
          this.target.takeDamage(dmg, { zone: zone, pen: 3, from: this.pos.clone(), by: this.name, weapon: this.weapon.name });
        }
        game.effects.impact(end, 'blood');
      } else {
        game.effects.impact(end, 'spark');
      }
      if (isPlayer) {
        const d = end.distanceTo(game.player.pos);
        if (d < 5) game.audio.whizz(end);
      }
    }
  }

  return { Bot: Bot, NAMES: NAMES, SKILLS: SKILLS };
})();
