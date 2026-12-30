// Models, tracers, particles and other purely visual pieces.
(() => {
  const F = SD.fx = {};
  let scene; const live = [];
  const std = (color, rough = .6, metal = .2, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  const mats = { dark: std(0x3d474b, .6, .1), mid: std(0x77848a, .5, .15), grip: std(0x6b4d36, .9, 0), amber: std(0xe2a04e, .5, .2), skin: std(0xb98767, .9, 0), glove: std(0x2d3436, .9, 0), steel: std(0xc3cccf, .25, .9), glass: std(0x9fe0ea, .1, .4, { emissive: 0x2b6a74 }) };
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const part = (g, m, x, y, z, w, h, d, rx = 0) => { const p = new THREE.Mesh(cube, m); p.position.set(x, y, z); p.scale.set(w, h, d); p.rotation.x = rx; g.add(p); return p; };
  const tube = (g, m, x, y, z, r, len) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), m); p.rotation.x = Math.PI / 2; p.position.set(x, y, z); g.add(p); return p; };

  // Guns point down -Z with the grip near the origin.
  F.gun = (id) => {
    const w = SD.WEAPONS[id], g = new THREE.Group(), L = w?.len || .3, m = mats;
    if (id === 'relay') { part(g, m.dark, 0, 0, -.1, .3, .2, .3); part(g, m.amber, 0, .12, -.1, .16, .06, .16); return g; }
    if (w.cls === 'melee') { part(g, m.grip, 0, 0, 0, .035, .05, .14); part(g, m.amber, 0, 0, -.08, .05, .08, .02); part(g, m.steel, 0, .01, -.23, .012, .05, .28); g.muzzle = .3; return g; }
    if (w.cls === 'pistol') {
      part(g, m.dark, 0, .06, -L / 2 + .06, .045, .06, L); part(g, m.mid, 0, .025, -L / 2 + .07, .04, .03, L * .8); part(g, m.grip, 0, -.04, .02, .04, .13, .06, .22);
      part(g, m.amber, 0, .095, -L + .1, .01, .015, .02);
      if (id === 'longshore') { const c = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .08, 8), m.mid); c.rotation.x = Math.PI / 2; c.position.set(0, .04, -.06); g.add(c); }
      if (w.quiet) tube(g, m.mid, 0, .06, -L, .025, .16);
    } else {
      const body = L * .5;
      part(g, m.dark, 0, .05, -body / 2 + .08, .06, .1, body); part(g, m.mid, 0, .055, -body - .02, .052, .07, L * .32);
      tube(g, m.dark, 0, .06, -L * .82, w.quiet ? .03 : .015, L * .4);
      part(g, m.grip, 0, -.05, .06, .04, .13, .055, .25); part(g, m.dark, 0, .03, .22, .045, .09, .2); part(g, m.grip, 0, .01, .33, .05, .14, .04);
      if (w.cls === 'shotgun') part(g, m.grip, 0, .01, -body - .04, .06, .05, .16);
      else if (w.cls === 'heavy') part(g, m.mid, 0, -.06, -.12, .14, .15, .16);
      else part(g, m.mid, 0, -.07, -.1, .035, w.cls === 'smg' ? .2 : .16, .07, -.18);
      part(g, m.amber, .032, .06, -.05, .004, .03, .12);
      if (w.scope) { tube(g, m.dark, 0, .15, -.05, .035, .3); tube(g, m.glass, 0, .15, -.201, .03, .005); }
      else { part(g, m.dark, 0, .12, -.06, .035, .035, .09); part(g, m.glass, 0, .125, -.107, .02, .02, .004); }
    }
    g.muzzle = L + .05; return g;
  };

  // Low-poly operator. Enemy trim is ember red, allied trim is teal.
  F.operator = (agentId, enemy) => {
    const a = SD.AGENTS[agentId], g = new THREE.Group(), trim = std(enemy ? 0xff4a35 : 0x3fd0c0, .5, .1, { emissive: enemy ? 0xb81f10 : 0x0d7a70, emissiveIntensity: .8 });
    const suit = std({ vesper: 0x5a4436, marrow: 0x4c5c50, orrel: 0x454158, tallow: 0x44566a }[agentId], .85, 0), sig = std(a.color, .6, .1);
    const torso = new THREE.Group(); torso.position.y = .92; g.add(torso);
    part(torso, suit, 0, .26, 0, .46, .5, .27); part(torso, mats.dark, 0, .3, -.13, .38, .32, .07); part(torso, trim, 0, .42, -.17, .24, .05, .02);
    part(torso, trim, 0, .32, .145, .3, .22, .03); part(torso, mats.dark, 0, .0, 0, .44, .09, .28);
    const head = new THREE.Group(); head.position.y = .7; torso.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.155, 14, 10), mats.skin); skull.scale.y = 1.12; head.add(skull);
    if (agentId === 'vesper') { part(head, sig, 0, .02, -.12, .27, .08, .1); part(torso, sig, 0, .54, 0, .34, .1, .3); part(torso, sig, .1, .35, .2, .12, .4, .03); }
    if (agentId === 'marrow') { const h = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 8, 0, 7, 0, 1.5), sig); h.position.y = .03; head.add(h); part(head, sig, 0, .05, -.18, .34, .02, .14); part(torso, mats.grip, 0, .28, .22, .36, .42, .16); }
    if (agentId === 'orrel') { const c = new THREE.Mesh(new THREE.ConeGeometry(.24, .42, 8), sig); c.position.set(0, .1, .03); head.add(c); part(head, mats.glass, 0, -.01, -.14, .2, .04, .05); part(torso, sig, 0, -.12, .12, .46, .5, .05); }
    if (agentId === 'tallow') { part(head, mats.dark, 0, .06, 0, .33, .16, .33); part(head, mats.glass, .07, .0, -.16, .1, .1, .06); part(torso, mats.mid, -.18, .7, .16, .02, .6, .02); part(torso, sig, 0, .3, .2, .3, .34, .14); }
    const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * .12, .92, 0); part(l, suit, 0, -.24, 0, .17, .48, .2); part(l, mats.dark, 0, -.66, 0, .15, .4, .17); part(l, mats.dark, 0, -.87, -.04, .16, .1, .28); part(l, sig, 0, -.46, -.1, .13, .13, .05); g.add(l); return l; });
    const arms = new THREE.Group(); arms.position.y = .42; torso.add(arms);
    part(arms, suit, -.27, 0, -.08, .14, .16, .3); part(arms, suit, .27, 0, -.08, .14, .16, .3); part(arms, mats.glove, .16, -.06, -.3, .1, .1, .26); part(arms, mats.glove, -.08, -.05, -.42, .24, .1, .12);
    part(arms, trim, .345, .02, -.05, .02, .12, .14); part(arms, trim, -.345, .02, -.05, .02, .12, .14);
    const hand = new THREE.Group(); hand.position.set(.1, 0, -.34); arms.add(hand);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(.3, 1.1, 3, 8), new THREE.MeshBasicMaterial({ color: enemy ? 0xff5a3c : 0x4fe0d0, transparent: true, opacity: .4, depthTest: false, depthWrite: false, fog: false }));
    ghost.position.y = .9; ghost.renderOrder = 5; ghost.visible = false; g.add(ghost);
    return { root: g, torso, head, legs, arms, hand, ghost };
  };

  /* ---------- transient effects ---------- */
  const spriteTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const add = (obj, life, update) => { scene.add(obj); live.push({ obj, life, max: life, update }); if (live.length > 260) kill(live.shift()); };
  const kill = (e) => { scene.remove(e.obj); if (e.obj.material) e.obj.material.dispose(); };
  F.init = (s) => { scene = s; };
  F.clear = () => { while (live.length) kill(live.pop()); };
  F.update = (dt) => { for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.life -= dt; if (e.life <= 0) { kill(e); live.splice(i, 1); } else e.update?.(e.obj, e.life / e.max, dt); } };
  F.tracer = (a, b, enemy) => {
    const len = a.distanceTo(b); if (len < 1.5) return;
    const m = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: enemy ? 0xffa080 : 0xffe3ac, transparent: true, opacity: .75, depthWrite: false }));
    m.scale.set(.014, .014, len); m.position.lerpVectors(a, b, .5); m.lookAt(b); add(m, .07, (o, k) => { o.material.opacity = k * .75; });
  };
  F.puff = (p, color, size, life, vel, grav = 0, blend) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, color, transparent: true, depthWrite: false, blending: blend ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.position.copy(p); s.scale.setScalar(size); const v = vel || new THREE.Vector3();
    add(s, life, (o, k, dt) => { v.y -= grav * dt; o.position.addScaledVector(v, dt); o.material.opacity = k; });
  };
  const rv = (n) => new THREE.Vector3(SD.rand(-n, n), SD.rand(-n, n), SD.rand(-n, n));
  F.impact = (p, n) => {
    for (let i = 0; i < 3; i++) F.puff(p, 0xd2c3a4, SD.rand(.1, .25), .35, rv(.8).addScaledVector(n, 1.4), 3);
    const d = new THREE.Mesh(new THREE.CircleGeometry(.035, 8), new THREE.MeshBasicMaterial({ color: 0x15120f, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    d.position.copy(p).addScaledVector(n, .006); d.lookAt(d.position.clone().add(n)); add(d, 9);
  };
  F.sparks = (p, color = 0xffc070, n = 7) => { for (let i = 0; i < n; i++) F.puff(p, color, .09, .35, rv(3), 8, true); };
  F.flash = (p) => F.puff(p, 0xffc777, .55, .05, null, 0, true);
  F.burst = (p, color, size) => { F.puff(p, color, size * 2, .3, null, 0, true); for (let i = 0; i < 16; i++) F.puff(p, i % 2 ? color : 0x4a4039, size * .4, SD.rand(.4, 1), rv(size), 2); };
  F.ring = (p, color, r, life) => { const m = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(p); m.position.y += .08; add(m, life, (o, k) => { o.scale.setScalar(r * (1 - k) + .01); o.material.opacity = k; }); };
  F.smoke = (color) => {
    const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, emissive: color, emissiveIntensity: .25 })); g.add(core);
    for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(SD.rand(.25, .4), 10, 8), core.material); s.position.setFromSphericalCoords(.82, Math.acos(1 - Math.random() * 1.1), Math.random() * 7); g.add(s); }
    return g;
  };
  F.pool = (color, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
  F.mats = mats; F.part = part; F.std = std;
})();
