// Everyone on the field, player and bots alike, uses this class: same movement, same guns, same rules.
(() => {
  const R = SD.RULES, M = SD.map, W = SD.WEAPONS, RAD = .34, STEP = .42, DEG = Math.PI / 180;
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  class Actor {
    constructor(game, name, team, agent, isPlayer) {
      // isPlayer: the person at this computer. human: any person, local or remote. Everyone else has a brain.
      Object.assign(this, { game, name, team, agent, isPlayer, human: isPlayer, q: [], credits: R.startCredits, kills: 0, deaths: 0, assists: 0, ult: 0 });
      this.pos = v3(); this.vel = v3(); this.yaw = 0; this.pitch = 0;
      this.charges = { C: 0, Q: 0, E: 0 };
      this.model = SD.fx.operator(agent, team === 1); game.scene.add(this.model.root);
      this.gear = null; this.alive = false; this.resetGear();
    }
    get weapon() { return W[this.current]; }
    get height() { return this.crouch > .5 ? 1.3 : 1.78; }
    get enemyTeam() { return this.game.actors.filter((a) => a.team !== this.team); }
    eye(out = v3()) { return out.set(this.pos.x, this.pos.y + 1.62 - this.crouch * .47, this.pos.z); }
    aim(out = v3()) { const c = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
    resetGear() { this.primary = null; this.secondary = 'stub'; this.shield = 0; this.ammo = {}; this.fill('stub'); this.current = 'stub'; this.charges = { C: 0, Q: 0, E: 0 }; }
    setAgent(agent) { this.game.scene.remove(this.model.root); this.agent = agent; this.model = SD.fx.operator(agent, this.team === 1); this.game.scene.add(this.model.root); this.gear = null; this.resetGear(); }
    fill(id) { if (W[id].res !== undefined) this.ammo[id] = { mag: W[id].mag, res: W[id].res }; }
    give(id) { this[W[id].slot] = id; this.fill(id); this.current = null; this.equip(id, true); }

    spawn(x, z, yaw) {
      if (!this.alive) this.resetGear();
      this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.alive = true; this.hp = 100;
      Object.assign(this, { crouch: 0, grounded: true, onStep: 0, nextShot: 0, spray: 0, lastShot: -9, kickP: 0, kickY: 0, reloadEnd: 0, equipEnd: 0, zoomed: false, blindUntil: 0, blindFrom: 0, slowUntil: 0, revealedUntil: 0, overUntil: 0, dashUntil: 0, healLeft: 0, stride: 0, work: 0, hitBy: {}, fallen: 0 });
      this.charges.E = SD.AGENTS[this.agent].abilities.E.max;
      for (const id of [this.primary, this.secondary]) if (id) this.fill(id);
      this.current = null; this.equip(this.primary || this.secondary, true);
      this.model.root.visible = true; this.model.root.rotation.set(0, yaw, 0); this.model.root.position.copy(this.pos);
    }
    equip(id, silent) {
      if (!id || id === this.current) return;
      this.current = id; this.reloadEnd = 0; this.zoomed = false; this.spray = 0; this.equipEnd = this.game.now + (id === 'blade' ? .3 : W[id].cls === 'sniper' ? 1 : .6);
      if (this.gear) this.model.hand.remove(this.gear);
      this.gear = SD.fx.gun(id); this.model.hand.add(this.gear);
      if (!silent && this.isPlayer) SD.audio.play('equip');
      if (this.isPlayer) this.game.onEquip?.(id);
    }

    /* ---------- movement ---------- */
    move(dt, wx, wz, walk, crouch, jump) {
      const g = this.game, now = g.now, len = Math.hypot(wx, wz); if (len > 1) { wx /= len; wz /= len; }
      const lowered = SD.clamp(this.crouch + (crouch ? dt : -dt) * 8, 0, 1);
      if (lowered >= this.crouch || !M.hitBox(this.pos.x, this.pos.y + .1, this.pos.z, RAD, 1.68)) this.crouch = lowered;
      let speed = R.runSpeed * (this.weapon.speed || 1) * (crouch ? R.crouchMul : walk ? R.walkMul : 1) * (this.zoomed ? .72 : 1);
      if (now < this.slowUntil) speed *= .5; if (now < this.overUntil) speed *= 1.15;
      if (now < this.dashUntil) { this.vel.x = this.dashX * 17; this.vel.z = this.dashZ * 17; }
      else {
        const against = this.vel.x * wx + this.vel.z * wz < 0;
        const k = 1 - Math.exp(-(this.grounded ? (against ? 20 : len ? 12 : 13) : 1.8) * dt);
        this.vel.x += (wx * speed - this.vel.x) * k; this.vel.z += (wz * speed - this.vel.z) * k;
      }
      if (jump && this.grounded && now >= this.slowUntil) { this.vel.y = R.jumpVel; this.grounded = false; }
      this.slide('x', this.vel.x * dt); this.slide('z', this.vel.z * dt);
      const y0 = this.pos.y, floor = M.ground(this.pos.x, this.pos.z, RAD - .02, y0 + .05);
      if (this.grounded && floor > y0 - STEP) { this.onStep += y0 - floor; this.pos.y = floor; this.vel.y = 0; }
      else {
        this.grounded = false; this.vel.y -= R.gravity * dt; let y = y0 + this.vel.y * dt;
        if (this.vel.y > 0 && M.hitBox(this.pos.x, y, this.pos.z, RAD - .02, this.height)) { this.vel.y = 0; y = y0; }
        if (y <= floor) { if (this.vel.y < -5) this.footstep(); y = floor; this.vel.y = 0; this.grounded = true; }
        this.pos.y = y;
      }
      this.onStep *= Math.exp(-14 * dt);
      const v = this.speed = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded && v > 3.7 && now > this.dashUntil) { this.stride += v * dt; if (this.stride > 2.3) { this.stride = 0; this.footstep(); } }
    }
    slide(ax, d) {
      if (!d) return; const old = this.pos[ax]; this.pos[ax] += d;
      const b = M.hitBox(this.pos.x, this.pos.y, this.pos.z, RAD, this.height); if (!b) return;
      const up = b.max[1] - this.pos.y;
      if (this.grounded && up <= STEP && !M.hitBox(this.pos.x, b.max[1], this.pos.z, RAD, this.height)) { this.onStep -= up; this.pos.y = b.max[1]; return; }
      this.pos[ax] = old; this.vel[ax] = 0;
    }
    footstep() { SD.audio.step(this.pos, this === this.game.viewed); this.game.noise(this, 20); }

    /* ---------- weapons ---------- */
    reload() {
      const a = this.ammo[this.current], w = this.weapon; if (!a || this.reloadEnd || a.mag >= w.mag || a.res <= 0) return;
      this.reloadEnd = this.game.now + w.reload; this.zoomed = false; if (this === this.game.viewed) SD.audio.play('reload'); else SD.audio.play('reload', this.pos);
    }
    spread() {
      const w = this.weapon, f = SD.clamp((this.speed || 0) / R.runSpeed - .12, 0, 1); if (w.cls === 'melee') return 0;
      let s = w.spread * (this.zoomed ? (w.scope ? .01 : .55) : 1) * (1 - this.crouch * .25);
      s += Math.min(this.spray, 10) * .07 * (w.pellets ? 0 : 1);
      s += w.move * f * (this.game.now < this.overUntil ? .35 : 1); if (!this.grounded) s += 5;
      return s;
    }
    canAct() { return this.alive && this.game.now >= this.equipEnd && this.game.phase !== 'over'; }
    // `fresh` is true on the first tick the trigger is held.
    trigger(fresh) {
      const g = this.game, w = this.weapon, now = g.now;
      if (!this.canAct() || g.phase === 'buy' || now < this.nextShot || now < this.dashUntil || this.work || (!w.auto && !fresh)) return false;
      if (w.cls === 'melee') return this.stab();
      const a = this.ammo[this.current];
      if (this.reloadEnd) { if (w.pellets && a.mag) this.reloadEnd = 0; else return false; }
      if (a.mag <= 0) { if (fresh && this.isPlayer) SD.audio.play('empty'); this.reload(); return false; }
      a.mag--; this.nextShot = now + 1 / (w.rate * (now < this.overUntil ? 1.25 : 1)); 
      const spread = this.spread() * DEG, eye = this.eye(), mult = this.human ? 1 : .35;
      // The view is kicked by recoil, and bullets always go where the kicked view points.
      const py = this.pitch + this.kickP * mult, yy = this.yaw + this.kickY * mult;
      const muzzle = this.muzzle(); this.ends = [];
      for (let i = 0; i < (w.pellets || 1); i++) {
        const r = Math.sqrt(Math.random()) * spread, t = Math.random() * 7, p = py + Math.sin(t) * r, y = yy + Math.cos(t) * r, c = Math.cos(p);
        this.bullet(eye.clone(), v3(-Math.sin(y) * c, Math.sin(p), -Math.cos(y) * c), w, muzzle);
      }
      this.spray++; this.lastShot = now; const n = this.spray, climb = n < 8 ? 1 : .25, sway = n < 6 ? .15 : Math.sin(n * .55) * .85;
      this.kickP = Math.min(this.kickP + w.kick * DEG * climb * SD.rand(.9, 1.1), 9 * DEG); this.kickY += w.kick * DEG * (sway + SD.rand(-.2, .2));
      SD.audio.shot(w, this === g.viewed ? null : this.pos); SD.fx.flash(muzzle); g.noise(this, w.quiet ? 22 : 60); g.onShot?.(this);
      if (w.scope) this.zoomed = false;
      if (!a.mag) this.reload();
      return true;
    }
    muzzle() {
      const d = this.aim(), e = this.eye(), r = v3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), own = this === this.game.viewed;
      return e.addScaledVector(d, own ? .9 : .7).addScaledVector(r, .14).add(v3(0, own ? -.13 : -.2, 0));
    }
    bullet(o, d, w, muzzle) {
      let power = 1, start = o, left = 160, pierced = false; const seen = new Set([this]);
      for (let n = 0; n < 4; n++) {
        const wall = M.ray(start, d, left); let best = null, dist = wall ? wall.t : left;
        for (const a of this.game.actors) { if (!a.alive || seen.has(a) || a.team === this.team) continue; const h = a.hitTest(start, d, dist); if (h) { best = { a, ...h }; dist = h.t; } }
        const p = start.clone().addScaledVector(d, dist);
        if (n === 0) { SD.fx.tracer(muzzle, p, this.team === 1); this.ends.push(p); }
        if (best) {
          const far = p.distanceTo(o) > w.fall[0] ? w.fall[1] : 1;
          SD.fx.sparks(p, best.zone === 0 ? 0xfff0b0 : 0xff7a50, best.zone === 0 ? 12 : 5);
          this.strike(best.a, w.dmg[best.zone] * far * power, best.zone === 0, pierced); return;
        }
        if (!wall) return;
        SD.fx.impact(p, wall.normal);
        if (wall.box.hp) { if (this.game.client) SD.net.send({ t: 'wall', c: wall.box.id, n: w.dmg[1] * power }); else this.game.hurtWall(wall.box, w.dmg[1] * power); return; }
        if (!wall.box.pen || !w.pen || wall.exit - wall.t > 2.2 || pierced) return;
        pierced = true; power = .55; left -= wall.exit + .02; start = start.clone().addScaledVector(d, wall.exit + .02);
      }
    }
    // zone 0 head, 1 body, 2 legs
    hitTest(o, d, max) {
      const top = this.pos.y + this.height, px = this.pos.x, pz = this.pos.z, hy = top - .15, r = .175;
      const ox = o.x - px, oy = o.y - hy, oz = o.z - pz, b = ox * d.x + oy * d.y + oz * d.z, q = b * b - (ox * ox + oy * oy + oz * oz - r * r);
      if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < max) return { t, zone: 0 }; }
      const mid = this.pos.y + this.height * .46, box = (lo, hi, s) => M.slab({ min: [px - s, lo, pz - s], max: [px + s, hi, pz + s] }, o, d, max);
      const body = box(mid, top - .3, .27), legs = box(this.pos.y, mid, .22);
      if (body && (!legs || body.t <= legs.t)) return { t: body.t, zone: 1 };
      return legs ? { t: legs.t, zone: 2 } : null;
    }
    // Direct weapon hits. A joined player judges their own shots and reports them to the host.
    strike(a, n, head, wall) {
      const g = this.game; if (!g.client) { a.damage(n, this, this.current, head, wall); return; }
      if (this !== g.player || g.phase === 'buy' || g.phase === 'over') return;
      g.ui.hit(head, false); SD.net.send({ t: 'hit', a: a.id, n: Math.round(n), w: this.current, hd: !!head, wl: !!wall });
    }
    stab() {
      this.ends = []; this.nextShot = this.game.now + .62; SD.audio.shot(this.weapon, this === this.game.viewed ? null : this.pos); this.game.onShot?.(this);
      const e = this.eye(), d = this.aim();
      for (const a of this.enemyTeam) if (a.alive) { const h = a.hitTest(e, d, 2.1); if (h && !M.ray(e, d, h.t)) { const back = -Math.sin(a.yaw) * d.x - Math.cos(a.yaw) * d.z > .5; this.strike(a, back ? 150 : 50, false, false); break; } }
      return true;
    }
    damage(n, by, how, head, wall) {
      const g = this.game; if (g.client || !this.alive || g.phase === 'buy' || g.phase === 'over') return;
      n = Math.round(n); const soak = Math.min(this.shield, Math.ceil(n * .66)); this.shield -= soak; this.hp -= n - soak; this.healLeft = 0;
      if (by) this.hitBy[by.id] = (this.hitBy[by.id] || 0) + n;
      this.brain?.hurt(by); g.onDamage?.(this, by, n, head);
      if (this.hp <= 0) this.die(by, how, head, wall);
    }
    die(by, how, head, wall) {
      const g = this.game; this.alive = false; this.hp = 0; this.deaths++; this.ult++; this.work = 0; this.zoomed = false; this.fallen = .001; this.model.ghost.visible = false;
      if (by && by !== this && by.team !== this.team) {
        by.kills++; by.ult++; by.credits = Math.min(R.maxCredits, by.credits + R.killCredits);
        if (g.now < by.overUntil && by.ammo[by.current]) { by.ammo[by.current].mag = by.weapon.mag; by.reloadEnd = 0; }
      }
      for (const a of g.actors) if (a !== by && a.team !== this.team && this.hitBy[a.id] >= 30) a.assists++;
      const best = this.primary || (this.secondary !== 'stub' && this.secondary); if (best) g.dropWeapon(best, this.pos, this.ammo[best]);
      g.onKill(this, by, how, head, wall);
    }

    /* ---------- per-tick upkeep ---------- */
    tick(dt) {
      const now = this.game.now;
      if (this.reloadEnd && now >= this.reloadEnd) { const a = this.ammo[this.current], n = Math.min(this.weapon.mag - a.mag, a.res); a.mag += n; a.res -= n; this.reloadEnd = 0; }
      if (now - this.lastShot > .13) { const k = Math.exp(-9 * dt); this.kickP *= k; this.kickY *= k; this.spray = Math.max(0, this.spray - dt * 22); }
      if (this.healLeft > 0 && !this.game.client) { const n = Math.min(this.healLeft, 20 * dt, 100 - this.hp); this.hp += n; this.healLeft = this.hp >= 100 ? 0 : this.healLeft - n; }
      this.ult = Math.min(this.ult, SD.AGENTS[this.agent].abilities.X.points);
    }
    pose(dt) {
      const m = this.model, r = m.root; r.position.copy(this.pos);
      if (!this.alive) { if (this.fallen) { this.fallen = Math.min(1, this.fallen + dt * 3); r.rotation.x = -this.fallen * Math.PI / 2; r.position.y += this.fallen * .18; } return; }
      r.position.y += this.onStep || 0; r.rotation.set(0, this.yaw, 0);
      this.gait = (this.gait || 0) + this.speed * dt * 2.3; const s = Math.sin(this.gait) * Math.min(1, this.speed / 4) * .75, c = this.crouch;
      m.legs[0].rotation.x = s + c * .9; m.legs[1].rotation.x = -s - c * .4; m.legs[0].scale.y = m.legs[1].scale.y = 1 - c * .38; for (const l of m.legs) l.position.y = .92 - c * .36;
      m.torso.position.y = .92 - c * .47; m.torso.rotation.x = -c * .1; m.arms.rotation.x = this.pitch * .85; m.head.rotation.x = this.pitch * .6;
      m.hand.position.z = -.34 + Math.max(0, .06 - (this.game.now - this.lastShot)); if (this.work) m.arms.rotation.x = -.8;
      m.ghost.visible = this.game.now < this.revealedUntil && this.team === 1;
    }
  }
  SD.Actor = Actor;
})();
