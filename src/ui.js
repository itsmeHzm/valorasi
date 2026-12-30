// HUD, buy menu, scoreboard and menus.
(() => {
  const G = SD.game, M = SD.map, W = SD.WEAPONS, $ = (s) => document.querySelector(s), U = G.ui = { shopOpen: false };
  const show = (el, on) => el.classList.toggle('hidden', !on), money = (n) => `₡${n.toLocaleString('en-US')}`;
  const cache = new Map(), text = (id, v) => { v = String(v); if (cache.get(id) !== v) { cache.set(id, v); $(id).textContent = v; } }, html = (id, v) => { if (cache.get(id) !== v) { cache.set(id, v); $(id).innerHTML = v; } };
  const agent = (a) => SD.AGENTS[a.agent];
  const CONTROLS = [['WASD', 'Move'], ['SHIFT', 'Walk quietly'], ['Z', 'Crouch'], ['SPACE', 'Jump'], ['LMB / RMB', 'Fire / aim'], ['R', 'Reload'], ['1 2 3', 'Weapons'], ['C Q E X', 'Abilities'], ['F (hold)', 'Arm / cut relay'], ['G', 'Pick up weapon'], ['H', 'Drop relay'], ['B', 'Buy menu'], ['T / V', 'Squad: switch site / go'], ['TAB', 'Scoreboard']];
  const controls = `<div class="controls">${CONTROLS.map(([k, d]) => `<span><kbd>${k}</kbd>${d}</span>`).join('')}</div>`;
  const slider = (key, label, min, max, step) => `<label>${label}<input type="range" data-opt="${key}" min="${min}" max="${max}" step="${step}" value="${G.options[key]}"><output>${G.options[key]}</output></label>`;
  const settings = () => `<div class="settings">${slider('sens', 'SENSITIVITY', .1, 4, .05)}${slider('fov', 'FIELD OF VIEW', 65, 100, 1)}${slider('volume', 'VOLUME', 0, 1, .05)}<label>CROSSHAIR<input type="color" data-opt="crosshair" value="${G.options.crosshair}"></label></div>`;

  function apply() { SD.audio.setVolume(G.options.volume); $('#cross').style.setProperty('--c', G.options.crosshair); G.save(); }
  document.addEventListener('input', (e) => { const k = e.target.dataset?.opt; if (!k) return; G.options[k] = e.target.type === 'range' ? +e.target.value : e.target.value; const o = e.target.parentElement.querySelector('output'); if (o) o.textContent = e.target.value; apply(); });

  let joinCode = location.hash.slice(1).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  document.addEventListener('input', (e) => { if (e.target.id === 'code') joinCode = e.target.value; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'code') SD.net.join(joinCode); });
  function menu() {
    const o = G.options, sel = SD.AGENTS[o.agent], seg = (key, list) => `<div class="seg">${list.map(([v, l]) => `<button data-set="${key}" data-value="${v}" class="${String(o[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    $('#menu').innerHTML = `<div class="menu-left"><div class="kicker">TACTICAL SIMULATION // ASHFALL FOUNDRY</div><h1>SUNDOWN<br><span>PROTOCOL</span></h1><p>Five against five. One relay. Arm it or stop it before the light goes.</p>
      <h4>MATCH</h4>${seg('length', [[13, 'STANDARD · FIRST TO 13'], [5, 'SHORT · FIRST TO 5']])}<h4>ENEMY SKILL</h4>${seg('difficulty', Object.entries(SD.DIFFICULTY).map(([k, d]) => [k, d.label]))}${settings()}</div>
      <div class="menu-right"><h4>CHOOSE YOUR OPERATOR</h4><div class="agents">${Object.entries(SD.AGENTS).map(([k, a]) => `<button data-set="agent" data-value="${k}" class="${k === o.agent ? 'on' : ''}" style="--a:${a.css}"><b>${a.name}</b><small>${a.role}</small></button>`).join('')}</div>
      <div class="dossier" style="--a:${sel.css}"><p>${sel.bio}</p>${Object.entries(sel.abilities).map(([k, b]) => `<div><kbd>${k}</kbd><span><b>${b.name}</b>${b.desc}</span></div>`).join('')}</div><button class="deploy" data-act="deploy">PLAY SOLO</button>
      <div class="online"><h4>PLAY WITH FRIENDS</h4><div class="row"><input type="text" data-opt="name" maxlength="14" placeholder="Your name" aria-label="Your name"><button class="plain" data-act="host">HOST A MATCH</button></div><div class="row"><input type="text" id="code" maxlength="6" placeholder="Match code" aria-label="Match code" autocomplete="off"><button class="plain ${joinCode ? 'hot' : ''}" data-act="join">JOIN</button></div><p id="netmsg" role="status"></p></div></div>${controls}`;
    $('[data-opt=name]').value = o.name || ''; $('#code').value = joinCode; $('#netmsg').textContent = SD.net.status;
  }
  // The lobby covers the menu while connected; during a match it stays hidden.
  U.lobby = () => {
    const N = SD.net, waiting = N.on && G.phase === 'menu'; if ($('#netmsg')) $('#netmsg').textContent = N.on ? '' : N.status; show($('#lobby'), waiting); if (G.phase === 'menu') show($('#menu'), !waiting); if (!waiting) return;
    const me = N.players.find((p) => p.pid === N.me), len = N.hosting ? G.options.length : N.info?.len, dif = N.hosting ? G.options.difficulty : N.info?.dif;
    const seg = (key, list) => `<div class="seg">${list.map(([v, l]) => `<button data-set="${key}" data-value="${v}" class="${String(G.options[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const side = (t) => { const list = N.players.filter((p) => p.team === t); return `<div class="side"><h4>SQUAD ${t ? 'B' : 'A'}</h4>${Array.from({ length: 5 }, (_, i) => { const p = list[i]; return p ? `<div class="seat ${p === me ? 'me' : ''}" style="--a:${SD.AGENTS[p.agent].css}"><b>${p.name}</b><small>${SD.AGENTS[p.agent].name}</small>${p === me || N.hosting ? `<button data-side="${p.pid}">SWITCH</button>` : ''}</div>` : '<div class="seat empty">Bot</div>'; }).join('')}</div>`; };
    $('#lobby').innerHTML = `<div class="card wide"><div class="row head"><div><div class="kicker">MATCH CODE</div><h2>${N.code || '······'}</h2></div>${N.hosting && N.code ? `<button class="plain" data-act="copy">${location.protocol === 'file:' ? 'COPY CODE' : 'COPY INVITE LINK'}</button>` : ''}</div><p role="status">${N.status || (N.hosting ? 'Share the code. Empty seats are filled by bots. Keep this window open: the match runs on your computer.' : N.live ? 'Match in progress. You will take over a bot when the next round starts.' : 'Connected. Waiting for the host to start.')}</p>
      ${N.players.length ? `<div class="sides">${side(0)}${side(1)}</div>${seg('agent', Object.entries(SD.AGENTS).map(([k, a]) => [k, a.name]))}` : ''}
      ${N.hosting ? seg('length', [[13, 'FIRST TO 13'], [5, 'FIRST TO 5']]) + seg('difficulty', Object.entries(SD.DIFFICULTY).map(([k, d]) => [k, `${d.label} BOTS`])) : N.info ? `<p>First to ${len} · ${SD.DIFFICULTY[dif].label.toLowerCase()} bots</p>` : ''}
      <div class="row">${N.hosting ? `<button class="deploy" data-act="begin" ${N.code ? '' : 'disabled'}>START MATCH</button>` : ''}<button class="plain" data-act="menu">LEAVE</button></div></div>`;
  };
  U.joined = () => { for (const s of ['#menu', '#lobby', '#over', '#pause']) show($(s), false); U.shopOpen = false; U.match(); };
  U.toMenu = () => { document.exitPointerLock?.(); G.phase = 'menu'; G.paused = false; for (const s of ['#pause', '#over', '#hud', '#shop', '#lobby', '#board']) show($(s), false); U.shopOpen = false; for (const a of G.actors) a.model.root.visible = false; menu(); show($('#menu'), true); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; SD.audio.start(); SD.audio.play('ui');
    if (b.dataset.set) { const v = b.dataset.value; G.options[b.dataset.set] = b.dataset.set === 'length' ? +v : v; G.save(); menu(); if (SD.net.on) { if (b.dataset.set === 'agent') SD.net.setAgent(v); else SD.net.refresh(); U.lobby(); } }
    if (b.dataset.side) SD.net.swap(b.dataset.side);
    if (b.dataset.buy) { const id = b.dataset.buy; SD.audio.play(G.buy(G.player, isNaN(id) ? id : +id) ? 'buy' : 'deny'); shop(); }
    const act = b.dataset.act; if (act === 'deploy') { show($('#menu'), false); show($('#over'), false); G.startMatch(); }
    if (act === 'resume') G.pause(false); if (act === 'menu') { SD.net.leave(); U.toMenu(); }
    if (act === 'host') SD.net.host(); if (act === 'join') SD.net.join(joinCode); if (act === 'begin') { U.joined(); SD.net.start(); }
    if (act === 'copy') navigator.clipboard?.writeText(SD.net.invite()).then(() => { b.textContent = 'COPIED'; }, () => { b.textContent = SD.net.invite(); });
    if (act === 'shut') U.shop(false);
  });

  /* ---------- buy menu ---------- */
  let shopAt = ''; const p0 = () => `${G.player.credits}|${G.player.shield}|${G.player.charges.C}${G.player.charges.Q}`;
  function shop() {
    shopAt = p0(); const p = G.player, item = (id, name, price, owned, sub) => `<button data-buy="${id}" class="${owned ? 'own' : ''}" ${!owned && price > p.credits ? 'disabled' : ''}><b>${name}</b><small>${sub || ''}</small><i>${owned ? 'OWNED' : price ? money(price) : 'FREE'}</i></button>`;
    $('#shop').innerHTML = `<div class="shop-head"><h2>ARMORY</h2><strong>${money(p.credits)}</strong><span>Loss bonus next: ${money(SD.RULES.lossCredits[Math.min(2, G.losses[0])])}</span><button data-act="shut">CLOSE · B</button></div><div class="shop-grid">
      ${SD.SHOP.map((c) => `<div><h4>${c.title}</h4>${c.items.map((id) => { const w = W[id]; return item(id, w.name, w.price, p[w.slot] === id, `${w.dmg.join(' / ')} · ${w.mag} rnd`); }).join('')}</div>`).join('')}
      <div><h4>PLATE</h4>${SD.ARMOR.map((a) => item(a.id, a.name, a.price, p.shield >= a.id, `+${a.id} protection`)).join('')}<h4>ABILITIES</h4>${['C', 'Q'].map((k) => { const b = agent(p).abilities[k]; return item(k, b.name, b.price, p.charges[k] >= b.max, `${p.charges[k]} of ${b.max} · key ${k}`); }).join('')}</div></div><p class="foot">Damage shown as head / body / legs</p>`;
  }
  U.shop = (on) => { on = on && G.phase === 'buy' && G.player.alive; if (on === U.shopOpen) return; U.shopOpen = on; show($('#shop'), on); if (on) { shop(); G.input.fire = false; document.exitPointerLock?.(); } else if (!G.paused && G.playing()) G.lock(); };

  /* ---------- scoreboard, pause, result ---------- */
  const table = () => [0, 1].map((t) => `<table class="t${t}"><tr><th>${t ? 'OPPOSITION' : 'YOUR SQUAD'} · ${G.score[t]}</th><th>K</th><th>D</th><th>A</th><th>ULT</th><th>${t ? '' : 'CREDITS'}</th></tr>${G.actors.filter((a) => a.team === t).sort((a, b) => b.kills - a.kills).map((a) => `<tr class="${a.isPlayer ? 'me' : ''} ${a.alive ? '' : 'dead'}"><td><em style="background:${agent(a).css}"></em>${a.name} <small>${agent(a).name}</small></td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.assists}</td><td>${a.ult}/${agent(a).abilities.X.points}</td><td>${t ? '' : money(a.credits)}</td></tr>`).join('')}</table>`).join('');
  U.board = (on) => { if (on) $('#board').innerHTML = table(); show($('#board'), on); };
  U.pause = (on) => { if (on) $('#pause').innerHTML = `<div class="card"><div class="kicker">${SD.net.on ? `MATCH CODE ${SD.net.code} · STILL LIVE` : 'SIGNAL HELD'}</div><h2>${SD.net.on ? 'MENU' : 'PAUSED'}</h2>${settings()}${controls}<div class="row"><button class="deploy" data-act="resume">RESUME</button><button class="plain" data-act="menu">LEAVE MATCH</button></div></div>`; show($('#pause'), on); };
  U.over = () => { const won = G.score[0] > G.score[1]; U.shopOpen = false; show($('#shop'), false); $('#over').innerHTML = `<div class="card wide"><div class="kicker">MATCH COMPLETE</div><h2>${won ? 'THE LINE HELD' : 'THE LIGHT WENT OUT'}</h2><p>${won ? 'Victory' : 'Defeat'} · ${G.score[0]} to ${G.score[1]}</p>${table()}<div class="row">${!SD.net.on ? '<button class="deploy" data-act="deploy">PLAY AGAIN</button>' : SD.net.hosting ? '<button class="deploy" data-act="begin">PLAY AGAIN</button>' : '<p>Waiting for the host to start another match.</p>'}<button class="plain" data-act="menu">MAIN MENU</button></div></div>`; show($('#over'), true); SD.audio.play(won ? 'win' : 'lose'); };

  /* ---------- in-round feedback ---------- */
  let bannerT = 0, noteT = 0, hitT = 0, hurtT = 0, spreadKick = 0;
  U.banner = (h, p, kind, time) => { const b = $('#banner'); b.className = `on ${kind}`; b.children[0].textContent = h; b.children[1].textContent = p; bannerT = time; };
  U.note = (t) => { $('#note').textContent = t; $('#note').classList.add('on'); noteT = 1.8; };
  U.hit = (head, dead) => { const h = $('#hitmark'); h.className = dead ? 'dead' : head ? 'head' : ''; h.style.opacity = 1; hitT = dead ? .35 : .15; SD.audio.play(head ? 'head' : 'hit'); };
  U.hurt = (by, n) => { hurtT = Math.min(1, hurtT + n / 60); if (by) { const p = G.viewed, a = SD.angleDiff(Math.atan2(p.pos.x - by.pos.x, p.pos.z - by.pos.z), p.yaw); $('#hurt').style.setProperty('--dir', `${-a}rad`); } };
  U.shot = () => { spreadKick = Math.min(10, spreadKick + 4); };
  U.feed = (a, by, how, head, wall) => { const d = document.createElement('div'), nm = (x) => `<b class="t${x.team}">${x.name}</b>`; d.innerHTML = `${by && by !== a ? nm(by) : ''}<span>${how}${wall ? ' ▮' : ''}${head ? ' ◎' : ''}</span>${nm(a)}`; if (by?.isPlayer || a.isPlayer) d.className = 'mine'; $('#feed').append(d); while ($('#feed').children.length > 6) $('#feed').firstChild.remove(); setTimeout(() => d.remove(), 6000); };
  U.score = () => { text('#score0', G.score[0]); text('#score1', G.score[1]); };
  U.round = () => { U.score(); text('#round-label', `ROUND ${G.round} · ${G.attack === 0 ? 'ASSAULT' : 'WARDEN'}`); };
  U.match = () => { $('#feed').innerHTML = ''; show($('#hud'), true); };

  /* ---------- minimap ---------- */
  const mm = $('#minimap'), g = mm.getContext('2d'), S = 4, base = document.createElement('canvas'); base.width = mm.width; base.height = mm.height;
  const X = (x) => (x + 46) * S, Z = (z) => (z + 40) * S;
  function bakeMap() {
    const b = base.getContext('2d'), q = M.grid; b.fillStyle = 'rgba(205,214,200,.34)'; for (let r = 0; r < q.ROWS; r++) for (let c = 0; c < q.COLS; c++) if (M.open[r][c]) b.fillRect(c * 8, r * 8, 8, 8);
    b.fillStyle = 'rgba(16,22,21,.75)'; for (const x of M.boxes) if (!x.floor && x.max[1] < 5.55 && x.min[1] < 2) b.fillRect(X(x.min[0]), Z(x.min[2]), (x.max[0] - x.min[0]) * S, (x.max[2] - x.min[2]) * S);
    b.textAlign = 'center'; b.textBaseline = 'middle'; b.font = '800 34px "Barlow Condensed", sans-serif'; for (const s of Object.values(M.sites)) { b.fillStyle = 'rgba(240,160,82,.22)'; b.fillRect(X(s.zone.x1), Z(s.zone.z1), (s.zone.x2 - s.zone.x1) * S, (s.zone.z2 - s.zone.z1) * S); b.fillStyle = '#f0a052'; b.fillText(s.letter, X(s.center[0]), Z(s.center[1])); }
  }
  function drawMap() {
    g.clearRect(0, 0, mm.width, mm.height); g.drawImage(base, 0, 0); const v = G.viewed;
    for (const s of M.smokes) { g.fillStyle = 'rgba(170,165,200,.6)'; g.beginPath(); g.arc(X(s.pos.x), Z(s.pos.z), s.r * S, 0, 7); g.fill(); }
    const r = G.relay; if (r.state === 'planted' || (r.state === 'dropped' && G.attack === 0)) { g.fillStyle = G.now % 1 < .5 ? '#ffd58a' : '#ff8a30'; g.fillRect(X(r.pos.x) - 6, Z(r.pos.z) - 6, 12, 12); }
    for (const a of G.actors) {
      if (!a.alive) continue; let x = a.pos.x, z = a.pos.z;
      if (a.team === 1) { const s = G.spotted[0].get(a), up = G.now < a.revealedUntil; if (!up && (!s || G.now - s.t > 1.5)) continue; if (!up) { x = s.x; z = s.z; } g.fillStyle = '#ff5a3c'; g.beginPath(); g.arc(X(x), Z(z), 6, 0, 7); g.fill(); continue; }
      g.save(); g.translate(X(x), Z(z)); g.rotate(-a.yaw); if (a === v) { g.fillStyle = 'rgba(255,230,180,.2)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 52, -Math.PI / 2 - .6, -Math.PI / 2 + .6); g.fill(); }
      g.fillStyle = a === v ? '#ffe9bd' : '#4fd8c8'; g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 7); g.lineTo(-7, 7); g.fill(); g.restore(); if (r.carrier === a) { g.fillStyle = '#ffb04a'; g.fillRect(X(x) + 6, Z(z) - 10, 6, 6); }
    }
  }

  U.frame = (dt) => {
    if (G.phase === 'menu' || !G.viewed) return; const a = G.viewed, w = a.weapon, r = G.relay, am = a.ammo[a.current], abil = agent(a).abilities;
    drawMap(); if (U.shopOpen && shopAt !== p0()) shop(); if (SD.net.on) U.score();
    const t = Math.max(0, Math.ceil(G.timer)); text('#timer', G.phase === 'planted' ? '◆' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); $('#timer').classList.toggle('hot', G.phase === 'planted' || (G.phase === 'live' && t <= 10));
    text('#phase', { buy: 'PREPARE · B TO BUY', live: r.state === 'dropped' && G.attack === 0 ? 'RELAY DROPPED' : 'LIVE', planted: 'RELAY ARMED', end: 'ROUND OVER', over: '' }[G.phase]);
    for (const [id, tm] of [['#allies', 0], ['#enemies', 1]]) html(id, G.actors.filter((x) => x.team === tm).map((x) => `<span class="${x.alive ? '' : 'dead'}" style="--a:${agent(x).css}">${agent(x).name[0]}<i style="width:${tm ? (x.alive ? 100 : 0) : Math.ceil(x.hp / 10) * 10}%"></i></span>`).join(''));
    text('#health', Math.max(0, Math.ceil(a.hp))); text('#shield', a.shield); $('#hpbar').style.width = `${a.hp}%`; text('#gun', w.name.toUpperCase()); text('#mag', am ? am.mag : '—'); text('#res', am ? am.res : ''); text('#credits', a.isPlayer ? money(a.credits) : ''); text('#callout', M.callout(a.pos));
    html('#kit', ['C', 'Q', 'E', 'X'].map((k) => { const b = abil[k], ult = k === 'X', n = ult ? a.ult : a.charges[k], on = ult ? n >= b.points : n > 0; return `<div class="${on ? 'on' : ''} ${ult ? 'ult' : ''}"><b>${b.name}</b><span>${ult ? (on ? 'READY' : `${n}/${b.points}`) : '●'.repeat(n) + '○'.repeat(b.max - n)}</span><kbd>${k}</kbd></div>`; }).join(''));

    const scoped = a.zoomed && w.scope && a.alive; show($('#scope'), !!scoped); const cr = $('#cross'); cr.style.opacity = a.alive && !scoped ? 1 : 0; spreadKick *= Math.exp(-10 * dt); cr.style.setProperty('--gap', `${3 + Math.min(26, a.spread() * 3.2) + spreadKick}px`);
    const left = a.blindUntil - G.now; $('#flash').style.opacity = a.alive && left > 0 ? Math.min(1, left / .7) : 0;
    hurtT = Math.max(0, hurtT - dt * 1.6); $('#hurt').style.opacity = hurtT; hitT -= dt; if (hitT < 0) $('#hitmark').style.opacity = 0; noteT -= dt; if (noteT < 0) $('#note').classList.remove('on'); bannerT -= dt; if (bannerT < 0) $('#banner').classList.remove('on');
    const wk = r.worker, mine = wk && (wk === a || r.state === 'planted' && wk.team === 0); $('#work').classList.toggle('on', !!mine); if (mine) { const plant = r.state === 'carried'; text('#work span', plant ? 'ARMING RELAY' : 'CUTTING RELAY'); $('#work i b').style.width = `${r.progress / (plant ? SD.RULES.plantTime : SD.RULES.cutTime) * 100}%`; }
    const p = G.player; let hint = ''; if (p.alive && !wk && !U.shopOpen) { const d = G.drops.find((d) => d.pos.distanceTo(p.pos) < 2); if (r.carrier === p && G.phase === 'live' && M.siteAt(p.pos)) hint = '<kbd>F</kbd> HOLD TO ARM RELAY'; else if (r.state === 'planted' && G.phase === 'planted' && G.attack === 1 && p.pos.distanceTo(r.pos) < 1.8) hint = '<kbd>F</kbd> HOLD TO CUT RELAY'; else if (d) hint = `<kbd>G</kbd> TAKE ${W[d.id].name.toUpperCase()}`; else if (r.carrier === p && G.phase === 'live') hint = 'CARRY THE RELAY TO DELTA OR KILN'; } if (!G.locked() && !U.shopOpen && G.playing()) hint = 'CLICK TO TAKE CONTROL'; html('#hint', hint);
    const spec = !p.alive && a !== p; show($('#spectate'), spec); if (spec) text('#spectate', `WATCHING ${a.name.toUpperCase()} · CLICK FOR NEXT`);
  };
  U.init = () => { bakeMap(); document.fonts?.ready.then(bakeMap); apply(); menu(); };
  G.boot();
})();
