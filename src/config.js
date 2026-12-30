// SUNDOWN // PROTOCOL — tuning data. Everything balance-related lives here.
window.SD = {};

SD.RULES = {
  buyTime: 25, firstBuyTime: 35, roundTime: 100, relayTime: 45, endTime: 5,
  plantTime: 4, cutTime: 7, startCredits: 800, maxCredits: 9000,
  winCredits: 3000, lossCredits: [1900, 2400, 2900], killCredits: 200, plantCredits: 300,
  runSpeed: 5.5, walkMul: 0.55, crouchMul: 0.5, jumpVel: 6.45, gravity: 17,
};

// dmg: [head, body, legs]. rate: shots/s. spread/move in degrees. fall: [distance, multiplier].
SD.WEAPONS = {
  blade:    { name: 'Blade',         cls: 'melee',  slot: 'melee', price: 0, dmg: [50, 50, 50], rate: 1.6, mag: 1, speed: 1.2 },
  stub:     { name: 'P-6 Stub',      cls: 'pistol', slot: 'secondary', price: 0,    dmg: [76, 26, 21],   rate: 6.5,  mag: 12, res: 36, reload: 1.6, spread: 0.45, move: 1.6, kick: 0.55, fall: [28, 0.82], len: 0.26, speed: 1.05 },
  nettle:   { name: 'Nettle',        cls: 'pistol', slot: 'secondary', price: 500,  dmg: [100, 30, 25],  rate: 6.2,  mag: 14, res: 42, reload: 1.5, spread: 0.35, move: 1.5, kick: 0.5,  fall: [30, 0.85], len: 0.4, speed: 1.05, quiet: true },
  longshore:{ name: 'Longshore',     cls: 'pistol', slot: 'secondary', price: 800,  dmg: [155, 54, 45],  rate: 3.4,  mag: 6,  res: 24, reload: 2.2, spread: 0.3,  move: 2.4, kick: 2.2,  fall: [30, 0.88], len: 0.36, speed: 1.04, pen: true },
  wasp:     { name: 'Wasp-9',        cls: 'smg',    slot: 'primary', price: 1600, dmg: [76, 27, 22],   rate: 13,   mag: 30, res: 90, reload: 2.2, spread: 0.55, move: 1.3, kick: 0.36, fall: [20, 0.8], len: 0.5, speed: 1.02, auto: true, zoom: 1.15 },
  doorman:  { name: 'Doorman',       cls: 'shotgun',slot: 'primary', price: 1850, dmg: [36, 18, 14],   rate: 1.6,  mag: 6,  res: 24, reload: 2.6, spread: 3.0,  move: 0.4, kick: 2.6,  fall: [9, 0.45], len: 0.62, speed: 1.0, pellets: 11 },
  tern:     { name: 'Tern DMR',      cls: 'rifle',  slot: 'primary', price: 2250, dmg: [190, 64, 52],  rate: 4.6,  mag: 12, res: 36, reload: 2.3, spread: 0.1,  move: 3.4, kick: 1.3,  fall: [99, 1], len: 0.82, speed: 0.98, zoom: 1.5, pen: true },
  halden:   { name: 'Halden S',      cls: 'rifle',  slot: 'primary', price: 2900, dmg: [140, 38, 32],  rate: 10.4, mag: 30, res: 60, reload: 2.4, spread: 0.18, move: 3.0, kick: 0.42, fall: [28, 0.88], len: 0.84, speed: 0.98, auto: true, zoom: 1.25, quiet: true, pen: true },
  kx9:      { name: 'KX-9 Carbine',  cls: 'rifle',  slot: 'primary', price: 2900, dmg: [158, 40, 34],  rate: 9.5,  mag: 25, res: 75, reload: 2.5, spread: 0.24, move: 3.2, kick: 0.5,  fall: [99, 1], len: 0.76, speed: 0.98, auto: true, zoom: 1.25, pen: true },
  furnace:  { name: 'Furnace LMG',   cls: 'heavy',  slot: 'primary', price: 3200, dmg: [98, 37, 31],   rate: 11.5, mag: 70, res: 140, reload: 4.6, spread: 0.5, move: 3.4, kick: 0.4,  fall: [34, 0.88], len: 0.92, speed: 0.9, auto: true, zoom: 1.2, pen: true },
  meridian: { name: 'Meridian .50',  cls: 'sniper', slot: 'primary', price: 4700, dmg: [255, 150, 120],rate: 0.65, mag: 5,  res: 10, reload: 3.6, spread: 4.5, move: 6,   kick: 3,    fall: [99, 1], len: 1.15, speed: 0.9, zoom: 2.8, scope: true, pen: true },
};
SD.SHOP = [
  { title: 'SIDEARMS', items: ['stub', 'nettle', 'longshore'] },
  { title: 'CLOSE', items: ['wasp', 'doorman'] },
  { title: 'RIFLES', items: ['tern', 'halden', 'kx9'] },
  { title: 'SPECIAL', items: ['furnace', 'meridian'] },
];
SD.ARMOR = [{ id: 25, name: 'Light plate', price: 400 }, { id: 50, name: 'Heavy plate', price: 1000 }];

