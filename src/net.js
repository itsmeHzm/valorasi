// Online play, browser to browser over WebRTC. The host's browser runs the match (rules, bots, health, credits).
// Joined players run their own movement and aim, so controls feel instant, and report shots to the host.
// Every machine shows its own team as team 0; `flip` converts between the host's numbering and ours.
(() => {
  const G = SD.game, W = SD.WEAPONS, RATE = 1 / 30, DELAY = .09, PREFIX = 'sundown-protocol-v1-';
  const N = SD.net = { on: false, hosting: false, code: '', players: [], status: '' };
  let peer = null, up = null, flip = 0, sentAt = 0, pingAt = 0, heardAt = 0;
  const clock = () => performance.now() / 1000, T = (t) => t ^ flip, num = Number.isFinite, r2 = (n) => Math.round(n * 100) / 100, r3 = (n) => Math.round(n * 1000) / 1000;
  const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
  const clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 14) || 'Guest', okAgent = (a) => has(SD.AGENTS, a) ? a : 'vesper';
  const actorOf = (pid) => G.actors.find((a) => a.pid === pid), remote = (p) => p.conn;
  const push = (conn, m) => { try { if (conn.open) conn.send(m); } catch { /* closing */ } };

  N.all = (m, except) => { if (N.hosting) for (const p of N.players) if (p.conn && p.seated && p !== except) push(p.conn, m); };
  N.send = (m) => { if (up) push(up, m); };

  /* ---------- lobby ---------- */
  const lobby = () => { const list = N.players.map((p) => ({ pid: p.pid, name: p.name, agent: p.agent, team: p.team })); for (const p of N.players) if (p.conn) push(p.conn, { t: 'lobby', list, you: p.pid, len: G.options.length, dif: G.options.difficulty, live: G.phase !== 'menu' && G.phase !== 'over' }); G.ui.lobby(); };
  N.refresh = () => { if (N.hosting) lobby(); };
  const say = (s) => { N.status = s; G.ui.lobby(); };
  const explain = (e) => ({ 'peer-unavailable': 'No match found with that code.', network: 'Could not reach the matchmaking service. Check your connection.', 'server-error': 'The matchmaking service is unavailable. Try again shortly.', 'browser-incompatible': 'This browser does not support online play.' }[e.type] || 'Connection failed. Try again.');

  N.host = () => {
    N.leave(); const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');
    Object.assign(N, { on: true, hosting: true, code: '', me: 'host' }); flip = 0; G.client = false;
    N.players = [{ pid: 'host', name: clean(G.options.name || 'Host'), agent: G.options.agent, team: 0 }]; say('Opening a room…');
    const mine = peer = new Peer(PREFIX + code); let tries = 0;
    mine.on('open', () => { N.code = code; say(''); }); mine.on('connection', welcome);
    mine.on('error', (e) => { if (e.type === 'peer-unavailable') return; if (!N.code) { N.leave(); say(explain(e)); } });
    mine.on('disconnected', () => { if (peer === mine && tries++ < 20) setTimeout(() => peer === mine && !mine.destroyed && mine.reconnect(), 3000); });
  };
  function welcome(conn) {
    let p = null; const kick = (why) => { push(conn, { t: 'bye', why }); setTimeout(() => conn.close(), 500); };
    conn.on('data', (m) => {
      if (!m || typeof m !== 'object' || !N.hosting) return;
      if (!p) {
        if (m.t !== 'hello') return; if (N.players.length >= 10) return kick('That match is full.');
        const n = [0, 1].map((t) => N.players.filter((x) => x.team === t).length); let name = clean(m.name), k = 2; while (N.players.some((x) => x.name === name)) name = `${clean(m.name).slice(0, 11)} ${k++}`;
        p = { pid: conn.connectionId, conn, name, agent: okAgent(m.agent), team: n[1] < n[0] ? 1 : 0, heard: clock() }; N.players.push(p); G.ui.note(`${name.toUpperCase()} JOINED`); lobby(); return;
      }
      p.heard = clock(); fromClient(p, m);
    });
    const gone = () => { if (p) drop(p); p = null; }; conn.on('close', gone); conn.on('error', gone);
  }
  function drop(p) {
    const i = N.players.indexOf(p); if (i < 0) return; N.players.splice(i, 1); try { p.conn.close(); } catch { /* already closed */ }
    const a = actorOf(p.pid); if (a && G.phase !== 'menu') { if (a.alive && a.work) G.stopWork(a); a.human = false; a.pid = null; a.wantWork = false; a.vel.set(0, 0, 0); new SD.Brain(a); a.brain.role = SD.pick(['delta', 'kiln']); G.ui.note(`${p.name.toUpperCase()} LEFT · BOT TAKING OVER`); N.roster(false); }
    lobby();
  }
  N.join = (code) => {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) return say('Enter the 6-character code.');
    N.leave(); Object.assign(N, { on: true, hosting: false, code, me: null }); say('Connecting…'); const mine = peer = new Peer(); const fail = (why) => { if (peer === mine) N.quit(why); };
    const giveUp = setTimeout(() => { if (!N.me) fail('Could not connect. The host may be offline, or a network is blocking direct connections.'); }, 20000);
    mine.on('error', (e) => { clearTimeout(giveUp); if (!N.me) fail(explain(e)); });
    mine.on('open', () => {
      up = mine.connect(PREFIX + code, { reliable: true, serialization: 'json' }); const conn = up;
      conn.on('open', () => { heardAt = clock(); push(conn, { t: 'hello', name: clean(G.options.name || 'Guest'), agent: G.options.agent }); });
      conn.on('data', (m) => { if (up !== conn || !m || typeof m !== 'object') return; heardAt = clock(); fromHost[m.t]?.(m); }); conn.on('close', () => fail('The host closed the match.'));
    });
  };
  N.leave = () => { const p = peer; peer = up = null; if (p) p.destroy(); Object.assign(N, { on: false, hosting: false, code: '', players: [], status: '', me: null }); G.client = false; flip = 0; };
  N.quit = (why) => { N.leave(); G.ui.toMenu(); say(why); };
  addEventListener('pagehide', () => peer?.destroy());
  N.swap = (pid) => { const p = N.players.find((x) => x.pid === pid); if (!N.hosting) { N.send({ t: 'side' }); return; } if (p && N.players.filter((x) => x.team !== p.team).length < 5) { p.team ^= 1; lobby(); } };
  N.setAgent = (agent) => { if (!N.on) return; if (N.hosting) { N.players[0].agent = agent; lobby(); } else N.send({ t: 'agent', a: agent }); };
  N.start = () => { if (!N.hosting || !N.code) return; const mine = N.players[0].team; N.side = mine; for (const p of N.players) p.seated = true; G.startMatch(N.players.map((p) => ({ pid: p.pid, name: p.name, agent: p.agent, team: p.team ^ mine }))); lobby(); };

  /* ---------- seats ---------- */
  N.roster = (fresh, only) => { if (!N.hosting) return; const list = G.actors.map((a) => [a.name, a.agent, a.team, a.human]); for (const p of N.players) { const a = actorOf(p.pid); if (p.conn && p.seated && a && (!only || only.includes(p))) push(p.conn, { t: 'match', you: a.id, list, fresh: fresh || !!only, len: G.options.length }); } };
  // Between rounds, people who joined mid-match take over a bot.
  N.seat = () => {
    if (!N.hosting) return; const added = [];
    for (const p of N.players) { if (actorOf(p.pid)) continue; const bots = G.actors.filter((a) => a.brain && !a.human), a = bots.find((b) => b.team === (p.team ^ N.side)) || bots[0]; if (!a) continue; a.brain = null; a.human = true; a.pid = p.pid; a.name = p.name; a.setAgent(p.agent); a.alive = false; p.seated = true; p.team = a.team ^ N.side; added.push(p); }
    if (added.length) { N.roster(false); N.roster(true, added); lobby(); }
  };

  /* ---------- host receives ---------- */
  const vec = (l) => Array.isArray(l) && l.length === 3 && l.every(num) ? new THREE.Vector3(...l) : null;
  function fromClient(p, m) {
    if (m.t === 'side') return N.swap(p.pid); if (m.t === 'agent') { p.agent = okAgent(m.a); lobby(); return; }
    const a = actorOf(p.pid); if (!a || !p.seated) return; const fighting = G.phase === 'live' || G.phase === 'planted' || G.phase === 'end';
    switch (m.t) {
      case 'me': {
        if (m.r !== G.round || !a.alive || !Array.isArray(m.p) || !m.p.every(num) || m.p.length !== 7 || !num(m.at)) return;
        queue(a, m.at, m.p); a.grounded = !!m.g; a.wantWork = !!m.f; a.zoomed = !!m.z; const mine = [a.primary, a.secondary, 'blade']; if (mine.includes(m.w)) { a.equip(m.w, true); if (a.ammo[m.w] && num(m.m) && num(m.s)) { a.ammo[m.w].mag = SD.clamp(m.m, 0, W[m.w].mag); a.ammo[m.w].res = SD.clamp(m.s, 0, W[m.w].res); } } return;
      }
      case 'buy': if (m.i === 25 || m.i === 50 || m.i === 'C' || m.i === 'Q' || has(W, m.i)) G.buy(a, m.i); return;
      case 'shot': { const ends = (Array.isArray(m.e) ? m.e : []).slice(0, 12).map(vec).filter(Boolean); if (a.alive && fighting && has(W, m.w)) { shown(a, m.w, ends); G.noise(a, W[m.w].quiet ? 22 : 60); N.all({ t: 'shot', a: a.id, w: m.w, e: m.e.slice(0, 12) }, p); } return; }
      case 'hit': { const b = G.actors[m.a]; if (!b || b.team === a.team || !a.alive || !has(W, m.w) || !num(m.n)) return; const top = m.w === 'blade' ? 150 : W[m.w].dmg[0]; G.struck = true; b.damage(SD.clamp(m.n, 0, top), a, m.w, !!m.hd, !!m.wl); G.struck = false; return; }
      case 'wall': { const w = SD.abilities.walls.find((x) => x.id === m.c); if (w && num(m.n)) G.hurtWall(w, SD.clamp(m.n, 0, 150)); return; }
      case 'cast': { if (!Array.isArray(m.p) || !m.p.every(num) || m.p.length !== 7 || !'CQEX'.includes(m.k) || String(m.k).length !== 1) return; const at = a.pos.clone(), [x, y, z, yaw, pitch, vx, vz] = m.p; if (Math.hypot(x - at.x, z - at.z) > 12) return; a.pos.set(x, y, z); a.yaw = yaw; a.pitch = pitch; a.vel.set(vx, 0, vz); p.casting = true; SD.abilities.use(a, m.k, String(m.c).slice(0, 24)); p.casting = false; a.pos.copy(at); return; }
      case 'pickup': if (a.alive) G.pickup(a); return; case 'droprelay': if (a.alive) G.dropRelay(a); return; case 'call': if (m.k === 'T' || m.k === 'V') G.call(a.team, m.k);
    }
  }
  function shown(a, id, ends) { const w = W[id], muzzle = a.muzzle(); a.lastShot = G.now; SD.audio.shot(w, a === G.viewed ? null : a.pos); if (w.cls !== 'melee') SD.fx.flash(muzzle); for (const e of ends) SD.fx.tracer(muzzle, e, a.team === 1); G.shotFx(a); }
  N.shot = (a) => { if (!N.on) return; const m = { t: 'shot', a: a.id, w: a.current, e: (a.ends || []).map((e) => [r2(e.x), r2(e.y), r2(e.z)]) }; if (N.hosting) N.all(m); else N.send(m); };
  N.cast = (a, k, c) => { if (!N.on) return; const m = { t: 'cast', a: a.id, k, c, p: [a.pos.x, a.pos.y, a.pos.z, a.yaw, a.pitch, a.vel.x, a.vel.z].map(r3) }; if (N.hosting) N.all(m, N.players.find((p) => p.casting)); else { a.syncAt = G.now + .5; N.send(m); } };
  N.call = (key) => { if (G.client) N.send({ t: 'call', k: key }); else G.call(0, key); };
  N.teamNote = (team, s) => { if (team === 0) G.ui.note(s); N.all({ t: 'note', tm: team, s }); };

  /* ---------- smooth motion for people and snapshots ---------- */
  function queue(a, at, p) { const now = clock(), off = now - at; a.off = a.off === undefined || off < a.off || Math.abs(off - a.off) > 2 ? off : a.off + (off - a.off) * .01; a.q.push({ at: at + a.off, p }); if (a.q.length > 30) a.q.shift(); }
  N.glide = (a, dt) => {
    const q = a.q, t = clock() - DELAY; if (!q.length) { a.speed = 0; return; } while (q.length > 2 && q[1].at <= t) q.shift();
    const A = q[0], B = q[1] || A, k = B === A ? 1 : SD.clamp((t - A.at) / (B.at - A.at || 1), 0, 1), jump = Math.hypot(B.p[0] - A.p[0], B.p[2] - A.p[2]) > 4, f = jump ? 1 : k, mix = (i) => A.p[i] + (B.p[i] - A.p[i]) * f;
    a.pos.set(mix(0), mix(1), mix(2)); a.yaw = A.p[3] + SD.angleDiff(B.p[3], A.p[3]) * f; a.pitch = mix(4); a.crouch = SD.clamp(mix(5), 0, 1); a.speed = SD.clamp(mix(6), 0, 20); a.onStep = 0;
    if (a.speed > 3.7 && a.speed < 9) { a.stride += a.speed * dt; if (a.stride > 2.3) { a.stride = 0; a.footstep(); } }
  };
  const pose = (a) => [r2(a.pos.x), r2(a.pos.y), r2(a.pos.z), r3(a.yaw), r3(a.pitch), r2(a.crouch || 0), r2(a.speed || 0)], rem = (t) => r2(Math.max(0, t - G.now));

  N.tick = () => {
    if (!N.on) return; const t = clock(), playing = G.phase !== 'menu' && G.phase !== 'over';
    if (t - pingAt > 1) { pingAt = t; if (N.hosting) { for (const p of N.players) if (p.conn) push(p.conn, { t: 'ping' }); for (const p of N.players.filter(remote)) if (t - p.heard > 10) drop(p); } else { N.send({ t: 'ping' }); if (N.me && t - heardAt > 12) return N.quit('Lost connection to the host.'); } }
    if (!playing || t - sentAt < RATE) return; sentAt = t;
    if (!N.hosting) { const p = G.player, am = p.ammo[p.current]; if (p.alive) N.send({ t: 'me', r: G.round, at: r3(t), p: pose(p), g: p.grounded, f: !!p.wantWork, z: p.zoomed, w: p.current, m: am?.mag, s: am?.res }); return; }
    const r = G.relay, base = { t: 'snap', at: r3(t), tm: r2(G.timer), sc: G.score, l: G.losses, rl: [r.state, r2(r.pos.x), r2(r.pos.y), r2(r.pos.z), r.carrier ? r.carrier.id : -1, r2(r.progress), r.worker ? r.worker.id : -1, r.site, r.half],
      a: G.actors.map((a) => [pose(a), Math.ceil(a.hp), a.shield, a.current, a.credits, a.kills, a.deaths, a.assists, a.ult, [a.charges.C, a.charges.Q, a.charges.E], rem(a.blindUntil), rem(a.slowUntil), rem(a.revealedUntil), r2(a.work || 0)]) };
    const seen = G.spotted.map((s) => [...s].filter(([, v]) => G.now - v.t < .5).map(([a]) => a.id));
    for (const p of N.players) { const a = p.conn && p.seated && actorOf(p.pid); if (!a || p.conn.dataChannel?.bufferedAmount > 60000) continue; push(p.conn, { ...base, s: seen[a.team] }); }
  };

  /* ---------- joined player receives ---------- */
  const A = (i) => G.actors[i], ready = () => G.client && G.actors.length === 10 && G.round > 0;
  const fromHost = {
    ping() {}, bye(m) { N.quit(String(m.why)); },
    lobby(m) { N.me = m.you; N.live = !!m.live; N.players = m.list.slice(0, 10).map((p) => ({ pid: String(p.pid), name: clean(p.name), agent: okAgent(p.agent), team: p.team ? 1 : 0 })); N.info = { len: +m.len, dif: has(SD.DIFFICULTY, m.dif) ? m.dif : 'regular' }; N.status = ''; G.ui.lobby(); },
    match(m) {
      if (m.list.length !== 10) return; const list = m.list.map((r) => [clean(r[0]), okAgent(r[1]), r[2] ? 1 : 0, !!r[3]]); if (!list[m.you]) return; G.client = true; G.matchLength = +m.len;
      if (m.fresh || G.actors.length !== 10) { flip = list[m.you][2]; for (const a of G.actors) G.scene.remove(a.model.root); G.actors = list.map((r, i) => { const a = new SD.Actor(G, r[0], T(r[2]), r[1], i === m.you); a.id = i; a.human = r[3]; a.hp = 0; a.speed = 0; return a; }); G.player = G.viewed = G.actors[m.you]; Object.assign(G, { round: 0, score: [0, 0], losses: [0, 0], plans: [{}, {}], spotted: [new Map(), new Map()], paused: false }); G.ui.joined(); }
      else list.forEach((r, i) => { const a = A(i); if (a === G.player) return; a.name = r[0]; a.human = r[3]; if (a.agent !== r[1]) a.setAgent(r[1]); });
    },
    round(m) { if (!G.client || G.actors.length !== 10) return; G.clientRound({ ...m, a: T(m.a) }); },
    live() { if (ready()) G.liveFx(); },
    armed(m) { if (!ready() || !SD.map.sites[m.s]) return; G.phase = 'planted'; G.timer = SD.RULES.relayTime; G.relay.beep = 0; G.armedFx(T(m.tm), m.s); },
    cut() { if (ready()) SD.audio.play('cut'); }, boom() { if (ready()) { G.relay.state = 'done'; G.boomFx(); } },
    end(m) { if (!ready()) return; G.phase = 'end'; G.timer = SD.RULES.endTime; G.score = [+m.s[flip], +m.s[1 - flip]]; G.endFx(T(m.w), String(m.y)); }, over() { if (ready()) G.overFx(); },
    snap(m) {
      if (!ready()) return; const now = G.now, r = G.relay, p = G.player, had = r.carrier; G.timer = m.tm; G.score = [+m.sc[flip], +m.sc[1 - flip]]; G.losses = [+m.l[flip], +m.l[1 - flip]];
      [r.state] = m.rl; r.pos.set(m.rl[1], m.rl[2], m.rl[3]); r.carrier = A(m.rl[4]) || null; r.progress = m.rl[5]; r.worker = A(m.rl[6]) || null; r.site = m.rl[7]; r.half = m.rl[8]; if (r.carrier === p && had !== p) G.ui.note('YOU CARRY THE RELAY');
      m.a.forEach((s, i) => {
        const a = A(i), own = a === p, free = !own || now > (a.syncAt || 0); if (a.alive) { a.hp = +s[1]; a.work = s[13]; a.blindUntil = now + s[10]; a.slowUntil = now + s[11]; a.revealedUntil = now + s[12]; if (!own) { queue(a, m.at, s[0]); if (has(W, s[3])) a.equip(s[3], true); } }
        [a.kills, a.deaths, a.assists] = [+s[5], +s[6], +s[7]]; if (free) { a.shield = +s[2]; a.credits = +s[4]; a.ult = +s[8]; [a.charges.C, a.charges.Q, a.charges.E] = s[9].map(Number); }
      });
      for (const i of m.s) { const a = A(i); if (a && a.team === 1) G.spotted[0].set(a, { t: now, x: a.pos.x, z: a.pos.z }); }
    },
    shot(m) { const a = ready() && A(m.a); if (a && a !== G.player && has(W, m.w)) { a.equip(m.w, true); shown(a, m.w, m.e.map(vec).filter(Boolean)); } },
    cast(m) { const a = ready() && A(m.a); if (a && a !== G.player) SD.abilities.replay(a, m.k, (o) => { o.pos.set(m.p[0], m.p[1], m.p[2]); o.yaw = m.p[3]; o.pitch = m.p[4]; o.vel.set(m.p[5], 0, m.p[6]); }, m.c); },
    smoke(m) { if (ready()) SD.abilities.addSmoke(new THREE.Vector3(m.x, .2, m.z), 4, 14, 0x8c82c9); },
    trap(m) { if (ready()) SD.abilities.sprung(m.c, A(m.a)); }, wallgone(m) { const w = SD.abilities.walls.find((x) => x.id === m.c); if (w) G.hurtWall(w, 1e6); },
    dmg(m) { if (!ready()) return; const a = A(m.a), by = A(m.b); if (a === G.viewed) { SD.audio.play('hurt'); G.ui.hurt(by, m.n); } if (by === G.player && a !== by && !m.c) G.ui.hit(m.hd, false); },
    kill(m) {
      const a = ready() && A(m.a), by = A(m.b); if (!a) return; Object.assign(a, { alive: false, hp: 0, fallen: .001, zoomed: false, work: 0, wantWork: false }); a.model.ghost.visible = false; G.killFx(a, by, m.h, m.hd, m.w);
      if (by === G.player && a !== by) { G.ui.hit(m.hd, true); const am = by.ammo[by.current]; if (G.now < by.overUntil && am) { am.mag = by.weapon.mag; by.reloadEnd = 0; } }
    },
    drop(m) { const p = vec(m.p); if (ready() && p && has(W, m.i)) G.dropWeapon(m.i, p, null, m.k); },
    taken(m) { if (!ready()) return; G.removeDrop(m.k); const p = G.player; if (m.a !== p.id || !has(W, m.i)) return; p[W[m.i].slot] = m.i; p.ammo[m.i] = { mag: +m.m, res: +m.r }; p.current = null; p.equip(m.i); },
    cell(m) { if (ready()) G.takeCell(m.i, A(m.a)); }, note(m) { if (ready() && T(m.tm) === 0) G.ui.note(String(m.s)); },
  };
  N.invite = () => location.protocol === 'file:' ? N.code : `${location.href.split('#')[0]}#${N.code}`;
})();
