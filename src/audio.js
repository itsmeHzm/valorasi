// All sound is synthesised, so there are no audio files to ship.
(() => {
  let ctx, master, noise;
  const A = SD.audio = { volume: 0.6 };
  A.start = () => {
    if (ctx) { ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createDynamicsCompressor();
    const gain = A.gain = ctx.createGain(); gain.gain.value = A.volume;
    master.connect(gain); gain.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  A.setVolume = (v) => { A.volume = v; if (A.gain) A.gain.gain.value = v; };
  A.listener = (p, yaw) => {
    if (!ctx) return;
    const l = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  };
  function out(pos, ref) {
    if (!pos) return master;
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.5;
    p.positionX.value = pos.x; p.positionY.value = pos.y + 1; p.positionZ.value = pos.z;
    p.connect(master); return p;
  }
  function hiss(dest, t, dur, vol, type, freq, end, q = 0.8) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.8); s.stop(t + dur);
  }
  function tone(dest, t, dur, vol, type, freq, end = freq) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  const ready = () => ctx && ctx.state === 'running';
  A.shot = (w, pos) => {
    if (!ready()) return;
    const t = ctx.currentTime, d = out(pos, w.quiet ? 4 : 9);
    if (w.cls === 'melee') return hiss(d, t, 0.16, 0.35, 'bandpass', 900, 2600);
    const big = { pistol: 0.7, smg: 0.65, rifle: 1, heavy: 1.05, shotgun: 1.5, sniper: 1.9 }[w.cls], q = w.quiet ? 0.4 : 1;
    hiss(d, t, 0.09 + big * 0.1, 0.8 * q * Math.min(1.2, big), 'lowpass', 5200 * q + 700, 260);
    hiss(d, t, 0.03, 0.5 * q, 'highpass', 3200, 1800);
    tone(d, t, 0.1 + big * 0.05, 0.7 * q, 'sine', 170 / Math.sqrt(big), 42);
    if (big > 1.2) hiss(d, t + 0.05, 0.8, 0.25, 'lowpass', 900, 90);
  };
  A.step = (pos, own) => { if (ready()) { const t = ctx.currentTime, d = out(own ? null : pos, 4.5); hiss(d, t, 0.07, own ? 0.1 : 0.5, 'lowpass', SD.rand(500, 800), 120); } };
  A.play = (name, pos) => {
    if (!ready()) return;
    const t = ctx.currentTime, d = out(pos, 8);
    switch (name) {
      case 'hit': return tone(d, t, 0.06, 0.25, 'triangle', 880, 600);
      case 'head': tone(d, t, 0.12, 0.35, 'triangle', 1700, 1300); return tone(d, t + 0.02, 0.2, 0.18, 'sine', 2550);
      case 'kill': [392, 494, 659].forEach((f, i) => tone(d, t + i * 0.055, 0.22, 0.2, 'triangle', f)); return;
      case 'hurt': return hiss(d, t, 0.12, 0.5, 'lowpass', 700, 150);
      case 'reload': hiss(d, t, 0.05, 0.3, 'bandpass', 1800, 900, 4); return hiss(d, t + 0.35, 0.06, 0.3, 'bandpass', 1300, 2400, 4);
      case 'empty': return hiss(d, t, 0.03, 0.25, 'highpass', 3000, 2500);
      case 'equip': return hiss(d, t, 0.08, 0.15, 'bandpass', 1500, 2600, 3);
      case 'buy': tone(d, t, 0.08, 0.15, 'square', 520); return tone(d, t + 0.07, 0.12, 0.15, 'square', 780);
      case 'deny': return tone(d, t, 0.16, 0.15, 'square', 150, 110);
      case 'beep': return tone(d, t, 0.09, 0.4, 'square', 990);
      case 'work': return tone(d, t, 0.05, 0.25, 'sawtooth', SD.rand(300, 420), 240);
      case 'armed': tone(d, t, 0.5, 0.3, 'sawtooth', 220, 440); return tone(d, t + 0.25, 0.6, 0.3, 'square', 660, 880);
      case 'cut': [880, 660, 440].forEach((f, i) => tone(d, t + i * 0.1, 0.25, 0.3, 'triangle', f)); return;
      case 'boom': hiss(d, t, 2.6, 1.6, 'lowpass', 2500, 40); return tone(d, t, 1.6, 1.2, 'sine', 90, 22);
      case 'frag': hiss(d, t, 0.6, 1.2, 'lowpass', 3000, 80); return tone(d, t, 0.4, 0.8, 'sine', 120, 35);
      case 'flash': tone(d, t, 0.5, 0.3, 'sine', 3100, 2500); return hiss(d, t, 0.12, 0.8, 'highpass', 2000, 4000);
      case 'smoke': return hiss(d, t, 1.1, 0.45, 'bandpass', 2400, 500);
      case 'fire': return hiss(d, t, 1.4, 0.6, 'lowpass', 1400, 250);
      case 'throw': return hiss(d, t, 0.14, 0.22, 'bandpass', 700, 1800);
      case 'dash': return hiss(d, t, 0.32, 0.6, 'bandpass', 500, 3200);
      case 'heal': [523, 659, 784].forEach((f, i) => tone(d, t + i * 0.09, 0.35, 0.14, 'sine', f)); return;
      case 'ping': tone(d, t, 0.5, 0.3, 'sine', 1200, 1180); return tone(d, t + 0.14, 0.5, 0.2, 'sine', 1800, 1780);
      case 'ult': [110, 165, 220, 330].forEach((f, i) => tone(d, t + i * 0.08, 0.8, 0.22, 'sawtooth', f, f * 1.5)); return;
      case 'win': [330, 415, 494, 659].forEach((f, i) => tone(d, t + i * 0.13, 0.5, 0.18, 'triangle', f)); return;
      case 'lose': [330, 294, 247, 196].forEach((f, i) => tone(d, t + i * 0.16, 0.5, 0.18, 'triangle', f)); return;
      case 'start': tone(d, t, 0.15, 0.2, 'square', 440); return tone(d, t + 0.18, 0.4, 0.2, 'square', 880);
      case 'ui': return tone(d, t, 0.04, 0.08, 'square', 700);
    }
  };
})();
