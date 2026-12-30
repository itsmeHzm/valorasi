// Bot AI: squad plan per round, plus perception, aim and navigation per bot.
(() => {
  const M = SD.map, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  class Brain {
    constructor(a) { this.a = a; a.brain = this; this.reset(); }
    get skill() { return SD.DIFFICULTY[this.a.team === 0 && !this.a.game.actors.some((o) => o.human && o.team === 1) ? SD.ALLY_SKILL : this.a.game.options.difficulty]; }
    reset() { Object.assign(this, { path: [], goal: null, target: null, seen: null, heard: null, nextLook: Math.random() * .15, err: v3(), burst: 0, pause: 0, strafe: 0, strafeEnd: 0, stuck: 0, last: v3(), utilAt: 0, arrive: 0, goLow: false, hold: null, role: null }); }

    look(now) {
      const a = this.a, eye = a.eye(), dir = a.aim(); let best = null, bd = 1e9;
      if (now < a.blindUntil) { this.target = null; return; }
      for (const e of a.enemyTeam) {
        if (!e.alive) continue; const to = e.eye().sub(eye), d = to.length(); if (d > 75) continue;
        const known = e === this.target; if (!known && to.divideScalar(d).dot(dir) < (d < 4 ? -.2 : .35)) continue;
        const head = e.eye(), chest = v3(e.pos.x, e.pos.y + e.height * .6, e.pos.z);
        const c = M.sees(eye, chest), h = c || M.sees(eye, head); if (!h) continue;
        if (d - (known ? 6 : 0) < bd) { bd = d - (known ? 6 : 0); best = e; this.chestOpen = c; }
      }
      if (best && best !== this.target) {
        const s = this.skill, set = (a.speed || 0) < 1 ? SD.HOLD_EDGE : 1; // standing still on an angle beats walking into it
        this.fireAt = now + s.react * set * SD.rand(.75, 1.3) + bd * .004; const e = s.err * set * Math.PI / 180;
        this.err.set(SD.rand(-e, e) * 1.6, SD.rand(-e, e) * .8, 0); this.headshot = Math.random() < s.head; this.burst = 0;
      }
      if (best) { this.seen = { pos: best.pos.clone(), t: now }; a.game.spot(a.team, best); }
      this.target = best;
    }
    hear(p) { if (!this.target) this.heard = { pos: p.clone().add(v3(SD.rand(-1.5, 1.5), 0, SD.rand(-1.5, 1.5))), t: this.a.game.now }; }
    hurt(by) { if (by && !this.target) { this.heard = { pos: by.pos.clone(), t: this.a.game.now }; this.nextLook = 0; } }
    blinded() { this.target = null; this.nextLook = 0; }

    go(p, near = .9) {
      if (!this.goal || Math.hypot(this.goal.x - p.x, this.goal.z - p.z) > 1) { this.goal = { x: p.x, z: p.z }; this.path = M.path(this.a.pos, p); }
      return Math.hypot(this.a.pos.x - p.x, this.a.pos.z - p.z) < near;
    }

    // Decide where to be. Returns a look point when standing still.
    decide(now) {
      const a = this.a, g = a.game, plan = g.plans[a.team], attack = g.attack === a.team, relay = g.relay;
      if (g.phase === 'buy') { if (attack) return null; return this.holdSpot(plan); }
      if (relay.state === 'planted') {
        const at = relay.pos;
        if (!attack) {
          const cutter = g.actors.filter((o) => o.alive && o.team === a.team && !o.human).sort((x, y) => x.pos.distanceTo(at) - y.pos.distanceTo(at))[0];
          const player = g.actors.some((o) => o.human && o.alive && o.team === a.team && o.work);
          if (cutter === a && !player) { if (this.go(at, 1.1)) { this.wantWork = !this.target; return at; } return null; }
          const n = g.actors.filter((o) => o.team === a.team).indexOf(a), ang = n * 1.9; const p = { x: at.x + Math.cos(ang) * 4, z: at.z + Math.sin(ang) * 4 };
          if (!M.walkable(p.x, p.z)) { p.x = at.x; p.z = at.z; } this.go(p, 1.2); return this.facing(at, n);
        }
        if (relay.worker) { this.go(at, 2.5); return at; }
        if (!this.post) { const s = M.sites[relay.site], h = s.holds[(g.actors.indexOf(a) + g.round) % s.holds.length]; this.post = { x: h[0], z: h[1] }; if (Math.random() < .4) this.post = { x: at.x + SD.rand(-6, 6), z: at.z + SD.rand(-6, 6) }; }
        this.go(this.post, 1.3); return at;
      }
      if (attack) {
        const s = M.sites[plan.site], i = g.actors.filter((o) => o.team === a.team).indexOf(a);
        if (relay.state === 'dropped' && !g.actors.some((o) => o.human && o.alive && o.team === a.team && o.pos.distanceTo(relay.pos) < 6)) {
          const near = g.actors.filter((o) => o.alive && o.team === a.team && !o.human).sort((x, y) => x.pos.distanceTo(relay.pos) - y.pos.distanceTo(relay.pos))[0];
          if (near === a) { this.go(relay.pos, .6); return null; }
        }
        if (!plan.execute) { // gather outside the site first
          const st = s.stage[i % s.stage.length], ready = this.go({ x: st[0], z: st[1] }, 1.8); this.arrive = ready;
          return { x: s.center[0], z: s.center[1] };
        }
        if (relay.carrier === a) {
          const p = s.plants[plan.plant]; if (this.go({ x: p[0], z: p[1] }, .9) && M.inZone(s, a.pos)) this.wantWork = !this.target; return { x: s.center[0], z: -24 };
        }
        const h = s.holds[(i + g.round) % s.holds.length]; this.go({ x: h[0], z: h[1] }, 1.4); return { x: s.center[0], z: -26 };
      }
      return this.holdSpot(plan);
    }
    holdSpot(plan) {
      const a = this.a, g = a.game, now = g.now;
      const alert = plan.alert && now - plan.alert.t < 12 && plan.alert.n >= 2 ? plan.alert.site : null;
      if (alert && this.role !== alert && this.hold) { this.hold = null; this.role = alert; }
      if (!this.hold) {
        const list = this.role === 'mid' ? M.midHolds : M.sites[this.role].holds, taken = g.actors.filter((o) => o.team === a.team && o !== a && o.brain?.hold).map((o) => o.brain.hold);
        const free = list.filter((h) => !taken.includes(h)); this.hold = SD.pick(free.length ? free : list);
      }
      this.crouchHold = this.go({ x: this.hold[0], z: this.hold[1] }, 1); return { x: this.hold[2], z: this.hold[3] };
    }
    facing(at, n) { return { x: at.x + Math.cos(n * 1.9) * 14, z: at.z + Math.sin(n * 1.9) * 14 }; }

    utility(now) {
      const a = this.a, g = a.game, kit = SD.AGENTS[a.agent].abilities; if (now < this.utilAt || g.phase === 'buy') return; this.utilAt = now + SD.rand(.8, 1.8);
      const has = (type) => Object.keys(kit).find((k) => kit[k].type === type && (k === 'X' ? a.ult >= kit[k].points : a.charges[k] > 0));
      const use = (type, at) => { const k = has(type); if (!k) return false; if (at) { const to = v3(at.x, at.y ?? 1, at.z).sub(a.eye()); a.yaw = Math.atan2(-to.x, -to.z); a.pitch = SD.clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)) + to.length() * .012, -.6, .5); } return SD.abilities.use(a, k); };
      const attack = g.attack === a.team, plan = g.plans[a.team], fresh = this.seen && now - this.seen.t < 2.5;
      if (a.hp < 65 && !this.target && use('heal')) return;
      if (this.target) {
        if (has('overclock') && use('overclock')) return;
        if (a.pos.distanceTo(this.target.pos) < 26 && Math.random() < .5 && use('gridfall')) return;
        return;
      }
      if (g.actors.some((o) => o.alive && o.team === a.team && o.hp < 45) && use('bulwark')) return;
      if (fresh && a.pos.distanceTo(this.seen.pos) < 20) { const p = this.seen.pos; const k = SD.pick(['flash', 'frag', 'fire', 'recon', 'slow']); if (use(k, p)) return; }
      if (attack && plan.execute && g.relay.state !== 'planted') {
        const s = M.sites[plan.site], d = Math.hypot(a.pos.x - s.center[0], a.pos.z - s.center[1]);
        if (d < 34 && use('survey')) return;
        if (d < 30) { const sm = SD.pick(s.smokes); const k = has('smokePlace'); if (k) { a.charges[k]--; SD.abilities.addSmoke(v3(sm[0], .2, sm[1]), 4, 14, 0x8c82c9); SD.net.all({ t: 'smoke', x: sm[0], z: sm[1] }); return; } }
        if (d < 20) { const c = { x: s.center[0], y: 2, z: s.center[1] }; if (Math.random() < .6 && use(SD.pick(['flash', 'recon', 'smokeThrow']), c)) return; }
      }
      if (!attack && this.crouchHold && has('trap')) { a.pitch = -.7; use('trap'); }
      if (!attack && g.relay.state === 'planted') use('survey');
      if (attack && g.relay.worker) use('fire', g.relay.pos) || use('frag', g.relay.pos);
    }

    update(dt) {
      const a = this.a, g = a.game, now = g.now, s = this.skill; if (!a.alive) return;
      if (now >= this.nextLook) { this.look(now); this.nextLook = now + .09 + Math.random() * .04; }
      if (this.target && !this.target.alive) this.target = null;
      this.wantWork = false; this.crouchHold = false;
      const lookAt = this.decide(now); this.utility(now);
      let mx = 0, mz = 0, crouch = false, walk = false, aimYaw = a.yaw, aimPitch = 0, rate = s.turn * .55;

      while (this.path.length && Math.hypot(this.path[0].x - a.pos.x, this.path[0].z - a.pos.z) < .45) this.path.shift();
      const next = this.path[0];
      if (next) { const dx = next.x - a.pos.x, dz = next.z - a.pos.z, l = Math.hypot(dx, dz) || 1; mx = dx / l; mz = dz / l; }

      if (this.target) {
        const t = this.target, d = a.pos.distanceTo(t.pos), low = this.headshot || !this.chestOpen ? t.height - .16 : t.height * .66;
        const k = Math.exp(-s.settle * dt); this.err.multiplyScalar(k);
        const e = a.eye(), dx = t.pos.x - e.x, dy = t.pos.y + low - e.y, dz = t.pos.z - e.z, drift = s.err * .006;
        aimYaw = Math.atan2(-dx, -dz) + this.err.x + Math.sin(now * 2.7 + a.id) * drift; aimPitch = Math.atan2(dy, Math.hypot(dx, dz)) + this.err.y + Math.cos(now * 3.1 + a.id) * drift * .6; rate = s.turn * 1.5;
        const w = a.weapon, melee = w.cls === 'melee', close = w.cls === 'shotgun' || melee ? 8 : 0;
        // Alternate short strafes with standing bursts.
        if (now > this.strafeEnd) { this.strafe = this.strafe ? 0 : SD.pick([-1, 1]); this.strafeEnd = now + (this.strafe ? SD.rand(.18, .4) : SD.rand(.5, 1.1)); if (!this.strafe) this.goLow = Math.random() < .25; }
        mx = Math.cos(a.yaw) * this.strafe; mz = -Math.sin(a.yaw) * this.strafe; crouch = !this.strafe && this.goLow;
        if (d > close && close) { mx = dx / d; mz = dz / d; }
        const off = Math.abs(SD.angleDiff(aimYaw, a.yaw)) + Math.abs(aimPitch - a.pitch), tol = Math.max(.03, .5 / Math.max(d, 1));
        a.zoomed = !!w.scope && d > 10 && off < .3;
        if (now > this.fireAt && now > this.pause && off < tol && ((a.speed || 0) < 2.2 || close || d < 6)) {
          const auto = w.auto; if (a.trigger(auto ? this.burst === 0 : true)) { this.burst++; const max = d < 9 ? 12 : d < 20 ? 6 : 3; if (this.burst >= (auto ? max : 2)) { this.burst = 0; this.pause = now + SD.rand(.18, .42); } else if (!auto) this.pause = now + SD.rand(.05, .16); }
        }
      } else {
        a.zoomed = false; const ammo = a.ammo[a.current];
        if (ammo && ammo.mag < a.weapon.mag * .45) a.reload();
        const threat = this.seen && now - this.seen.t < 2.2 ? this.seen.pos : this.heard && now - this.heard.t < 2 ? this.heard.pos : null;
        const p = threat || (next && this.path.length > 1 ? (Math.hypot(next.x - a.pos.x, next.z - a.pos.z) < 2.5 ? this.path[1] : next) : next && !this.crouchHold ? next : lookAt);
        if (p) { aimYaw = Math.atan2(a.pos.x - p.x, a.pos.z - p.z); if (!next && !threat) aimYaw += Math.sin(now * .7 + a.id * 2) * .3; }
        if (threat && this.seen && now - this.seen.t < .8 && next) { mx *= .3; mz *= .3; }
        if (now < a.blindUntil) { mx = Math.sin(now * 3 + a.id); mz = Math.cos(now * 3); }
        const danger = SD.abilities.zones.find((z) => z.hazard && z.team !== a.team && Math.hypot(z.pos.x - a.pos.x, z.pos.z - a.pos.z) < z.r + .4);
        if (danger && !a.work) { const dx = a.pos.x - danger.pos.x, dz = a.pos.z - danger.pos.z, l = Math.hypot(dx, dz) || 1; mx = dx / l; mz = dz / l; }
        const alone = g.phase === 'live' && g.attack === a.team && !g.plans[a.team].execute && g.timer < 60; walk = !!(alone && !threat);
      }
      const k = Math.min(1, rate * dt), step = 9 * dt;
      a.yaw += SD.clamp(SD.angleDiff(aimYaw, a.yaw) * k * 1.4, -step, step); a.pitch += (aimPitch - a.pitch) * k;

      const working = this.wantWork && g.tryWork(a, dt); if (!working && a.work) g.stopWork(a);
      if (working) { mx = mz = 0; crouch = true; }
      // Teammates nudge each other apart so nobody blocks a doorway.
      if (!working) for (const o of g.actors) if (o !== a && o.alive && o.team === a.team) { const dx = a.pos.x - o.pos.x, dz = a.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < .9) { mx += (dx || .1) / (d + .1) * .7; mz += dz / (d + .1) * .7; } }
      this.stuck += dt;
      if (this.stuck > .9) { if (this.path.length && !this.target && !working && a.pos.distanceTo(this.last) < .35) { this.goal = null; this.hop = now + .35; this.side = SD.rand(-1, 1); } this.last.copy(a.pos); this.stuck = 0; }
      if (now < (this.hop || 0)) { const x = mx; mx += -mz * this.side; mz += x * this.side; }
      a.move(dt, mx, mz, walk, crouch, false);
    }

    shop() {
      const a = this.a, g = a.game, buy = (id) => g.buy(a, id), r = Math.random(); if (g.half() === 0) { buy(r < .5 ? 'nettle' : 25); }
      else if (a.credits >= 3900 || (a.primary && a.credits > 1000)) { if (!a.primary || SD.WEAPONS[a.primary].price < 2000) buy(a.credits > 6200 && r < .3 ? 'meridian' : r < .45 ? 'halden' : r < .55 ? 'furnace' : 'kx9'); buy(a.credits >= 1000 ? 50 : 25); }
      else if (a.credits >= 2600 && !a.primary) { buy(r < .55 ? 'wasp' : r < .75 ? 'doorman' : 'tern'); buy(a.credits >= 1000 ? 50 : 25); }
      else if (a.credits < 2400 && r < .4) buy('nettle');
      for (const k of ['Q', 'C', 'Q', 'C']) if (a.credits > 300) buy(k);
    }
  }
  SD.Brain = Brain;

  SD.makePlan = (g, team) => {
    const attack = g.attack === team, plan = { site: Math.random() < .5 ? 'delta' : 'kiln', plant: Math.floor(Math.random() * 4), execute: false, alert: null, goAt: SD.rand(48, 80) };
    if (!attack) { const roles = SD.pick([['delta', 'delta', 'kiln', 'kiln', 'mid'], ['delta', 'delta', 'delta', 'kiln', 'kiln'], ['delta', 'delta', 'kiln', 'kiln', 'kiln']]); g.actors.filter((a) => a.team === team && a.brain).forEach((a, i) => { a.brain.role = roles[(i + g.round) % 5]; }); }
    return plan;
  };
  SD.updatePlan = (g, team) => {
    const plan = g.plans[team]; if (g.attack !== team || plan.execute || g.phase !== 'live') return;
    const bots = g.actors.filter((a) => a.team === team && a.alive && a.brain), ready = bots.filter((a) => a.brain.arrive).length;
    if (g.timer < plan.goAt && ready >= bots.length * .7 || g.timer < 45 || bots.length <= 2) plan.execute = true;
  };
})();
