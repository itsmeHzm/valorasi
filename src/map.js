// Ashfall Foundry: rooms are carved out of a solid block, then props are added.
// Also owns world raycasts, collision and the navigation grid.
(() => {
  const M = SD.map = { boxes: [], dynamic: [], smokes: [] };
  const TILE = 2, X0 = -46, Z0 = -40, COLS = 46, ROWS = 40;

  const ROOMS = [ // x1, x2, z1, z2 (even numbers)
    [-12, 12, 28, 36], [-38, -12, 28, 34], [12, 38, 28, 34],   // assault spawn + laterals
    [-38, -30, 4, 28], [30, 38, 6, 28],                        // kiln long, delta long
    [-4, 4, 8, 28], [-10, 10, -6, 8],                          // mid lane + plaza
    [-30, -22, 14, 18], [-26, -22, 4, 14],                     // kiln tunnel
    [4, 26, 14, 18], [22, 26, 6, 14],                          // delta short
    [-42, -20, -20, 4], [20, 42, -18, 6],                      // sites
    [-20, -10, -2, 2], [10, 20, -4, 0],                        // connectors
    [2, 6, -18, -6], [-8, 8, -28, -18],                        // control room
    [-12, 12, -36, -28], [-34, -12, -34, -30], [12, 34, -34, -30], // warden spawn
    [-34, -28, -30, -20], [28, 34, -30, -18],
  ];
  M.sites = {
    delta: {
      name: 'DELTA', letter: 'D', zone: { x1: 26, x2: 40, z1: -14, z2: -1 }, center: [33, -8],
      plants: [[31, -8], [35, -10], [30, -2.2], [36.5, -8]],
      holds: [[24.5, -14, 24, 6], [39.5, -15, 34, 6], [31, -21, 32, 0], [40.5, -2, 34, 14], [22, -7, 24, 8]],
      stage: [[34, 20], [24, 13], [34, 24], [20, 16]], smokes: [[31, -16], [21, -2], [39, -14]],
    },
    kiln: {
      name: 'KILN', letter: 'K', zone: { x1: -40, x2: -26, z1: -15, z2: -3 }, center: [-33, -9],
      plants: [[-33, -7], [-30, -12], [-36, -12], [-28.5, -6]],
      holds: [[-40.5, -16, -34, 6], [-23, -17, -24, 6], [-31, -23, -33, 2], [-21.5, -8, -24, 6], [-40.5, -2, -34, 10]],
      stage: [[-34, 18], [-24, 12], [-34, 23], [-28, 16]], smokes: [[-31, -19], [-21, 0], [-39, -15]],
    },
  };
  M.midHolds = [[4, -14, 1, 12], [8, -4.6, 0, 14], [-8.5, -4.5, 0, 14]];
  M.spawns = {
    attack: [[-6, 33], [-3, 33], [0, 33], [3, 33], [6, 33]],
    defend: [[-6, -33], [-3, -33], [0, -33], [3, -33], [6, -33]],
  };
  M.cells = [[0, 24], [-15, 0]]; // ult pickups, contested around mid
  M.barriers = [
    [-34, 21, 8, .3], [0, 21, 8, .3], [34, 21, 8, .3], // assault side
    [-34, 4.6, 8, .3], [-24, 4.6, 4, .3], [0, 8.6, 8, .3], [24, 6.6, 4, .3], [34, 6.6, 8, .3], // warden side
  ];
  const PROPS = [ // x, z, width, depth, height, material, base-y
    // delta: raised dais with steps on two sides
    [33, -8, 10, 8, .9, 'plate'], [33, -3.7, 10, .6, .6, 'plate'], [33, -3.1, 10, .6, .3, 'plate'],
    [27.7, -8, .6, 8, .6, 'plate'], [27.1, -8, .6, 8, .3, 'plate'],
    [33, -9.5, 2.4, 1.6, 1.4, 'crate', .9], [36.8, -5, 1.6, 1.6, 1.1, 'crate', .9],
    [25, -10.5, 2, 4, 2.6, 'teal'], [40, -10, 2, 2, 2.4, 'crate'], [40.5, -8, 1.6, 1.6, 1.1, 'crate'],
    [29, 2, 4, 1.6, 1.3, 'crate'], [38, 1.5, 2, 3, 2.6, 'rust'], [22, 3, 1.6, 3, 1.3, 'crate'],
    // kiln: open floor with containers and the furnace stack
    [-33, -9.5, 2.6, 2.6, 5.5, 'rust'], [-37.5, -7, 2.4, 5, 2.6, 'teal'], [-28, -9, 1.6, 4, 1.3, 'crate'],
    [-25, -3, 2, 2, 2.4, 'crate'], [-23, -3, 1.6, 1.6, 1.1, 'crate'], [-31, 0.5, 4, 1.6, 1.3, 'crate'],
    [-40, -13, 2, 2, 1.1, 'crate'], [-23, -12, 2.4, 4, 2.6, 'rust'], [-34, -17, 4, 1.6, 1.3, 'concrete'],
    // mid
    [0, 1, 3, 3, 1.3, 'concrete'], [-7.5, 4, 2, 4, 2.6, 'teal'], [7.5, 5, 2, 2, 1.1, 'crate'], [8, -1.5, 1.4, 1.4, 1.1, 'crate'],
    [-2.8, 15, 2.2, 1.6, 1.3, 'crate'], [3, 22.5, 1.8, 1.8, 2.4, 'crate'], [-4, -23, 1.6, 4, 1.3, 'concrete'], [5, -25, 2, 2, 2.4, 'crate'],
    // lanes
    [-36.8, 13, 2.2, 3, 2.6, 'rust'], [-31, 9, 1.8, 1.8, 1.3, 'crate'], [-31.2, 25, 2, 2, 2.4, 'crate'],
    [31.2, 14, 2.2, 3, 2.6, 'teal'], [36.8, 18, 2, 2, 1.3, 'crate'], [37, 10, 1.8, 1.8, 1.3, 'crate'],
    [15, 17.2, 2, 1.4, 1.3, 'crate'], [25.2, 10, 1.4, 1.6, 1.1, 'crate'],
    [-20, 33, 3, 1.6, 1.3, 'crate'], [20, 29.2, 3, 1.8, 2.4, 'rust'], [-15, -1.4, 1.4, 1.1, 1.1, 'crate'],
    [-8, 35, 3, 1.4, 1.3, 'crate'], [9, 29, 2, 1.6, 2.4, 'teal'], [10, -35, 3, 1.4, 1.3, 'crate'], [-20, -33, 3, 1.4, 2.4, 'teal'],
    // lintels over doorways
    [-34, 4.4, 8, .8, 2.4, 'trim', 3.4], [34, 6.4, 8, .8, 2.4, 'trim', 3.4], [-24, 4.4, 4, .8, 2.4, 'trim', 3.2], [24, 6.4, 4, .8, 2.4, 'trim', 3.2],
    [0, 8.4, 8, .8, 2.4, 'trim', 3.4], [-19.6, 0, .8, 4, 2.4, 'trim', 3.2], [19.6, -2, .8, 4, 2.4, 'trim', 3.2],
    [-31, -20.4, 6, .8, 2.4, 'trim', 3.2], [31, -18.4, 6, .8, 2.4, 'trim', 3.2], [4, -18.4, 4, .8, 2.4, 'trim', 3.2],
    [-34, 27.6, 8, .8, 2.4, 'trim', 3.6], [34, 27.6, 8, .8, 2.4, 'trim', 3.6], [0, 27.6, 8, .8, 2.4, 'trim', 3.6],
  ];

  /* ---------- textures ---------- */
  function canvasTex(draw, size = 256) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function speckle(g, s, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; const r = Math.random() * 3 + 1; g.fillRect(Math.random() * s, Math.random() * s, r, r); } }
  function makeMaterials() {
    const slab = (base, line, cut) => canvasTex((g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s); speckle(g, s, 2600, .07);
      for (let i = 0; i < 7; i++) { const x = Math.random() * s, gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, 'rgba(20,14,8,.13)'); gr.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = gr; g.fillRect(x, 0, Math.random() * 14 + 3, s); }
      g.strokeStyle = line; g.lineWidth = 3;
      for (let i = 0; i < cut; i++) { const p = i * s / cut; g.strokeRect(0, p, s, s / cut); g.beginPath(); g.moveTo((i % 2 ? .5 : 0) * s + 1, p); g.lineTo((i % 2 ? .5 : 0) * s + 1, p + s / cut); g.stroke(); }
    });
    const ribs = (base) => canvasTex((g, s) => {
      g.fillStyle = base; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 16; i++) { const x = i * s / 16; g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(x, 0, 5, s); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 6, 0, 3, s); }
      speckle(g, s, 1500, .1); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, s, 5);
    });
    const mat = (map, rough = .9, metal = 0) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal });
    return {
      floor: mat(slab('#8d8675', 'rgba(40,34,26,.35)', 2)),
      sand: mat(slab('#b79a76', 'rgba(70,45,25,.35)', 4)),
      brick: mat(slab('#a5694c', 'rgba(60,28,16,.45)', 8)),
      slate: mat(slab('#6d8587', 'rgba(25,40,44,.45)', 4)),
      concrete: mat(slab('#a09b8d', 'rgba(50,46,38,.4)', 2)),
      plate: mat(slab('#57666a', 'rgba(15,22,25,.55)', 4), .6, .3),
      rust: mat(ribs('#b0562f'), .75, .2), teal: mat(ribs('#35737a'), .75, .2),
      trim: mat(canvasTex((g, s) => { g.fillStyle = '#3a3f40'; g.fillRect(0, 0, s, s); speckle(g, s, 900, .1); g.fillStyle = '#e2a04e'; g.fillRect(0, s * .42, s, s * .1); }), .7, .2),
      crate: mat(canvasTex((g, s) => {
        g.fillStyle = '#9b7a4d'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(50,28,10,${.05 + Math.random() * .15})`; g.fillRect(0, i * s / 6, s, s / 6); g.fillStyle = 'rgba(30,16,6,.6)'; g.fillRect(0, i * s / 6, s, 3); }
        speckle(g, s, 1500, .08); g.strokeStyle = '#6d5230'; g.lineWidth = 24; g.strokeRect(6, 6, s - 12, s - 12);
        g.beginPath(); g.moveTo(10, s - 10); g.lineTo(s - 10, 10); g.stroke();
      })),
    };
  }

  /* ---------- geometry batching ---------- */
  const batches = {};
  const FACES = [
    [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], 2, 1], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], 2, 1],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 0, 2], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], 0, 2],
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], 0, 1], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], 0, 1],
  ];
  function batchBox(min, max, mat) {
    const b = batches[mat] || (batches[mat] = { p: [], n: [], u: [], i: [] });
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    for (const [n, corners, ua, va] of FACES) {
      const base = b.p.length / 3;
      corners.forEach((c, k) => {
        b.p.push(min[0] + c[0] * size[0], min[1] + c[1] * size[1], min[2] + c[2] * size[2]); b.n.push(...n);
        const uu = k === 1 || k === 2 ? 1 : 0, vv = k > 1 ? 1 : 0;
        if (mat === 'crate') b.u.push(uu, vv); else b.u.push(uu * size[ua] / 4, vv * size[va] / 4);
      });
      b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  function solid(x, z, w, d, h, mat, y = 0) {
    const min = [x - w / 2, y, z - d / 2], max = [x + w / 2, y + h, z + d / 2];
    batchBox(min, max, mat);
    M.boxes.push({ min, max, pen: mat === 'crate' });
  }

  M.build = (scene) => {
    const mats = makeMaterials();
    const open = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
    for (const [x1, x2, z1, z2] of ROOMS) for (let r = (z1 - Z0) / TILE; r < (z2 - Z0) / TILE; r++) for (let c = (x1 - X0) / TILE; c < (x2 - X0) / TILE; c++) open[r][c] = 1;
    M.open = open; M.grid = { TILE, X0, Z0, COLS, ROWS };
    const used = open.map((r) => Uint8Array.from(r));
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (used[r][c]) continue;
      let w = 1, h = 1;
      while (c + w < COLS && !used[r][c + w]) w++;
      grow: while (r + h < ROWS) { for (let k = 0; k < w; k++) if (used[r + h][c + k]) break grow; h++; }
      for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) used[r + a][c + b] = 1;
      const x = X0 + (c + w / 2) * TILE, z = Z0 + (r + h / 2) * TILE;
      const mat = x < -13 ? 'brick' : x > 13 ? 'slate' : 'sand';
      const high = 5.6 + ((r * 7 + c * 13) % 5) * .5;
      solid(x, z, w * TILE, h * TILE, high, mat);
      batchBox([x - w - .08, high, z - h - .08], [x + w + .08, high + .25, z + h + .08], 'trim');
    }
    PROPS.forEach((p) => solid(...p));
    batchBox([-46, -.4, -40], [46, 0, 40], 'floor');
    M.boxes.push({ min: [-60, -5, -60], max: [60, 0, 60], floor: true });

    for (const [name, b] of Object.entries(batches)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, mats[name]); m.castShadow = name !== 'floor'; m.receiveShadow = true; scene.add(m);
    }
    decorate(scene); buildNav();
  };

  function decorate(scene) {
    // Sky dome with a low sun
    const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, map: canvasTex((g, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      [[0, '#33506b'], [.3, '#7b8f9c'], [.44, '#e8bd8a'], [.5, '#f2a765'], [.56, '#a8694a'], [1, '#4a3a33']].forEach(([a, c]) => gr.addColorStop(a, c));
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }) }));
    scene.add(sky);
    const sun = new THREE.Mesh(new THREE.CircleGeometry(12, 32), new THREE.MeshBasicMaterial({ color: 0xffedc4, fog: false }));
    sun.position.set(-150, 62, 120); sun.lookAt(0, 0, 0); scene.add(sun);
    // Skyline of stacks outside the walls
    const stack = new THREE.MeshStandardMaterial({ color: 0x5f4a40, roughness: 1 }), band = new THREE.MeshStandardMaterial({ color: 0xc9743a, roughness: 1 });
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + .2, r = 66 + (i * 37 % 20), h = 16 + (i * 53 % 22);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.8, h, 12), stack); c.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); scene.add(c);
      const k = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.9, 1.6, 12), band); k.position.set(c.position.x, h - 3, c.position.z); scene.add(k);
      const hall = new THREE.Mesh(new THREE.BoxGeometry(18, 9 + i % 4 * 3, 12), stack); hall.position.set(Math.cos(a + .2) * (r + 6), 4, Math.sin(a + .2) * (r + 6)); hall.rotation.y = -a; scene.add(hall);
    }
    // Site floor markings and painted wall letters
    for (const [id, s] of Object.entries(M.sites)) {
      const z = s.zone, color = id === 'delta' ? '#7fd0d6' : '#f0a052';
      const tex = canvasTex((g, q) => { g.clearRect(0, 0, q, q); g.strokeStyle = color; g.lineWidth = 5; g.setLineDash([22, 12]); g.strokeRect(5, 5, q - 10, q - 10); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z.x2 - z.x1, z.z2 - z.z1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .75, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set((z.x1 + z.x2) / 2, .02, (z.z1 + z.z2) / 2); scene.add(m);
      const sign = (x, y, zz, ry, size) => {
        const t = canvasTex((g, q) => { g.clearRect(0, 0, q, q); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${q * .62}px "Barlow Condensed", Impact, sans-serif`; g.fillText(s.letter, q / 2, q * .42); g.font = `700 ${q * .16}px "Barlow Condensed", Impact, sans-serif`; g.fillText(s.name, q / 2, q * .85); });
        const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.position.set(x, y, zz); p.rotation.y = ry; scene.add(p);
      };
      if (id === 'delta') { sign(38, 3.2, -17.95, 0, 4); sign(29.95, 3, 22, Math.PI / 2 + Math.PI, 2.6); sign(22, 3, 13.95 + 4.1, 0, .01); }
      else { sign(-38, 3.2, -19.95, 0, 4); sign(-29.95, 3, 22, -Math.PI / 2, 2.6); }
    }
    // Overhead pipes and lamps
    const pipe = new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: .6, metalness: .4 });
    for (const [x, z, len, alongX] of [[-34, 11, 8, 1], [34, 12, 8, 1], [0, 18, 8, 1], [-31, -26, 6, 1], [31, -25, 6, 1], [-15, 0, 4, 0], [15, -2, 4, 0], [15, 16, 4, 0]]) for (const o of [-.35, .35]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, len, 10), pipe);
      p.position.set(x + (alongX ? 0 : o * 1.4), 4.6, z + (alongX ? o * 1.4 : 0)); if (alongX) p.rotation.z = Math.PI / 2; else p.rotation.x = Math.PI / 2; p.castShadow = true; scene.add(p);
    }
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa040, emissiveIntensity: 1.6 });
    for (const [x, z] of [[-37.9, 16], [37.9, 16], [-3.9, 20], [-29.8, 14.1], [9.9, 4], [-41.9, -10], [41.9, -12], [-7.9, -22]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.25, .5, .25), lamp); l.position.set(x, 3.4, z); scene.add(l); }
  }

  /* ---------- queries ---------- */
  function slab(b, o, d, max) {
    let t0 = 0, t1 = max, axis = -1;
    const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(D[i]) < 1e-9) { if (O[i] < b.min[i] || O[i] > b.max[i]) return null; continue; }
      let a = (b.min[i] - O[i]) / D[i], c = (b.max[i] - O[i]) / D[i]; if (a > c) [a, c] = [c, a];
      if (a > t0) { t0 = a; axis = i; } if (c < t1) t1 = c; if (t0 > t1) return null;
    }
    return { t: t0, exit: t1, axis };
  }
  M.slab = slab;
  M.ray = (o, d, max, skip) => {
    let best = null;
    for (const set of [M.boxes, M.dynamic]) for (const b of set) {
      if (b === skip || b.passShots) continue;
      const h = slab(b, o, d, best ? best.t : max);
      if (h && h.axis >= 0) best = { t: h.t, exit: h.exit, box: b, axis: h.axis };
    }
    if (best) { best.normal = new THREE.Vector3(); best.normal.setComponent(best.axis, -Math.sign(d.getComponent(best.axis))); }
    return best;
  };
  const _d = new THREE.Vector3(), _q = new THREE.Vector3();
  M.smoked = (a, b) => {
    _d.subVectors(b, a); const l2 = _d.lengthSq() || 1;
    for (const s of M.smokes) { const t = SD.clamp(_q.subVectors(s.pos, a).dot(_d) / l2, 0, 1); if (_q.copy(a).addScaledVector(_d, t).distanceToSquared(s.pos) < s.r * s.r * .85) return true; }
    return false;
  };
  M.sees = (a, b, ignoreSmoke) => {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(); dir.divideScalar(len || 1);
    if (M.ray(a, dir, len)) return false;
    return ignoreSmoke || !M.smoked(a, b);
  };
  M.hitBox = (x, y, z, r, h) => {
    for (const set of [M.boxes, M.dynamic]) for (const b of set) if (x + r > b.min[0] && x - r < b.max[0] && z + r > b.min[2] && z - r < b.max[2] && y < b.max[1] - 1e-4 && y + h > b.min[1]) return b;
    return null;
  };
  M.ground = (x, z, r, from) => {
    let top = 0;
    for (const set of [M.boxes, M.dynamic]) for (const b of set) if (b.max[1] <= from && b.max[1] > top && x + r > b.min[0] && x - r < b.max[0] && z + r > b.min[2] && z - r < b.max[2]) top = b.max[1];
    return top;
  };
  M.inZone = (s, p) => p.x > s.zone.x1 && p.x < s.zone.x2 && p.z > s.zone.z1 && p.z < s.zone.z2;
  M.siteAt = (p) => Object.keys(M.sites).find((k) => M.inZone(M.sites[k], p));
  M.callout = (p) => {
    if (M.siteAt(p)) return M.sites[M.siteAt(p)].name + ' SITE';
    if (p.z > 27) return p.x < -14 ? 'WEST GATE' : p.x > 14 ? 'EAST GATE' : 'ASSAULT YARD';
    if (p.z < -28) return p.x < -14 ? 'WEST HALL' : p.x > 14 ? 'EAST HALL' : 'WARDEN YARD';
    if (p.x < -29 && p.z > 4) return 'KILN LONG'; if (p.x > 29 && p.z > 6) return 'DELTA LONG';
    if (p.x < -20 && p.z > 4) return 'TUNNEL'; if (p.x > 4 && p.z > 8) return 'DELTA SHORT';
    if (p.x < -20) return 'KILN'; if (p.x > 20) return 'DELTA';
    if (p.x < -10) return 'KILN LINK'; if (p.x > 10) return 'DELTA LINK';
    return p.z < -6 ? 'CONTROL' : p.z > 8 ? 'MID LANE' : 'MID';
  };

  /* ---------- navigation: 1m height grid + A* ---------- */
  const NW = COLS * TILE, NH = ROWS * TILE, height = new Float32Array(NW * NH), tight = new Float32Array(NW * NH);
  const BLOCK = 99;
  const idx = (x, z) => { const c = Math.floor(x - X0), r = Math.floor(z - Z0); return c < 0 || r < 0 || c >= NW || r >= NH ? -1 : r * NW + c; };
  function buildNav() {
    const pad = .42;
    for (let r = 0; r < NH; r++) for (let c = 0; c < NW; c++) {
      const x = X0 + c + .5, z = Z0 + r + .5; let h = 0;
      for (const b of M.boxes) if (b.min[1] < h + 1.9 && x > b.min[0] - pad && x < b.max[0] + pad && z > b.min[2] - pad && z < b.max[2] + pad) h = Math.max(h, b.max[1]);
      height[r * NW + c] = h > 1 ? BLOCK : h;
    }
    for (let i = 0; i < height.length; i++) for (const n of [1, -1, NW, -NW, NW + 1, NW - 1, 1 - NW, -1 - NW]) if (height[i + n] === BLOCK) { tight[i] = .7; break; }
  }
  function nearest(x, z) {
    const i = idx(x, z); if (i >= 0 && height[i] < BLOCK) return i;
    let best = -1, bd = 1e9;
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const j = idx(x + dx, z + dz); const d = dx * dx + dz * dz; if (j >= 0 && height[j] < BLOCK && d < bd) { bd = d; best = j; } }
    return best;
  }
  const canStep = (a, b) => height[b] < BLOCK && height[b] - height[a] < .5;
  function straight(x1, z1, x2, z2) {
    const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / .3); let p = idx(x1, z1);
    for (let i = 1; i <= n; i++) { const j = idx(x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n); if (j < 0 || (j !== p && (!canStep(p, j) || tight[j] > 0 && i < n))) return false; p = j; }
    return true;
  }
  const g = new Float32Array(NW * NH), from = new Int32Array(NW * NH), stamp = new Int32Array(NW * NH); let tick = 0;
  M.path = (a, b) => {
    const s = nearest(a.x, a.z), e = nearest(b.x, b.z); if (s < 0 || e < 0) return [];
    tick++; const heap = [[0, s]]; g[s] = 0; from[s] = -1; stamp[s] = tick;
    const ex = e % NW, ez = Math.floor(e / NW); let found = s === e;
    const push = (n) => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
    const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= n[0]) break; heap[i] = heap[k]; i = k; } heap[i] = n; } return top; };
    while (heap.length) {
      const [, i] = pop(); if (i === e) { found = true; break; }
      for (const [dx, dz, cost] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) {
        const j = i + dx + dz * NW; if (j < 0 || j >= height.length || !canStep(i, j)) continue;
        if (dx && dz && (!canStep(i, i + dx) || !canStep(i, i + dz * NW))) continue;
        const c = g[i] + cost + tight[j]; if (stamp[j] === tick && g[j] <= c) continue;
        stamp[j] = tick; g[j] = c; from[j] = i;
        push([c + Math.hypot(j % NW - ex, Math.floor(j / NW) - ez), j]);
      }
    }
    if (!found) return [];
    const raw = []; for (let i = e; i >= 0; i = from[i]) raw.push([X0 + i % NW + .5, Z0 + Math.floor(i / NW) + .5]);
    raw.reverse(); const out = []; let i = 0;
    while (i < raw.length - 1) { let k = Math.min(raw.length - 1, i + 16); while (k > i + 1 && !straight(raw[i][0], raw[i][1], raw[k][0], raw[k][1])) k--; out.push({ x: raw[k][0], z: raw[k][1] }); i = k; }
    if (!out.length) out.push({ x: raw[0][0], z: raw[0][1] });
    return out;
  };
  M.walkable = (x, z) => { const i = idx(x, z); return i >= 0 && height[i] < BLOCK; };
})();
