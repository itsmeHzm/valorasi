// Match flow, player input and the main loop.
(() => {
  const R = SD.RULES, M = SD.map, W = SD.WEAPONS, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('sundown') || '{}'); } catch { return {}; } })();
  const G = SD.game = {
    options: { difficulty: 'regular', length: 13, agent: 'vesper', sens: 1, volume: .6, fov: 78, name: '', crosshair: '#f4f7e8', ...saved },
    now: 0, phase: 'menu', timer: 0, round: 0, score: [0, 0], losses: [0, 0], attack: 0, actors: [], drops: [], plans: [{}, {}], paused: false, input: { keys: new Set(), fire: false, fresh: false, jump: false },
    relay: { state: 'none', pos: v3(), progress: 0 },
  };
  G.save = () => { try { localStorage.setItem('sundown', JSON.stringify(G.options)); } catch { /* private mode */ } };

  /* ---------- renderer ---------- */
  const mount = document.querySelector('#scene');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.autoClear = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; mount.appendChild(renderer.domElement);
  const scene = G.scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xd9a87a, 55, 210);
  const camera = G.camera = new THREE.PerspectiveCamera(G.options.fov, 1, .05, 400); camera.rotation.order = 'YXZ';
  scene.add(new THREE.HemisphereLight(0xc4d8ea, 0x7d5f48, 1.75));
  const sun = new THREE.DirectionalLight(0xffc68c, 3.1); sun.position.set(-42, 58, 34); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 58, bottom: -58, near: 5, far: 170 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun);
  // First-person hands and weapon render in a separate pass so they never clip into walls.
  const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(56, 1, .01, 10), vm = new THREE.Group(); vmScene.add(vm, new THREE.HemisphereLight(0xd6e4ee, 0x8a6a50, 2.2));
  const vmSun = new THREE.DirectionalLight(0xffcf9c, 2.6); vmSun.position.set(-2, 3, 2); vmScene.add(vmSun);
  const vmFlash = new THREE.PointLight(0xffb860, 0, 3); vmScene.add(vmFlash);
  let vmGun = null, vmId = null; const vmState = { kick: 0, sway: 0, swayY: 0, bob: 0, swing: 0 };
  function setView(id) {
    if (vmId === id) return; vmId = id; vm.clear(); vmGun = new THREE.Group(); vmGun.add(SD.fx.gun(id)); const { part, mats } = SD.fx, long = W[id] && W[id].cls !== 'pistol' && W[id].cls !== 'melee';
    const sleeve = SD.fx.std(SD.AGENTS[G.viewed.agent].color, .8, 0);
    part(vmGun, mats.glove, 0, -.06, .05, .075, .1, .09); part(vmGun, sleeve, .03, -.13, .26, .09, .09, .36, .3);
    part(vmGun, mats.glove, -.02, long ? -.02 : -.07, long ? -.3 : .03, .08, .07, .1); part(vmGun, sleeve, -.1, long ? -.13 : -.15, long ? -.08 : .2, .085, .085, .36, .35).rotation.y = -.35;
    vmGun.scale.setScalar(.82); vm.add(vmGun);
  }
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); camera.aspect = vmCam.aspect = w / h; camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  M.build(scene); SD.fx.init(scene); SD.abilities.init(G);
  // Relay prop and its glow
  const relayMesh = new THREE.Group(); SD.fx.part(relayMesh, SD.fx.mats.dark, 0, .22, 0, .5, .44, .5); SD.fx.part(relayMesh, SD.fx.mats.amber, 0, .47, 0, .3, .08, .3); SD.fx.part(relayMesh, SD.fx.mats.mid, .14, .8, .14, .03, .7, .03);
  const relayGlow = new THREE.PointLight(0xffa040, 0, 9); relayGlow.position.y = 1; relayMesh.add(relayGlow); relayMesh.visible = false; scene.add(relayMesh);
  const barrierMat = new THREE.MeshBasicMaterial({ color: 0xf0a052, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false });
  const barriers = M.barriers.map(([x, z, w, d]) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), barrierMat); mesh.position.set(x, 2.5, z); scene.add(mesh); return { mesh, box: { min: [x - w / 2, 0, z - d / 2], max: [x + w / 2, 6, z + d / 2], passShots: true } }; });
  const setBarriers = (on) => { M.dynamic = M.dynamic.filter((b) => !b.passShots); for (const b of barriers) { b.mesh.visible = on; if (on) M.dynamic.push(b.box); } };
  const cells = M.cells.map(([x, z]) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xff9a30, emissiveIntensity: 1.4 })); m.position.set(x, 1, z); scene.add(m); return m; });

  /* ---------- match ---------- */
  G.half = () => (G.round > (G.options.length - 1) * 2 ? 1 : (G.round - 1) % (G.options.length - 1)); // 0 on the pistol round of each half
  G.startMatch = (humans = [{ pid: 'host', name: 'You', agent: G.options.agent, team: 0 }]) => {
    for (const a of G.actors) scene.remove(a.model.root);
    G.actors = []; const agents = Object.keys(SD.AGENTS), names = [...SD.NAMES].sort(() => Math.random() - .5);
    for (let t = 0; t < 2; t++) {
      const kit = [...agents].sort(() => Math.random() - .5); kit.push(SD.pick(agents)); const seats = humans.filter((h) => h.team === t);
      for (const h of seats) { const k = kit.indexOf(h.agent); kit.splice(k < 0 ? 0 : k, 1); }
      for (let i = 0; i < 5; i++) { const h = seats[i], a = new SD.Actor(G, h ? h.name : names.pop(), t, h ? h.agent : kit.pop(), h?.pid === 'host'); a.id = t * 5 + i; a.human = !!h; a.pid = h?.pid; G.actors.push(a); if (!h) new SD.Brain(a); }
    }
    G.player = G.viewed = G.actors.find((a) => a.isPlayer); vmId = null; Object.assign(G, { round: 0, score: [0, 0], losses: [0, 0], attack: SD.net.on && Math.random() < .5 ? 1 : 0 }); SD.net.roster(true); G.ui.match(); G.nextRound();
  };
  function clearField() { SD.abilities.clear(); SD.fx.clear(); for (const d of G.drops) scene.remove(d.mesh); G.drops = []; cells.forEach((c) => { c.visible = true; }); }
  G.nextRound = () => {
    G.round++; const swap = G.options.length - 1;
    const late = G.round > swap * 2; // sudden-death overtime: alternate sides, full credits
    const switched = G.round === swap + 1 || late, places = []; SD.net.seat();
    if (switched) { G.attack = 1 - G.attack; G.losses = [0, 0]; for (const a of G.actors) { a.credits = late ? 5000 : R.startCredits; a.alive = false; if (!late) a.ult = Math.min(a.ult, 3); } G.ui.banner('SIDES SWITCHED', '', 'info', 2.5); }
    clearField();
    for (let t = 0; t < 2; t++) {
      const side = t === G.attack ? 'attack' : 'defend', spots = [...M.spawns[side]].sort(() => Math.random() - .5);
      G.actors.filter((a) => a.team === t).forEach((a, i) => { places[a.id] = [spots[i][0], spots[i][1], side === 'attack' ? 0 : Math.PI]; a.q.length = 0; a.wantWork = false; a.spawn(...places[a.id]); a.brain?.reset(); if (a.brain) a.brain.post = null; });
    }
    const team = G.actors.filter((a) => a.team === G.attack), people = team.filter((a) => a.human), bots = team.filter((a) => !a.human);
    Object.assign(G.relay, { state: 'carried', carrier: people.length && (!bots.length || G.round === 1 || Math.random() < .35) ? SD.pick(people) : SD.pick(bots), progress: 0, worker: null, half: false, beep: 0, site: null }); relayMesh.visible = false;
    G.plans = [SD.makePlan(G, 0), SD.makePlan(G, 1)]; G.spotted = [new Map(), new Map()]; G.viewed = G.player; G.input.jump = false;
    G.phase = 'buy'; G.timer = G.half() === 0 ? R.firstBuyTime : R.buyTime; setBarriers(true); SD.net.all({ t: 'round', r: G.round, a: G.attack, s: places, sw: switched, tm: G.timer }); for (const a of G.actors) if (a.brain) a.brain.shop();
    G.ui.round(); G.ui.shop(true); if (G.relay.carrier === G.player) G.ui.note('YOU CARRY THE RELAY');
  };
  G.endRound = (winner, why) => {
    if (G.phase === 'end' || G.phase === 'over') return; G.phase = 'end'; G.timer = R.endTime; G.score[winner]++; const loser = 1 - winner;
    for (const a of G.actors) { const lost = a.team === loser; a.credits = Math.min(R.maxCredits, a.credits + (lost ? R.lossCredits[Math.min(2, G.losses[loser])] : R.winCredits)); }
    G.losses[winner] = 0; G.losses[loser]++; SD.net.all({ t: 'end', w: winner, y: why, s: G.score }); G.endFx(winner, why);
  };
  // The *Fx functions are what every machine shows; the host calls them directly, joined players when told to.
  G.endFx = (winner, why) => { SD.audio.play(winner ? 'lose' : 'win'); G.ui.banner(winner ? 'ROUND LOST' : 'ROUND WON', why, winner ? 'bad' : 'good', 4.5); G.ui.score(); };
  G.liveFx = () => { G.phase = 'live'; G.timer = R.roundTime; setBarriers(false); G.ui.shop(false); SD.audio.play('start'); G.ui.banner(G.attack === 0 ? 'ASSAULT' : 'HOLD THE LINE', G.attack === 0 ? 'ARM THE RELAY AT DELTA OR KILN' : 'STOP THE RELAY FROM BEING ARMED', 'info', 2); };
  G.armedFx = (team, site) => { SD.audio.play('armed'); G.ui.banner('RELAY ARMED', `${M.sites[site].name} · ${R.relayTime} SECONDS`, team ? 'bad' : 'good', 2.5); };
  G.boomFx = () => { const p = G.relay.pos; relayMesh.visible = false; SD.fx.burst(p.clone().add(v3(0, 1, 0)), 0xffa04a, 5); SD.fx.ring(p, 0xffb060, 18, 1); SD.audio.play('boom'); };
  G.overFx = () => { G.phase = 'over'; document.exitPointerLock?.(); G.ui.over(); };
  const matchOver = () => { const n = G.options.length, [a, b] = G.score; return Math.max(a, b) >= n && Math.abs(a - b) >= 2; };

  G.buy = (a, id) => { const ok = purchase(a, id); if (ok && G.client) { a.syncAt = G.now + .5; SD.net.send({ t: 'buy', i: id }); } return ok; };
  const purchase = (a, id) => {
    if (G.phase !== 'buy' || !a.alive) return false; let cost;
    if (typeof id === 'number') { const ar = SD.ARMOR.find((x) => x.id === id); if (a.shield >= id || a.credits < ar.price) return false; a.credits -= ar.price; a.shield = id; return true; }
    if (id.length === 1) { const d = SD.AGENTS[a.agent].abilities[id]; if (!d.price || a.charges[id] >= d.max || a.credits < d.price) return false; a.credits -= d.price; a.charges[id]++; return true; }
    const w = W[id]; cost = w.price; if (a[w.slot] === id) return false; const old = a[w.slot], refund = old && a.bought === old + G.round ? W[old].price : 0; if (a.credits + refund < cost) return false;
    a.credits += refund - cost; a.give(id); a.bought = id + G.round; return true;
  };
  let dropCount = 0;
  G.dropWeapon = (id, pos, ammo, key = ++dropCount) => { SD.net.all({ t: 'drop', i: id, p: [pos.x, pos.y, pos.z], k: key }); const mesh = SD.fx.gun(id), p = v3(pos.x, M.ground(pos.x, pos.z, .1, pos.y + .3) + .08, pos.z); mesh.rotation.z = Math.PI / 2; mesh.rotation.y = Math.random() * 6; mesh.position.copy(p); scene.add(mesh); G.drops.push({ id, key, pos: p, mesh, ammo }); };
  G.removeDrop = (key) => { const i = G.drops.findIndex((d) => d.key === key); if (i >= 0) { scene.remove(G.drops[i].mesh); G.drops.splice(i, 1); } };
  G.pickup = (a) => {
    if (G.client) { SD.net.send({ t: 'pickup' }); return; }
    const d = G.drops.filter((d) => d.pos.distanceTo(a.pos) < 2).sort((x, y) => x.pos.distanceTo(a.pos) - y.pos.distanceTo(a.pos))[0]; if (!d) return; const slot = W[d.id].slot;
    if (a[slot] && a[slot] !== 'stub') G.dropWeapon(a[slot], a.pos, a.ammo[a[slot]]); G.removeDrop(d.key); SD.net.all({ t: 'taken', k: d.key, a: a.id, i: d.id, m: d.ammo.mag, r: d.ammo.res }); a[slot] = d.id; a.ammo[d.id] = d.ammo; a.current = null; a.equip(d.id);
  };

  /* ---------- relay ---------- */
  G.dropRelay = (a) => { const r = G.relay; if (r.carrier !== a) return; if (G.client) { SD.net.send({ t: 'droprelay' }); return; } r.state = 'dropped'; r.carrier = null; r.pos.set(a.pos.x, M.ground(a.pos.x, a.pos.z, .2, a.pos.y + .3), a.pos.z); r.lock = G.now + 1.2; relayMesh.position.copy(r.pos); relayMesh.visible = true; if (a.team === 0) G.ui.note('RELAY DROPPED'); };
  G.canWork = (a) => { const r = G.relay; if (!a.alive || !a.grounded) return false; return r.carrier === a ? G.phase === 'live' && !!M.siteAt(a.pos) : r.state === 'planted' && G.phase === 'planted' && a.team !== G.attack && a.pos.distanceTo(r.pos) < 1.8 && (!r.worker || r.worker === a); };
  G.tryWork = (a, dt) => {
    const r = G.relay; if (!a.alive || !a.grounded) return false;
    if (r.carrier === a && G.phase === 'live') {
      const site = M.siteAt(a.pos); if (!site) return false; if (!a.work) { a.work = .001; a.reloadEnd = 0; } r.progress = a.work += dt; r.worker = a;
      if (a.work >= R.plantTime) {
        a.work = 0; Object.assign(r, { state: 'planted', carrier: null, site, progress: 0, worker: null, half: false, beep: 0 }); r.pos.copy(a.pos); relayMesh.position.copy(r.pos); relayMesh.visible = true; G.phase = 'planted'; G.timer = R.relayTime;
        a.ult++; for (const o of G.actors) if (o.team === a.team) o.credits = Math.min(R.maxCredits, o.credits + R.plantCredits); SD.net.all({ t: 'armed', tm: a.team, s: site }); G.armedFx(a.team, site); return false;
      }
      return true;
    }
    if (r.state === 'planted' && G.phase === 'planted' && a.team !== G.attack && a.pos.distanceTo(r.pos) < 1.8) {
      if (r.worker && r.worker !== a) return false; if (!a.work) { a.work = r.half ? R.cutTime / 2 : .001; a.reloadEnd = 0; SD.audio.play('work', r.pos); } r.worker = a; r.progress = a.work += dt; if (a.work >= R.cutTime / 2) r.half = true;
      if (a.work >= R.cutTime) { a.work = 0; a.ult++; r.state = 'cut'; r.worker = null; relayGlow.intensity = 0; SD.audio.play('cut'); SD.net.all({ t: 'cut' }); G.endRound(a.team, `${a.name} CUT THE RELAY`.toUpperCase()); return false; }
      return true;
    }
    return false;
  };
  G.stopWork = (a) => { a.work = 0; if (G.relay.worker === a) { G.relay.worker = null; G.relay.progress = 0; } };
  G.hurtWall = (b, n) => { b.hp -= n; if (b.mesh) b.mesh.material.opacity = SD.clamp(.4 + b.hp / 1000, .4, 1); if (b.hp <= 0) { SD.net.all({ t: 'wallgone', c: b.id }); scene.remove(b.mesh); M.dynamic = M.dynamic.filter((x) => x !== b); const w = SD.abilities.walls, i = w.indexOf(b); if (i >= 0) w.splice(i, 1); } };

  /* ---------- events ---------- */
  G.noise = (from, range) => { if (G.phase !== 'live' && G.phase !== 'planted') return; for (const a of G.actors) if (a.brain && a.alive && a.team !== from.team && a.pos.distanceTo(from.pos) < range) a.brain.hear(from.pos); };
  G.spot = (team, e) => {
    G.spotted[team].set(e, { t: G.now, x: e.pos.x, z: e.pos.z }); const plan = G.plans[team]; if (G.attack === team) return;
    const site = e.pos.x > 14 ? 'delta' : e.pos.x < -14 ? 'kiln' : null; if (!site) return; const n = [...G.spotted[team].entries()].filter(([o, s]) => o.alive && G.now - s.t < 5 && (site === 'delta' ? s.x > 14 : s.x < -14)).length;
    if (!plan.alert || G.now - plan.alert.t > 8 || n >= plan.alert.n || plan.alert.site === site) plan.alert = { site, n, t: G.now };
  };
  G.onDamage = (a, by, n, head) => { SD.net.all({ t: 'dmg', a: a.id, b: by?.id, n, hd: !!head, c: !!G.struck }); if (by === G.player && a !== by) G.ui.hit(head, a.hp <= 0); if (a === G.viewed) { SD.audio.play('hurt'); G.ui.hurt(by, n); } };
  G.onKill = (a, by, how, head, wall) => {
    if (G.relay.worker === a) G.stopWork(a); G.dropRelay(a); SD.net.all({ t: 'kill', a: a.id, b: by?.id, h: how, hd: !!head, w: !!wall }); G.killFx(a, by, how, head, wall);
    const left = [0, 1].map((t) => G.actors.filter((o) => o.team === t && o.alive).length); if (G.phase !== 'live' && G.phase !== 'planted') return;
    if (!left[1 - G.attack]) G.endRound(G.attack, 'WARDENS ELIMINATED'); else if (!left[G.attack] && G.phase === 'live') G.endRound(1 - G.attack, 'ASSAULT ELIMINATED');
  };
  G.killFx = (a, by, how, head, wall) => {
    G.ui.feed(a, by, W[how]?.name || how || 'Relay', head, wall);
    if (by === G.player && a !== by) SD.audio.play('kill'); if (a === G.player) { G.killedBy = by; G.viewAt = G.now + 1.8; G.ui.shop(false); }
    const left = [0, 1].map((t) => G.actors.filter((o) => o.team === t && o.alive).length); if (G.phase !== 'live' && G.phase !== 'planted') return;
    if (a.team === 0 && left[1] && left[0] === 1 && G.player.alive) G.ui.banner('LAST ONE STANDING', `1 V ${left[1]}`, 'info', 2);
  };
  G.onShot = (a) => { SD.net.shot(a); G.shotFx(a); };
  G.shotFx = (a) => { if (a === G.viewed) { vmState.kick = Math.min(1.4, vmState.kick + (a.weapon.kick || 1) * .3 + .25); vmFlash.intensity = a.weapon.cls === 'melee' ? 0 : 5; if (a.weapon.cls === 'melee') vmState.swing = 1; G.ui.shot(); } };

  /* ---------- simulation step (independent of rendering) ---------- */
  function control(p, dt) {
        const I = G.input;
        const K = I.keys, shop = G.ui.shopOpen, f = shop ? 0 : (K.has('KeyW') ? 1 : 0) - (K.has('KeyS') ? 1 : 0), s = shop ? 0 : (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0), sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
        const working = K.has('KeyF') && !shop && (G.client ? G.canWork(p) : G.tryWork(p, dt)); p.wantWork = working; if (!working && p.work && !G.client) G.stopWork(p);
        if (working) p.move(dt, 0, 0, false, true, false); else p.move(dt, -sn * f + cs * s, -cs * f - sn * s, K.has('ShiftLeft'), K.has('KeyZ'), I.jump);
        if (I.fire && !shop) p.trigger(I.fresh); I.fresh = false; I.jump = false;
  }
  function beep(dt) {
    const r = G.relay; if (r.state === 'planted' && G.phase === 'planted') { r.beep -= dt; if (r.beep <= 0) { r.beep = SD.clamp(G.timer / 40, .13, 1); SD.audio.play('beep', r.pos); relayGlow.intensity = 14; } }
    relayGlow.intensity *= Math.exp(-6 * dt);
  }
  let spotAt = 0; // people share what they see with their team, as bots do
  function humanSpots() {
    if (G.now < spotAt) return; spotAt = G.now + .15;
    for (const p of G.actors) { if (!p.human || !p.alive || G.now < p.blindUntil) continue; const e = p.eye(), d = p.aim(); for (const a of p.enemyTeam) if (a.alive) { const to = a.eye().sub(e).normalize(); if (to.dot(d) > .6 && M.sees(e, a.eye())) G.spot(p.team, a); } }
  }
  const autoSpectate = () => { const p = G.player; if (!p.alive && G.phase !== 'over' && G.now > G.viewAt && !G.viewed.alive) G.spectate(1); };
  G.takeCell = (i, a) => { cells[i].visible = false; if (a === G.player) { SD.audio.play('heal'); G.ui.note('+1 ULTIMATE CHARGE'); } };
  G.call = (team, key) => {
    if (G.attack !== team || G.phase === 'planted' || !G.plans[team].site) return; const pl = G.plans[team];
    if (key === 'T') { pl.site = pl.site === 'delta' ? 'kiln' : 'delta'; pl.execute = false; } else pl.execute = true;
    SD.net.teamNote(team, key === 'T' ? `SQUAD CALL: ${M.sites[pl.site].name}` : 'SQUAD CALL: GO GO GO');
  };

  // A joined player only simulates their own operator; the host's snapshots drive everything else.
  G.clientStep = (dt) => {
    if (G.phase === 'menu' || G.phase === 'over') return; G.now += dt; G.timer = Math.max(0, G.timer - dt); const p = G.player, r = G.relay;
    if (p.alive) control(p, dt);
    for (const a of G.actors) { if (a !== p && a.alive) SD.net.glide(a, dt); if (a.alive) a.tick(dt); }
    SD.abilities.update(dt); relayMesh.visible = ['dropped', 'planted', 'cut'].includes(r.state); relayMesh.position.copy(r.pos); beep(dt); autoSpectate();
  };
  G.clientRound = (m) => {
    G.round = m.r; G.attack = m.a; clearField(); if (m.sw) { for (const a of G.actors) a.alive = false; G.ui.banner('SIDES SWITCHED', '', 'info', 2.5); }
    G.actors.forEach((a, i) => { a.q.length = 0; a.spawn(...m.s[i]); });
    Object.assign(G.relay, { state: 'carried', carrier: null, progress: 0, worker: null, half: false, beep: 0, site: null }); G.spotted = [new Map(), new Map()]; G.viewed = G.player; vmId = null; G.input.jump = false;
    G.phase = 'buy'; G.timer = m.tm; setBarriers(true); G.ui.round(); G.ui.shop(true);
  };

  G.step = (dt) => {
    if (G.phase === 'menu' || G.phase === 'over') return; G.now += dt; G.timer -= dt; const p = G.player, r = G.relay;
    if (p.alive) { if (p.brain) p.brain.update(dt); /* automated test only */ else control(p, dt); }
    for (const a of G.actors) if (a.human && a !== p && a.alive) { SD.net.glide(a, dt); const busy = a.wantWork && G.tryWork(a, dt); if (!busy && a.work) G.stopWork(a); }
    humanSpots();
    SD.updatePlan(G, 0); SD.updatePlan(G, 1);
    for (const a of G.actors) { if (a.brain && a !== p) a.brain.update(dt); if (a.alive) a.tick(dt); }
    SD.abilities.update(dt);
    if (r.state === 'dropped' && G.now > r.lock) { const a = G.actors.find((a) => a.alive && a.team === G.attack && a.pos.distanceTo(r.pos) < 1.2); if (a) { r.state = 'carried'; r.carrier = a; relayMesh.visible = false; if (a === p) G.ui.note('YOU CARRY THE RELAY'); } }
    for (const c of cells) if (c.visible && G.phase !== 'buy') { const a = G.actors.find((a) => a.alive && a.pos.distanceTo(v3(c.position.x, 0, c.position.z)) < 1); if (a) { a.ult++; const i = cells.indexOf(c); G.takeCell(i, a); SD.net.all({ t: 'cell', i, a: a.id }); } }
    beep(dt);
    if (G.timer <= 0) {
      if (G.phase === 'buy') { SD.net.all({ t: 'live' }); G.liveFx(); }
      else if (G.phase === 'live') { if (r.worker) G.timer = .01; else G.endRound(1 - G.attack, 'TIME EXPIRED'); }
      else if (G.phase === 'planted') { r.state = 'done'; SD.net.all({ t: 'boom' }); G.boomFx(); G.endRound(G.attack, 'RELAY DETONATED'); for (const a of [...G.actors]) { const d = a.pos.distanceTo(r.pos); if (a.alive && d < 15) a.damage(260 * (1 - d / 18), null, 'Relay'); } }
      else if (G.phase === 'end') { if (matchOver()) { SD.net.all({ t: 'over' }); G.overFx(); } else G.nextRound(); }
    }
    autoSpectate();
  };
  G.spectate = (dir) => { const mates = G.actors.filter((a) => a.team === 0 && a.alive); if (!mates.length) return; const i = mates.indexOf(G.viewed); G.viewed = mates[(i + dir + mates.length) % mates.length]; vmId = null; };

  /* ---------- input ---------- */
  const I = G.input, locked = () => document.pointerLockElement === renderer.domElement;
  G.locked = locked;
  G.lock = () => { SD.audio.start(); try { const q = renderer.domElement.requestPointerLock(); q?.catch?.(() => {}); } catch { /* needs a click first */ } };
  G.playing = () => G.phase !== 'menu' && G.phase !== 'over' && !G.paused;
  addEventListener('keydown', (e) => {
    if (!G.playing()) return; if (['Tab', 'Space', 'AltLeft'].includes(e.code) || (e.ctrlKey && e.code !== 'KeyR')) e.preventDefault(); if (e.repeat) return; I.keys.add(e.code); const p = G.player;
    if (e.code === 'Escape' && G.ui.shopOpen) { G.ui.shop(false); return; } if (e.code === 'Tab') G.ui.board(true); if (e.code === 'KeyB') { G.ui.shop(!G.ui.shopOpen); return; }
    if (!p.alive || G.ui.shopOpen) return;
    const act = { Space: () => { I.jump = true; }, KeyR: () => p.reload(), Digit1: () => p.equip(p.primary), Digit2: () => p.equip(p.secondary), Digit3: () => p.equip('blade'), KeyC: () => SD.abilities.use(p, 'C'), KeyQ: () => SD.abilities.use(p, 'Q'), KeyE: () => SD.abilities.use(p, 'E'), KeyX: () => SD.abilities.use(p, 'X'), KeyG: () => { G.pickup(p); }, KeyH: () => G.dropRelay(p),
      KeyT: () => SD.net.call('T'), KeyV: () => SD.net.call('V') }[e.code]; act?.();
  });
  addEventListener('keyup', (e) => { I.keys.delete(e.code); if (e.code === 'Tab') G.ui.board(false); });
  addEventListener('blur', () => { I.keys.clear(); I.fire = false; });
  addEventListener('beforeunload', (e) => { if (G.playing()) e.preventDefault(); }); // an accidental Ctrl+W should not end a match
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => { if (!locked() || !G.player?.alive || G.paused) return; const p = G.player, k = .0016 * G.options.sens * (p.zoomed ? 1 / p.weapon.zoom : 1); p.yaw -= e.movementX * k; p.pitch = SD.clamp(p.pitch - e.movementY * k, -1.5, 1.5); vmState.sway = SD.clamp(vmState.sway + e.movementX * .0004, -.05, .05); vmState.swayY = SD.clamp(vmState.swayY + e.movementY * .0004, -.05, .05); });
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (!G.playing()) return; if (!locked()) { if (!G.ui.shopOpen) G.lock(); return; } const p = G.player;
    if (!p.alive) { G.spectate(e.button === 2 ? -1 : 1); return; } if (e.button === 0) { I.fire = true; I.fresh = true; }
    if (e.button === 2 && p.weapon.zoom && !p.reloadEnd && G.now >= p.equipEnd) p.zoomed = !p.zoomed;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) I.fire = false; });
  addEventListener('wheel', (e) => { const p = G.player; if (!G.playing() || !p.alive || !locked()) return; const s = [p.primary, p.secondary, 'blade'].filter(Boolean); p.equip(s[(s.indexOf(p.current) + (e.deltaY > 0 ? 1 : s.length - 1)) % s.length]); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { if (!locked() && G.playing() && !G.ui.shopOpen) G.pause(true); });
  G.pause = (on) => { G.paused = on; I.keys.clear(); I.fire = false; G.ui.pause(on); if (!on && !G.ui.shopOpen) G.lock(); };

  /* ---------- drawing ---------- */
  let zoom = 1; const eye = v3();
  G.draw = (dt) => {
    renderer.clear(); const t = performance.now() / 1000;
    if (G.phase === 'menu') { const a = t * .05; camera.position.set(Math.sin(a) * 30, 21, 6 + Math.cos(a) * 30); camera.lookAt(0, 0, -4); if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); } renderer.render(scene, camera); return; }
    const a = G.viewed; for (const o of G.actors) { o.pose(dt); o.model.root.visible = !(o === a && a.alive) && (o.alive || o.fallen > 0); }
    cells.forEach((c) => { c.rotation.y = t; c.position.y = 1 + Math.sin(t * 2) * .1; });
    zoom += ((a.zoomed ? a.weapon.zoom : 1) - zoom) * Math.min(1, dt * 16); const fov = 2 * Math.atan(Math.tan(G.options.fov * Math.PI / 360) / zoom) * 180 / Math.PI; if (Math.abs(fov - camera.fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (a.alive) {
      a.eye(eye); eye.y += a.onStep; camera.position.copy(eye); const m = a.human ? 1 : .35; camera.rotation.set(a.pitch + a.kickP * m, a.yaw + a.kickY * m, 0);
    } else { camera.position.lerp(v3(a.pos.x, a.pos.y + 2.6, a.pos.z), Math.min(1, dt * 3)); if (G.killedBy && G.killedBy !== a) { const k = G.killedBy.pos; camera.rotation.y += SD.angleDiff(Math.atan2(camera.position.x - k.x, camera.position.z - k.z), camera.rotation.y) * Math.min(1, dt * 4); camera.rotation.x += (-.2 - camera.rotation.x) * Math.min(1, dt * 4); } }
    SD.audio.listener(camera.position, camera.rotation.y); renderer.render(scene, camera);
    if (a.alive && !(a.zoomed && a.weapon.scope)) {
      setView(a.work ? 'relay' : a.current); const s = vmState, w = a.weapon, damp = Math.exp(-13 * dt); s.kick *= damp; s.swing *= Math.exp(-9 * dt); s.sway *= Math.exp(-9 * dt); s.swayY *= Math.exp(-9 * dt); vmFlash.intensity *= Math.exp(-40 * dt);
      const v = Math.min(1, a.speed / R.runSpeed) * (a.grounded ? 1 : .2); s.bob += dt * a.speed * 1.7; const raise = SD.clamp((a.equipEnd - G.now) * 2.2, 0, 1), rel = a.reloadEnd ? Math.sin(SD.clamp(1 - (a.reloadEnd - G.now) / w.reload, 0, 1) * Math.PI) : 0, ads = SD.clamp((zoom - 1) / ((w.zoom || 2) - 1), 0, 1) * (w.zoom ? 1 : 0);
      vmGun.position.set((.2 - ads * .2) + Math.cos(s.bob) * .009 * v - s.sway, (-.19 + ads * .082) + Math.abs(Math.sin(s.bob)) * -.012 * v - raise * .25 - rel * .1 + s.swayY, -.56 + s.kick * .05 + ads * .06 - s.swing * .12); vmGun.rotation.set(s.kick * .05 - raise * .7 - rel * .35, .04 * (1 - ads) + s.swing * .9, rel * .55 + s.sway * 2);
      vmFlash.position.set(.18, -.1, -1); renderer.clearDepth(); renderer.render(vmScene, vmCam);
    }
  };
  let last = performance.now(), acc = 0; const TICK = 1 / 120;
  function advance() {
    const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); last = t;
    if (!G.paused || SD.net.on) { acc += dt; while (acc >= TICK) { (G.client ? G.clientStep : G.step)(TICK); acc -= TICK; } SD.fx.update(dt); }
    SD.net.tick(); return dt;
  }
  function loop() { requestAnimationFrame(loop); const dt = advance(); G.draw(dt); G.ui.frame(dt); }
  // Browsers stop drawing hidden tabs. An online match must keep running if the host switches windows, so a worker ticks it.
  function keepAlive() { try { new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 16)'], { type: 'text/javascript' }))).onmessage = () => { if (document.hidden && SD.net.on) advance(); }; } catch { /* solo play is unaffected */ } }
  G.boot = () => { G.ui.init(); keepAlive(); requestAnimationFrame(loop); };
})();
