/* =========================================================
   DELTA FORCE : ZERO DAM  —  玩家控制器
   ========================================================= */
window.DF = window.DF || {};

DF.Player = (function () {
  const DEG = Math.PI / 180;
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  class Player {
    constructor(game) {
      this.game = game;
      this.pos = new THREE.Vector3();
      this.vel = new THREE.Vector3();
      this.yaw = 0;
      this.pitch = 0;
      this.height = 1.84;
      this.eyeHeight = 1.66;
      this.crouching = false;
      this.sprinting = false;
      this.ads = false;
      this.adsT = 0;
      this.lean = 0;
      this.leanTarget = 0;
      this.onGround = true;
      this.speed2d = 0;
      this.stamina = 100;
      this.maxHealth = 100;
      this.health = 100;
      this.armor = { level: 4, dur: 100, max: 100 };
      this.helmet = { level: 4, dur: 55, max: 55 };
      this.alive = true;
      this.meds = 2;
      this.plates = 2;
      this.grenades = 2;
      this.ammoTier = 3;
      this.operator = DF.OPERATORS[0];
      this.slots = [];
      this.cur = 0;
      this.reloading = false;
      this.reloadTimer = 0;
      this.reloadDur = 2;
      this.switching = 0;
      this.fireTimer = 0;
      this.boltTimer = 0;
      this.bloom = 0;
      this.recoilAccum = 0;
      this.recoilKick = 0;
      this.recoilYaw = 0;
      this.healing = 0;
      this.healDur = 0;
      this.healingTotal = 0;
      this.plating = 0;
      this.plateDur = 0;
      this.bleed = 0;
      this.grenadeCd = 0;
      this.viewGroup = null;
      this.flash = null;
      this.drop = null;
      this.footTimer = 0;
      this.bobPhase = 0;
      this.swayX = 0;
      this.swayY = 0;
      this.deathTime = 0;
      this.lastDamageTime = -99;
      this.damagePulse = 0;
      this.stats = { kills: 0, damage: 0, shots: 0, hits: 0, headshots: 0, loot: 0 };
      this.extracted = false;
      this.landed = false;
    }

    /* ------------------- 装备 ------------------- */
    applyLoadout(lo) {
      this.operator = DF.OPERATORS.filter(o => o.id === lo.operatorId)[0] || DF.OPERATORS[0];
      this.ammoTier = lo.ammoTier || 3;
      const tier = DF.AMMO_TIERS[this.ammoTier - 1];
      const mk = (def) => {
        const att = Object.assign(DF.defaultAttachments(def), lo.att && lo.att[def.id] ? lo.att[def.id] : {});
        const stats = DF.computeStats(def, att);
        return { def: def, att: att, stats: stats, ammo: stats.mag, reserve: def.reserve };
      };
      const primary = DF.WEAPONS[lo.primaryId] || DF.WEAPONS.m4a1;
      this.slots = [mk(primary), mk(DF.PISTOL)];
      this.cur = 0;
      this.maxHealth = 100;
      this.health = 100;
      this.armor = { level: lo.armorLevel || 4, dur: (lo.armorLevel || 4) * 26 + 20, max: (lo.armorLevel || 4) * 26 + 20 };
      if (this.operator.perk && this.operator.perk.armorAdd) {
        this.armor.dur += this.operator.perk.armorAdd;
        this.armor.max += this.operator.perk.armorAdd;
      }
      this.helmet = { level: lo.helmetLevel || 4, dur: 55, max: 55 };
      this.meds = lo.meds !== undefined ? lo.meds : 2;
      this.plates = lo.plates !== undefined ? lo.plates : 2;
      this.grenades = (lo.grenades !== undefined ? lo.grenades : 2) + (this.operator.perk.grenade || 0);
      this.ammoName = tier ? tier.name : '三级弹';
      this.rebuildView();
    }

    rebuildView() {
      const g = this.game;
      if (this.viewGroup) {
        g.viewScene.remove(this.viewGroup);
        this.viewGroup = null;
      }
      const w = this.weapon;
      if (!w) return;
      const model = DF.Models.buildGun(w.def, w.att, { detail: 'high', arms: !window.__NOARMS });
      g.viewScene.add(model);
      this.viewGroup = model;
      // 枪口焰
      const muzzle = model.userData.muzzle;
      if (muzzle) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), mat);
        flash.position.set(0, 0, -0.06);
        flash.visible = false;
        muzzle.add(flash);
        const flash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.5), mat);
        flash2.rotation.z = Math.PI / 2;
        flash2.position.set(0, 0, -0.02);
        flash2.visible = false;
        muzzle.add(flash2);
        this.flash = flash;
        this.flash2 = flash2;
        this.flashTime = 0;
      }
      // 瞄具光点（红点/全息）
      this.reticleDot = null;
      model.traverse(o => {
        if (o.isMesh && o.material && o.material.emissive && o.material.color && o.material.color.getHex() === 0xff3b2f) {
          if (!this.reticleDot) this.reticleDot = o;
        }
      });
    }

    get weapon() { return this.slots[this.cur]; }

    /* ------------------- 出生 ------------------- */
    spawn(x, z, opts) {
      opts = opts || {};
      this.pos.set(x, opts.y || 0, z);
      this.vel.set(0, 0, 0);
      this.alive = true;
      this.health = this.maxHealth;
      this.stamina = 100;
      this.bleed = 0;
      this.deathTime = 0;
      this.yaw = opts.yaw !== undefined ? opts.yaw : Math.random() * Math.PI * 2;
      this.pitch = 0;
      this.ads = false;
      this.adsT = 0;
      this.reloading = false;
      this.reloadTimer = 0;
      this.fireTimer = 0;
      this.boltTimer = 0;
      this.healing = 0;
      this.plating = 0;
      this.drop = null;
      this.slots.forEach(s => { s.ammo = s.stats.mag; s.reserve = s.def.reserve; });
      this.cur = 0;
      this.landed = true;
      this.landedTime = 0;
      this.rebuildView();
      if (this.game.camera) {
        this.game.camera.position.set(x, this.pos.y + this.eyeHeight, z);
      }
    }

    startDrop(x, z, y) {
      this.pos.set(x, y, z);
      this.vel.set(0, -6, 0);
      this.drop = { phase: 'free', alt: y };
      this.yaw = Math.random() * Math.PI * 2;
      this.pitch = -0.92;
      this.landed = true;
      this.rebuildView();
    }

    /* ------------------- 主更新 ------------------- */
    update(dt, input) {
      const g = this.game;
      if (!this.alive) { this.deathTime += dt; return; }

      // 数值卫生：任何 NaN 都会让相机矩阵失效导致黑屏，这里统一兜底
      if (!isFinite(this.pitch)) this.pitch = 0;
      if (!isFinite(this.yaw)) this.yaw = 0;
      if (!isFinite(this.recoilAccum)) this.recoilAccum = 0;
      if (!isFinite(this.recoilYaw)) this.recoilYaw = 0;
      if (!isFinite(this.recoilKick)) this.recoilKick = 0;
      if (!isFinite(this.adsT)) this.adsT = 0;
      if (!isFinite(this.health)) this.health = 1;

      this.damagePulse = Math.max(0, this.damagePulse - dt * 1.6);
      this.grenadeCd = Math.max(0, this.grenadeCd - dt);

      // 跳伞阶段
      if (this.drop) {
        this.updateDrop(dt, input);
        return;
      }

      // 治疗 / 装护甲片
      if (this.healing > 0) {
        const before = this.healing;
        this.healing -= dt;
        const healed = Math.min(before, dt) / this.healingTotal * 70;
        this.health = Math.min(this.maxHealth, this.health + healed);
        if (this.healing <= 0) { this.healing = 0; g.audio.healDone(); }
      }
      if (this.plating > 0) {
        const before = this.plating;
        this.plating -= dt;
        const add = Math.min(before, dt) / this.plateDur * 55;
        this.armor.dur = Math.min(this.armor.max, this.armor.dur + add);
        if (this.plating <= 0) { this.plating = 0; g.audio.healDone(); }
      }
      if (this.bleed > 0) {
        this.health -= this.bleed * dt;
        if (this.health <= 0) { this.health = 0; this.die('失血过多'); return; }
      }

      /* ---- 移动 ---- */
      const wantAds = input.ads && !this.sprinting && this.healing <= 0 && this.plating <= 0 && !this.drop;
      if (wantAds !== this.ads) this.ads = wantAds;
      this.adsT = clamp(this.adsT + (this.ads ? dt / Math.max(0.08, this.weapon.stats.adsTime * (this.operator.perk.ads || 1)) : -dt / 0.16), 0, 1);

      const moveInput = _v1.set(input.right, 0, -input.forward);
      const moving = moveInput.lengthSq() > 0.001;
      if (moving) moveInput.normalize();

      this.crouching = !!input.crouch;
      const canSprint = input.sprint && moving && input.forward > 0.2 && !this.ads && !this.crouching && this.stamina > 4;
      this.sprinting = canSprint && this.healing <= 0;

      let speed = 4.55;
      speed *= 1 + (this.weapon.stats.mobility - 60) * 0.0042;
      speed *= (this.operator.perk.speed || 1);
      if (this.crouching) speed *= 0.5;
      if (this.ads) speed *= 0.58;
      if (this.sprinting) speed *= 1.72;
      if (this.healing > 0 || this.plating > 0) speed *= 0.55;
      if (this.lean !== 0) speed *= 0.9;

      // 耐力
      if (this.sprinting) {
        this.stamina = Math.max(0, this.stamina - dt * 18);
      } else {
        this.stamina = Math.min(100, this.stamina + dt * 16);
      }

      const forward = _v2.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = _v3.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const wishX = forward.x * -moveInput.z + right.x * moveInput.x;
      const wishZ = forward.z * -moveInput.z + right.z * moveInput.x;
      const accel = this.onGround ? 14 : 5;
      this.vel.x = lerp(this.vel.x, wishX * speed, Math.min(1, accel * dt));
      this.vel.z = lerp(this.vel.z, wishZ * speed, Math.min(1, accel * dt));

      // 跳跃 / 重力
      if (input.jump && this.onGround && this.stamina > 8) {
        this.vel.y = 5.4;
        this.onGround = false;
        this.stamina = Math.max(0, this.stamina - 12);
        g.audio.jump();
        input.jump = false;
      }
      this.vel.y -= 19 * dt;

      this.moveWithCollision(dt);

      this.speed2d = Math.hypot(this.vel.x, this.vel.z);

      // 落地伤害
      if (this.onGround && this.fallVel !== undefined && this.fallVel < -11) {
        const dmg = Math.min(85, (-this.fallVel - 11) * 6.5);
        if (dmg > 3) {
          this.applyRawDamage(dmg, '坠落伤害');
          g.audio.land();
        }
      }
      if (this.onGround) this.fallVel = 0; else this.fallVel = this.vel.y;

      // 窥视
      this.leanTarget = input.lean;
      this.lean = lerp(this.lean, this.leanTarget, Math.min(1, dt * 9));

      // 脚步
      if (this.onGround && this.speed2d > 1.2) {
        this.footTimer -= dt * (this.sprinting ? 1.5 : 1);
        this.bobPhase += dt * this.speed2d * 1.9;
        if (this.footTimer <= 0) {
          this.footTimer = this.crouching ? 0.72 : 0.48;
          g.audio.footstep(this.pos, this.crouching);
          if (!this.crouching) {
            const quiet = (this.operator.perk && this.operator.perk.quiet) || 1;
            g.noiseEvent(this.pos, (this.sprinting ? 24 : 14) * quiet);
          }
        }
      } else {
        this.bobPhase += dt * 0.6;
      }

      /* ---- 武器 ---- */
      this.updateCamera(0);
      this.fireTimer = Math.max(0, this.fireTimer - dt);
      this.boltTimer = Math.max(0, this.boltTimer - dt);
      this.switching = Math.max(0, this.switching - dt);
      this.bloom = Math.max(0, this.bloom - dt * 0.035);
      this.recoilKick = Math.max(0, this.recoilKick - dt * 7.5);
      this.flashTime = Math.max(0, (this.flashTime || 0) - dt);
      if (this.flash) this.flash.visible = this.flashTime > 0;
      if (this.flash2) this.flash2.visible = this.flashTime > 0;

      // 后坐恢复（归还约 62%）
      if (this.recoilAccum > 0) {
        const rr = isFinite(this.weapon.stats.recoilRecover) ? this.weapon.stats.recoilRecover : 7;
        const give = Math.min(this.recoilAccum, rr * DEG * dt);
        this.pitch -= give * 0.62;
        this.recoilAccum -= give;
      }
      this.recoilYaw = lerp(this.recoilYaw, 0, Math.min(1, dt * 9));

      if (this.reloading) {
        this.reloadTimer += dt;
        if (this.reloadTimer >= this.reloadDur) {
          const w = this.weapon;
          const need = w.stats.mag - w.ammo;
          const take = Math.min(need, w.reserve);
          w.ammo += take;
          w.reserve -= take;
          this.reloading = false;
          g.audio.reloadDone();
        }
      }

      // 开火
      const canFire = this.fireTimer <= 0 && this.boltTimer <= 0 && !this.reloading && this.switching <= 0 && this.healing <= 0 && this.plating <= 0 && this.sprinting === false;
      if (input.fire && canFire) {
        if (this.weapon.def.bolt) {
          if (input.firePressed) this.fire();
        } else if (this.weapon.def.auto) {
          this.fire();
        } else if (input.firePressed) {
          this.fire();
        }
      }

      this.updateCamera(dt);
      this.updateView(dt);
    }

    /* ------------------- 跳伞 ------------------- */
    updateDrop(dt, input) {
      const g = this.game;
      const phase = this.drop.phase;
      if (phase === 'free') {
        this.vel.y = lerp(this.vel.y, -46, dt * 1.6);
        const speed = 12;
        this.vel.x = lerp(this.vel.x, input.right * speed, dt * 2);
        this.vel.z = lerp(this.vel.z, -input.forward * speed, dt * 2);
        if (this.pos.y < 72 || input.jump) {
          this.drop.phase = 'chute';
          g.audio.chute();
          g.ui.toast('降落伞已展开', 1400);
        }
      } else {
        this.vel.y = lerp(this.vel.y, -8.5, dt * 2.2);
        const speed = 13;
        this.vel.x = lerp(this.vel.x, input.right * speed, dt * 1.8);
        this.vel.z = lerp(this.vel.z, -input.forward * speed, dt * 1.8);
      }
      this.pos.x = clamp(this.pos.x + this.vel.x * dt, -172, 172);
      this.pos.z = clamp(this.pos.z + this.vel.z * dt, -92, 172);
      this.pos.y += this.vel.y * dt;
      const gy = this.groundY(this.pos.x, this.pos.z, this.pos.y + 1.2);
      if (this.pos.y <= gy) {
        this.pos.y = gy;
        this.drop = null;
        this.vel.set(0, 0, 0);
        this.fallVel = 0;
        g.audio.land();
        this.updateCamera(dt);
        this.updateView(dt);
        return;
      }
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        this.drop = null;
        this.vel.set(0, 0, 0);
        g.audio.land();
      }
      // 高空视野
      this.updateCamera(dt);
      this.updateView(dt);
    }

    /* ------------------- 碰撞移动 ------------------- */
    hitsWall(x, z, feet) {
      const r = 0.34;
      const cols = this.game.world.colliders;
      const top = feet + (this.crouching ? 1.25 : this.height);
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (top <= c.minY + 0.02) continue;
        if (feet >= c.maxY - 0.04) continue;
        if (c.maxY - feet <= 0.56) continue;
        if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
      }
      return false;
    }

    groundY(x, z, feet) {
      const r = 0.3;
      let gy = 0;
      const cols = this.game.world.colliders;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
          if (c.maxY <= feet + 0.58 && c.maxY > gy) gy = c.maxY;
        }
      }
      return gy;
    }

    moveWithCollision(dt) {
      const nx = this.pos.x + this.vel.x * dt;
      if (!this.hitsWall(nx, this.pos.z, this.pos.y)) this.pos.x = nx;
      else this.vel.x *= 0.2;
      const nz = this.pos.z + this.vel.z * dt;
      if (!this.hitsWall(this.pos.x, nz, this.pos.y)) this.pos.z = nz;
      else this.vel.z *= 0.2;

      this.pos.y += this.vel.y * dt;
      const gy = this.groundY(this.pos.x, this.pos.z, Math.max(this.pos.y, 0));
      if (this.pos.y <= gy) {
        if (this.vel.y < -11) this.fallVel = this.vel.y;
        this.pos.y = gy;
        this.vel.y = 0;
        this.onGround = true;
      } else {
        this.onGround = false;
      }
      this.pos.x = clamp(this.pos.x, -97, 97);
      this.pos.z = clamp(this.pos.z, -97, 97);
      if (this.pos.y < 0) this.pos.y = 0;
    }

    /* ------------------- 摄像机 ------------------- */
    updateCamera(dt) {
      const cam = this.game.camera;
      if (!cam) return;
      const bob = this.onGround ? Math.sin(this.bobPhase) * (this.sprinting ? 0.035 : 0.014) : 0;
      const eyeH = (this.crouching ? 1.15 : this.eyeHeight) - Math.abs(Math.sin(this.bobPhase)) * 0.008;
      const rightX = Math.cos(this.yaw), rightZ = -Math.sin(this.yaw);
      const leanOff = this.lean * 0.3;
      cam.position.set(
        this.pos.x + rightX * leanOff,
        this.pos.y + eyeH + bob,
        this.pos.z + rightZ * leanOff
      );
      cam.rotation.order = 'YXZ';
      cam.rotation.y = this.yaw + this.recoilYaw;
      cam.rotation.x = clamp(isFinite(this.pitch) ? this.pitch : 0, -1.5, 1.5);
      cam.rotation.z = -this.lean * 0.13;
      // FOV
      let fov = this.game.baseFov;
      const zoom = this.weapon.stats.zoom;
      if (this.drop) fov = 82;
      else if (this.adsT > 0.01) fov = lerp(fov, fov / (zoom > 0 ? zoom : 1), this.adsT);
      if (this.game.sprintFov && this.sprinting) fov *= 1.04;
      if (!isFinite(fov) || fov < 5) fov = this.game.baseFov;
      if (!isFinite(cam.fov)) cam.fov = this.game.baseFov;
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 12);
      cam.updateProjectionMatrix();
    }

    /* ------------------- 手中武器表现 ------------------- */
    updateView(dt) {
      const g = this.game;
      const vc = g.viewCamera;
      if (vc) {
        if (!isFinite(vc.fov)) vc.fov = g.baseFov;
        vc.fov += (g.camera.fov * (this.drop ? 1.1 : 1) - vc.fov) * Math.min(1, dt * 12);
        vc.updateProjectionMatrix();
      }
      const vg = this.viewGroup;
      if (!vg) return;
      const w = this.weapon;
      const sightH = vg.userData.sightHeight || 0.09;
      let px = 0.17, py = -0.215, pz = -0.50;
      let rx = 0, ry = -0.045, rz = 0.018;

      if (this.sprinting) {
        px = 0.17; py = -0.26; pz = -0.42; rx = -0.22; rz = 0.42; ry = -0.5;
      }
      if (this.reloading) {
        const t = Math.sin(clamp(this.reloadTimer / this.reloadDur, 0, 1) * Math.PI);
        py -= 0.055 * t; rz += 0.5 * t; rx += 0.22 * t; px += 0.02 * t;
      }
      if (this.healing > 0 || this.plating > 0) {
        py -= 0.12; rx += 0.5; rz += 0.25;
      }
      // ADS
      const t = this.adsT;
      px = lerp(px, 0.0, t);
      py = lerp(py, -sightH, t);
      pz = lerp(pz, -0.27, t);
      rx = lerp(rx, 0, t);
      ry = lerp(ry, 0, t);
      rz = lerp(rz, 0, t);

      // 摇摆
      this.swayX = lerp(this.swayX, clamp(-g.mouseDX * 0.00055, -0.03, 0.03), Math.min(1, dt * 8));
      this.swayY = lerp(this.swayY, clamp(g.mouseDY * 0.00045, -0.03, 0.03), Math.min(1, dt * 8));
      const swayScale = (1 - t * 0.82) / ((this.operator.perk && this.operator.perk.breath) || 1);
      px += this.swayX * swayScale;
      py += this.swayY * swayScale;

      // 移动摆动
      const bobAmp = (this.onGround ? 1 : 0.25) * (1 - t * 0.85) * (this.sprinting ? 1.6 : 1);
      px += Math.sin(this.bobPhase) * 0.008 * bobAmp;
      py += Math.abs(Math.cos(this.bobPhase)) * 0.006 * bobAmp;
      rz += Math.sin(this.bobPhase) * 0.02 * bobAmp;

      // 后坐
      const k = this.recoilKick;
      pz += k * 0.032;
      py += k * 0.004;
      rx += k * 0.16;
      px += (Math.random() - 0.5) * k * 0.006;

      // 装弹/换枪
      if (this.switching > 0) py -= this.switching * 0.12;

      vg.position.set(px, py, pz);
      vg.rotation.set(rx, ry, rz);
      // 瞄准镜开镜隐藏模型
      const hide = w.stats.scopeView && this.adsT > 0.9;
      vg.visible = !hide && !this.drop;
      // 红点亮度
      if (this.reticleDot) this.reticleDot.visible = true;
    }

    /* ------------------- 射击 ------------------- */
    getSpread() {
      const st = this.weapon.stats;
      let s = lerp(st.spreadHip, st.spreadADS, this.adsT);
      const speedFactor = 1 + Math.min(1.6, this.speed2d / 4.5) * 0.9;
      s *= speedFactor;
      if (this.crouching) s *= 0.72;
      if (!this.onGround) s *= 2.2;
      s += this.bloom * (1 - this.adsT * 0.55);
      return s;
    }

    fire() {
      const g = this.game;
      const w = this.weapon;
      const st = w.stats;
      if (w.ammo <= 0) {
        g.audio.dryFire();
        this.fireTimer = 0.3;
        this.reload();
        return;
      }
      w.ammo--;
      this.stats.shots++;
      this.fireTimer = 60 / st.rpm;
      if (w.def.bolt) this.boltTimer = 0.85;
      this.flashTime = 0.045;

      // 枪口焰
      if (this.flash) {
        this.flash.visible = true;
        this.flash.rotation.z = Math.random() * 6.28;
        const s = 0.7 + Math.random() * 0.7;
        this.flash.scale.set(s, s, s);
      }
      if (this.flash2) {
        this.flash2.visible = true;
        this.flash2.scale.set(0.7 + Math.random() * 0.5, 0.8 + Math.random() * 0.4, 1);
      }

      // 弹道方向
      const cam = g.camera;
      const spread = this.getSpread();
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      const rightV = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
      const upV = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * spread;
      dir.addScaledVector(rightV, Math.cos(ang) * rad).addScaledVector(upV, Math.sin(ang) * rad).normalize();

      const origin = cam.position.clone();
      const hit = g.hitscan(origin, dir, 320);

      // 枪口世界坐标
      let muzzleWorld = null;
      if (this.viewGroup && this.viewGroup.userData.muzzle) {
        this.viewGroup.updateMatrixWorld(true);
        const local = new THREE.Vector3();
        this.viewGroup.userData.muzzle.getWorldPosition(local);
        muzzleWorld = local.applyMatrix4(cam.matrixWorld);
      }
      if (!muzzleWorld) {
        muzzleWorld = origin.clone().addScaledVector(dir, 0.7);
        muzzleWorld.y -= 0.12;
      }

      const endPoint = hit ? hit.point.clone() : origin.clone().addScaledVector(dir, 300);
      g.effects.tracer(muzzleWorld, endPoint, st.silenced ? 0xffcf8a : 0xffe6b0, 0.05);
      g.effects.muzzleLight(muzzleWorld);
      // 抛壳
      if (this.viewGroup && this.viewGroup.userData.eject) {
        const ejLocal = new THREE.Vector3();
        this.viewGroup.userData.eject.getWorldPosition(ejLocal);
        const ejWorld = ejLocal.applyMatrix4(cam.matrixWorld);
        g.effects.shell(ejWorld, rightV, upV);
      }

      // 后坐
      const recMul = (this.adsT > 0.5 ? 0.78 : 1) * (this.operator.perk.recoil || 1) * (this.crouching ? 0.85 : 1);
      const vKick = st.recoilV * recMul * (0.85 + Math.random() * 0.3);
      this.pitch += vKick * DEG;
      this.yaw += (Math.random() - 0.5) * st.recoilH * recMul * DEG * 1.1;
      this.recoilAccum += vKick * DEG;
      this.recoilYaw += (Math.random() - 0.5) * st.recoilH * DEG * 0.5;
      this.recoilKick = Math.min(1.5, this.recoilKick + 0.55);
      this.bloom = Math.min(0.055, this.bloom + 0.0055);
      g.shake(0.12 + st.recoilV * 0.03);

      g.audio.shot(st, w.def);
      // 声音暴露
      g.noiseEvent(this.pos, st.silenced ? 12 : 55);

      if (hit && hit.type === 'bot') {
        const dist = hit.distance;
        const falloff = 1 - clamp((dist - st.rangeMin) / Math.max(1, st.rangeMax - st.rangeMin), 0, 1) * 0.42;
        const tier = DF.AMMO_TIERS[this.ammoTier - 1];
        let dmg = st.dmg * falloff * tier.dmgMul;
        if (hit.zone === 'head') dmg *= 1.0;
        const applied = hit.bot.takeDamage(dmg, {
          zone: hit.zone, pen: tier.pen, from: this.pos.clone(), by: '你', weapon: w.def.name,
          playerShot: true
        });
        this.stats.hits++;
        this.stats.damage += applied;
        if (hit.zone === 'head') this.stats.headshots++;
        g.effects.impact(hit.point, 'blood');
        g.ui.hitmarker(hit.zone === 'head', !hit.bot.alive);
        g.ui.damageNumber(hit.point, applied, hit.zone === 'head');
        if (hit.bot.alive) g.ui.markEnemy(hit.bot);
      } else if (hit) {
        g.effects.impact(hit.point, hit.surface || 'concrete');
      }
      if (w.ammo <= 0) {
        setTimeout(() => { if (this.alive) this.reload(); }, 220);
      }
    }

    reload() {
      const w = this.weapon;
      if (this.reloading || w.ammo >= w.stats.mag || w.reserve <= 0) return;
      this.reloading = true;
      this.reloadTimer = 0;
      this.reloadDur = Math.max(0.7, w.stats.reload * (this.operator.perk.reload || 1));
      this.game.audio.reload();
    }

    switchWeapon(i) {
      if (i === this.cur || i < 0 || i >= this.slots.length || this.switching > 0) return;
      this.cur = i;
      this.reloading = false;
      this.switching = 0.45;
      this.ads = false;
      this.adsT = 0;
      this.rebuildView();
      this.game.audio.switchWeapon();
    }

    useMed() {
      if (this.meds <= 0 || this.healing > 0 || this.health >= this.maxHealth) return;
      this.meds--;
      this.healDur = 2.4 / (this.operator.perk.heal || 1);
      if (this.game.consumeBagItem) this.game.consumeBagItem('med');
      this.healingTotal = this.healDur;
      this.healing = this.healDur;
      this.bleed = 0;
      this.game.audio.medUse();
      this.game.ui.toast('使用急救包 · 恢复中', 1200);
    }

    usePlate() {
      if (this.plates <= 0 || this.plating > 0 || this.armor.dur >= this.armor.max) return;
      this.plates--;
      this.plateDur = 2.0;
      this.plating = this.plateDur;
      if (this.game.consumeBagItem) this.game.consumeBagItem('plate');
      this.game.audio.medUse();
      this.game.ui.toast('更换护甲片 · 修复中', 1200);
    }

    throwGrenade() {
      if (this.grenades <= 0 || this.grenadeCd > 0) return;
      this.grenades--;
      this.grenadeCd = 1.0;
      if (this.game.consumeBagItem) this.game.consumeBagItem('nade');
      const cam = this.game.camera;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      const p = cam.position.clone().addScaledVector(dir, 0.6);
      this.game.spawnGrenade(p, dir.clone().multiplyScalar(18).add(new THREE.Vector3(0, 3.5, 0)));
      this.game.audio.throwGrenade();
    }

    /* ------------------- 受伤 / 死亡 ------------------- */
    takeDamage(dmg, pen, zone, fromName, fromPos, weaponName) {
      if (!this.alive) return;
      let hp = dmg;
      if (zone === 'head') {
        if (this.helmet.dur > 0) {
          const diff = pen - this.helmet.level;
          hp *= diff >= 0 ? 1.6 : Math.max(0.3, 1.1 + diff * 0.24);
          this.helmet.dur = Math.max(0, this.helmet.dur - dmg * 0.8);
        } else {
          hp *= 2.1;
        }
      } else if (zone === 'limb') {
        hp *= 0.82;
      }
      if (zone !== 'head' && this.armor.dur > 0) {
        const diff = pen - this.armor.level;
        if (diff >= 0) {
          hp *= 0.8;
          this.armor.dur = Math.max(0, this.armor.dur - dmg * 0.4);
        } else {
          hp *= Math.max(0.18, 0.6 + diff * 0.12);
          this.armor.dur = Math.max(0, this.armor.dur - dmg * 0.9);
        }
      }
      if (this.operator.perk && this.operator.perk.dmgReduce) hp *= this.operator.perk.dmgReduce;
      hp = Math.max(1, hp);
      this.health -= hp;
      this.damagePulse = 1;
      this.lastDamageTime = this.game.time;
      if (hp > 18 && Math.random() < 0.35) this.bleed = 1.4;
      this.game.ui.hitDirection(fromPos, hp);
      this.game.audio.hurt();
      this.game.shake(0.42);
      if (this.health <= 0) {
        this.health = 0;
        this.die(fromName, weaponName);
      }
    }

    applyRawDamage(dmg, reason) {
      if (!this.alive) return;
      this.health -= dmg;
      this.damagePulse = 1;
      this.game.audio.hurt();
      if (this.health <= 0) {
        this.health = 0;
        this.die(reason, '');
      }
    }

    die(killer, weaponName) {
      if (!this.alive) return;
      this.alive = false;
      this.deathTime = 0;
      this.adsT = 0;
      this.reloading = false;
      this.game.onPlayerDeath(killer, weaponName);
    }
  }

  return Player;
})();