// Ability slots: C and Q are bought, E is one free charge per round, X is charged by kills, plants and cells.
SD.AGENTS = {
  vesper: {
    name: 'VESPER', role: 'Vanguard', color: 0xf0913c, css: '#f0913c',
    bio: 'Ex-courier. First through every door, usually before it is open.',
    abilities: {
      C: { name: 'Haze Can',  type: 'smokeThrow', price: 150, max: 2, desc: 'Throw a can that vents a short-lived smoke cloud.' },
      Q: { name: 'Glare',     type: 'flash',      price: 250, max: 2, desc: 'Throw a flare that blinds anyone looking at it.' },
      E: { name: 'Lunge',     type: 'dash',       price: 0,   max: 1, desc: 'Burst in the direction you are moving.' },
      X: { name: 'Overclock', type: 'overclock',  points: 7,  desc: '10s: faster fire and movement, kills refill your magazine.' },
    },
  },
  marrow: {
    name: 'MARROW', role: 'Anchor', color: 0x6fc3a0, css: '#6fc3a0',
    bio: 'Field medic turned demolition foreman. Nothing gets past the crew.',
    abilities: {
      C: { name: 'Bulkhead',  type: 'wall',       price: 300, max: 1, desc: 'Raise a breakable steel barricade.' },
      Q: { name: 'Tar Pot',   type: 'slow',       price: 200, max: 2, desc: 'Throw a pot that slows everyone in its pool.' },
      E: { name: 'Patch Kit', type: 'heal',       price: 0,   max: 1, desc: 'Heal the ally you are aiming at, or yourself.' },
      X: { name: 'Hard Hats', type: 'bulwark',    points: 7,  desc: 'Fully heal every living teammate and give them 50 plate.' },
    },
  },
  orrel: {
    name: 'ORREL', role: 'Veil', color: 0x9b8cf0, css: '#9b8cf0',
    bio: 'Ran the foundry grid for a decade. Still has every key.',
    abilities: {
      C: { name: 'Slag',      type: 'fire',       price: 250, max: 1, desc: 'Throw molten slag that burns the ground.' },
      Q: { name: 'Arc Lamp',  type: 'flash',      price: 250, max: 1, desc: 'Throw a lamp that blinds anyone looking at it.' },
      E: { name: 'Steam Vent',type: 'smokePlace', price: 0,   max: 2, desc: 'Place a long smoke wherever you are aiming.' },
      X: { name: 'Gridfall',  type: 'gridfall',   points: 8,  desc: 'Black out the vision of every enemy within 30m, through walls.' },
    },
  },
  tallow: {
    name: 'TALLOW', role: 'Surveyor', color: 0x5fb4e8, css: '#5fb4e8',
    bio: 'Mapped every tunnel under Ashfall. Hears what the walls hear.',
    abilities: {
      C: { name: 'Trip Bell', type: 'trap',       price: 200, max: 2, desc: 'Place a hidden sensor that shocks and reveals enemies.' },
      Q: { name: 'Blast Cap', type: 'frag',       price: 300, max: 1, desc: 'Throw a bouncing explosive charge.' },
      E: { name: 'Sounding',  type: 'recon',      price: 0,   max: 1, desc: 'Throw a pinger that reveals nearby enemies.' },
      X: { name: 'Full Survey',type: 'survey',    points: 8,  desc: 'Reveal every enemy through walls for 8 seconds.' },
    },
  },
};
SD.NAMES = ['Cinder', 'Dov', 'Pike', 'Moth', 'Sable', 'Rook', 'Quill', 'Harrow', 'Juno', 'Bexley', 'Tamsin', 'Orso'];
SD.DIFFICULTY = {
  recruit: { label: 'RECRUIT', react: 0.6,  err: 4.4, settle: 1.4, turn: 5,  head: 0.12 },
  regular: { label: 'REGULAR', react: 0.38, err: 3.0, settle: 2.2, turn: 8,  head: 0.25 },
  veteran: { label: 'VETERAN', react: 0.23, err: 2.0, settle: 3.4, turn: 12, head: 0.45 },
};
// Bots on your own team always play at this level.
SD.ALLY_SKILL = 'regular';
// Reaction and aim-error multiplier for a bot that is already holding still when it spots someone.
SD.HOLD_EDGE = 0.35;

SD.rand = (a, b) => a + Math.random() * (b - a);
SD.pick = (list) => list[Math.floor(Math.random() * list.length)];
SD.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
SD.angleDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
