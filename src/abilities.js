// Ability behaviour. One handler per `type` in SD.AGENTS, shared by the player and bots.
(() => {
  const M = SD.map, F = SD.fx, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const Ab = SD.abilities = { shots: [], zones: [], walls: [], traps: [] };
  let G;
  Ab.init = (game) => { G = game; };
  Ab.clear = () => {
    for (const s of [...Ab.shots, ...Ab.zones, ...Ab.traps]) G.scene.remove(s.mesh);
    for (const w of Ab.walls) G.scene.remove(w.mesh);
    M.dynamic = M.dynamic.filter((b) => !b.hp); Ab.shots.length = Ab.zones.length = Ab.walls.length = Ab.traps.length = 0; M.smokes.length = 0;
  };
  const ball = (color) => new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), F.std(color, .4, .3, { emissive: color, emissiveIntensity: .6 }));
  function toss(a, color, speed, fuse, bounce, done) {
    const mesh = ball(color); mesh.position.copy(a.eye()).addScaledVector(a.aim(), .4); G.scene.add(mesh);
    const vel = a.aim().multiplyScalar(speed).add(v3(0, 2.2, 0)); Ab.shots.push({ mesh, pos: mesh.position, vel, fuse, bounce, done, owner: a }); SD.audio.play('throw', a.pos);
  }
  const onGround = (p) => v3(p.x, M.ground(p.x, p.z, .05, p.y + .3), p.z);
  Ab.addSmoke = (p, r, life, color) => {
    const mesh = F.smoke(color), pos = onGround(p).add(v3(0, r * .45, 0)); mesh.position.copy(pos); mesh.scale.setScalar(.1); G.scene.add(mesh);
    const s = { pos, r: .1 }; M.smokes.push(s); SD.audio.play('smoke', p);
    Ab.zones.push({ mesh, pos, left: life, tick(dt) { s.r += ((this.left < .6 ? .1 : r) - s.r) * Math.min(1, dt * 7); mesh.scale.setScalar(s.r); mesh.rotation.y += dt * .12; }, end() { M.smokes.splice(M.smokes.indexOf(s), 1); } });
  };
  function pool(a, p, color, r, life, each) {
    const pos = onGround(p), mesh = F.pool(color, r); mesh.position.copy(pos).y += .04; G.scene.add(mesh); let acc = 0;
    Ab.zones.push({ mesh, pos, left: life, hazard: true, r, team: a.team, tick(dt) {
      mesh.material.opacity = .42 + Math.sin(G.now * 9) * .1; acc += dt; const pulse = acc > .25; if (pulse) acc = 0;
      if (pulse && each.fx) F.puff(pos.clone().add(v3(SD.rand(-r, r) * .7, .2, SD.rand(-r, r) * .7)), color, .9, .6, v3(0, 1.6, 0), 0, true);
      if (pulse) for (const b of G.actors) if (b.alive && Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) < r && Math.abs(b.pos.y - pos.y) < 1.4) each.hit(b);
    } });
  }
  // On a joined player's machine these effects are visual only; the host decides who is hit.
  function blind(b, time) { if (G.client || time <= .25 || !b.alive) return; b.blindFrom = G.now; b.blindUntil = Math.max(b.blindUntil, G.now + time); b.brain?.blinded(); }
  function flash(p, owner) {
    F.burst(p, 0xffffff, 1.2); SD.audio.play('flash', p); let hits = 0;
    for (const b of G.actors) {
      if (!b.alive) continue; const e = b.eye(), to = p.clone().sub(e), d = to.length(); if (d > 40 || !M.sees(e, p)) continue;
      const facing = to.normalize().dot(b.aim()); if (facing < .1) continue;
      blind(b, (facing > .5 ? 2 : .9) * (b.team === owner.team ? .6 : 1)); if (b.team !== owner.team) hits++;
    }
    if (owner.isPlayer && hits) G.ui.note(`${hits} BLINDED`);
  }
  function blast(p, owner, r, dmg, how) {
    F.burst(p, 0xff9a4a, r * .5); SD.audio.play('frag', p);
    for (const b of G.actors) if (b.alive && (b.team !== owner.team || b === owner)) { const c = b.pos.clone().add(v3(0, .9, 0)), d = c.distanceTo(p); if (d < r && M.sees(p.clone().add(v3(0, .15, 0)), c, true)) b.damage(dmg * (1 - d / r * .7), owner, how); }
    for (const w of [...Ab.walls]) if (w.mesh.position.distanceTo(p) < r + 1) G.hurtWall(w, 250);
  }
  const reveal = (b, t) => { if (!G.client) b.revealedUntil = Math.max(b.revealedUntil, G.now + t); };

  const cast = {
    smokeThrow: (a) => toss(a, 0xd9b98f, 16, 1.3, .35, (p) => Ab.addSmoke(p, 3.1, 6, 0xc9a983)),
    flash: (a) => toss(a, 0xffffff, 15, .75, .5, (p) => flash(p.clone(), a)),
    fire: (a) => toss(a, 0xff6a20, 15, 3, 0, (p) => { SD.audio.play('fire', p); pool(a, p, 0xff6a20, 3.2, 6.5, { fx: true, hit: (b) => (b.team !== a.team || b === a) && b.damage(11, a, 'Slag') }); }),
    slow: (a) => toss(a, 0x334a42, 15, 3, 0, (p) => { SD.audio.play('smoke', p); pool(a, p, 0x2c5a4c, 4.3, 7, { hit: (b) => { b.slowUntil = G.now + .45; } }); }),
    frag: (a) => toss(a, 0x5fb4e8, 17, 1.7, .5, (p) => blast(p.clone(), a, 5.5, 130, 'Blast Cap')),
    recon: (a) => toss(a, 0x8fe0ff, 21, 1.1, 0, (p) => {
      const o = p.clone().add(v3(0, .5, 0)); let n = 0;
      F.ring(p, 0x7fd4ff, 16, 1); SD.audio.play('ping', p);
      for (const b of G.actors) if (b.alive && b.team !== a.team && b.pos.distanceTo(p) < 16 && (M.sees(o, b.eye()) || b.pos.distanceTo(p) < 6)) { reveal(b, 2.6); n++; }
      if (a.isPlayer) G.ui.note(n ? `${n} LOCATED` : 'NO CONTACT');
    }),
    dash(a) {
      const v = Math.hypot(a.vel.x, a.vel.z); a.dashX = v > 1 ? a.vel.x / v : -Math.sin(a.yaw); a.dashZ = v > 1 ? a.vel.z / v : -Math.cos(a.yaw);
      a.dashUntil = G.now + .3; a.zoomed = false; SD.audio.play('dash', a.pos); for (let i = 0; i < 6; i++) F.puff(a.pos.clone().add(v3(SD.rand(-.3, .3), SD.rand(.3, 1.5), SD.rand(-.3, .3))), 0xf0913c, .5, .4);
    },
    smokePlace(a) {
      const e = a.eye(), d = a.aim(), h = M.ray(e, d, 42), p = e.addScaledVector(d, h ? Math.max(1, h.t - .4) : 42);
      if (!M.walkable(p.x, p.z) && (!h || h.t > 41)) return false; Ab.addSmoke(p, 4, 14, 0x8c82c9);
    },
    heal(a) {
      const e = a.eye(), d = a.aim(); let who = null, best = .97;
      for (const b of G.actors) if (b !== a && b.alive && b.team === a.team && b.hp < 100) { const to = b.eye().sub(e), l = to.length(); if (l < 14 && to.normalize().dot(d) > best && M.sees(e, b.eye(), true)) { best = to.dot(d); who = b; } }
      if (!who) { if (a.hp >= 100) return false; who = a; }
      who.healLeft = who === a ? 45 : 75; SD.audio.play('heal', who.pos); F.ring(who.pos, 0x6fc3a0, 1.6, .7); if (a.isPlayer) G.ui.note(who === a ? 'PATCHING UP' : `HEALING ${who.name.toUpperCase()}`);
    },
    wall(a) {
      const alongX = Math.abs(Math.cos(a.yaw)) > .707, p = a.pos.clone().add(v3(-Math.sin(a.yaw) * 2.4, 0, -Math.cos(a.yaw) * 2.4)), w = alongX ? 4.4 : .4, d = alongX ? .4 : 4.4;
      if (!M.walkable(p.x, p.z)) return false; const y = M.ground(p.x, p.z, .1, a.pos.y + .5), b = { min: [p.x - w / 2, y, p.z - d / 2], max: [p.x + w / 2, y + 2.3, p.z + d / 2], hp: 600 };
      b.id = Ab.cid;
      if (!Ab.replaying && G.actors.some((o) => o.alive && o.pos.x > b.min[0] - .4 && o.pos.x < b.max[0] + .4 && o.pos.z > b.min[2] - .4 && o.pos.z < b.max[2] + .4)) return false;
      b.mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 2.3, d), F.std(0x7d9488, .5, .4, { transparent: true })); b.mesh.position.set(p.x, y + 1.15, p.z); b.mesh.castShadow = true; G.scene.add(b.mesh);
      b.until = G.now + 30; M.dynamic.push(b); Ab.walls.push(b); SD.audio.play('armed', p);
    },
    trap(a) {
      const e = a.eye(), d = a.aim(), h = M.ray(e, d, 5); if (!h) return false; const pos = e.addScaledVector(d, h.t - .06), mesh = ball(0x5fb4e8); mesh.position.copy(pos); if (a.team === 1) mesh.scale.setScalar(.6); G.scene.add(mesh);
      Ab.traps.push({ id: Ab.cid, mesh, pos, a, armed: G.now + 1 }); SD.audio.play('equip', pos);
    },
    overclock(a) { a.overUntil = G.now + 10; },
    bulwark(a) { for (const b of G.actors) if (b.alive && b.team === a.team) { b.hp = 100; b.shield = Math.max(b.shield, 50); F.ring(b.pos, 0x6fc3a0, 2, .8); } },
    gridfall(a) { F.ring(a.pos, 0x9b8cf0, 30, 1.1); for (const b of G.actors) if (b.alive && b.team !== a.team && b.pos.distanceTo(a.pos) < 30) blind(b, 3); },
    survey(a) { for (const b of G.actors) if (b.team !== a.team) reveal(b, 8); },
  };

  let count = 0; Ab.cid = '';
  // Repeat a cast that already happened on another machine.
  Ab.replay = (a, key, pose, cid) => {
    const def = SD.AGENTS[a.agent].abilities[key]; if (!def) return; const keep = [a.pos.clone(), a.vel.clone(), a.yaw, a.pitch];
    pose(a); Ab.cid = cid; Ab.replaying = true; try { cast[def.type](a); } finally { Ab.replaying = false; a.pos.copy(keep[0]); a.vel.copy(keep[1]); a.yaw = keep[2]; a.pitch = keep[3]; }
    if (key === 'X') { SD.audio.play('ult', a === G.viewed ? null : a.pos); G.ui.banner(def.name.toUpperCase(), `${a.name} · ${SD.AGENTS[a.agent].name}`, a.team ? 'bad' : 'good', 1.8); }
  };
  Ab.sprung = (id, b) => { const i = Ab.traps.findIndex((t) => t.id === id); if (i < 0) return; const t = Ab.traps[i]; G.scene.remove(t.mesh); Ab.traps.splice(i, 1); if (b) { F.ring(b.pos, 0x5fb4e8, 3, .6); SD.audio.play('ping', b.pos); if (t.a.isPlayer) G.ui.note(`TRIP BELL · ${M.callout(b.pos)}`); } };

  Ab.use = (a, key, cid) => {
    const def = SD.AGENTS[a.agent].abilities[key];
    if (!a.alive || G.phase === 'over' || a.work || G.now < a.dashUntil) return false;
    if (G.phase === 'buy' && !['trap', 'wall', 'slow'].includes(def.type)) { if (a.isPlayer) G.ui.note('LOCKED UNTIL ROUND START'); return false; }
    if (key === 'X' ? a.ult < def.points : !a.charges[key]) { if (a.isPlayer) SD.audio.play('deny'); return false; }
    Ab.cid = cid || `${a.id}:${count++}:${Math.random().toString(36).slice(2, 6)}`; const id = Ab.cid;
    if (cast[def.type](a) === false) { if (a.isPlayer) { SD.audio.play('deny'); G.ui.note('CANNOT USE HERE'); } return false; }
    if (key === 'X') { a.ult = 0; SD.audio.play('ult', a === G.viewed ? null : a.pos); G.ui.banner(def.name.toUpperCase(), `${a.name} · ${SD.AGENTS[a.agent].name}`, a.team ? 'bad' : 'good', 1.8); } else a.charges[key]--;
    SD.net.cast(a, key, id);
    return true;
  };

  Ab.update = (dt) => {
    for (let i = Ab.shots.length - 1; i >= 0; i--) {
      const s = Ab.shots[i]; s.fuse -= dt; s.vel.y -= 14 * dt; let stop = s.fuse <= 0;
      const d = s.vel.length() * dt, dir = s.vel.clone().normalize(), h = M.ray(s.pos, dir, d + .08);
      if (h) { s.pos.addScaledVector(dir, Math.max(0, h.t - .09)); if (!s.bounce && (h.axis === 1 || s.stuck)) stop = true; const n = s.vel.dot(h.normal); s.vel.addScaledVector(h.normal, -n * (1 + (s.bounce || .1))).multiplyScalar(.75); } else s.pos.addScaledVector(dir, d);
      if (stop) { G.scene.remove(s.mesh); Ab.shots.splice(i, 1); s.done(s.pos); }
    }
    for (let i = Ab.zones.length - 1; i >= 0; i--) { const z = Ab.zones[i]; z.left -= dt; z.tick(dt); if (z.left <= 0) { z.end?.(); G.scene.remove(z.mesh); Ab.zones.splice(i, 1); } }
    if (G.client) return; // the host says when walls fall and traps trigger
    for (const w of [...Ab.walls]) if (G.now > w.until) G.hurtWall(w, 9999);
    for (let i = Ab.traps.length - 1; i >= 0; i--) {
      const t = Ab.traps[i]; if (G.now < t.armed || G.phase === 'buy') continue;
      const b = G.actors.find((b) => b.alive && b.team !== t.a.team && b.pos.distanceTo(t.pos) < 3.6 && M.sees(t.pos, b.eye(), true));
      if (b) { Ab.sprung(t.id, b); SD.net.all({ t: 'trap', c: t.id, a: b.id }); b.damage(20, t.a, 'Trip Bell'); b.slowUntil = G.now + 1.8; reveal(b, 3); }
    }
  };
})();
