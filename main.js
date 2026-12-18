// Screens, controls, effects and sound. Reads the fight state from sim.js, never changes its rules.
(function () {
  'use strict';
  const { I, P, CLASSES, CLASS_IDS, MAX, STAGE } = Sim, { text, GROUND, H } = Stage;
  const $ = id => document.getElementById(id);
  const cv = $('screen'), ctx = cv.getContext('2d'), pad = $('pad'), tip = $('tip');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let VW = 384, scale = 1, frame = 0;

  // ------------------------------------------------------------------ layout
  function fit() {
    const w = innerWidth, h = innerHeight, tall = h > w;
    VW = Math.round(Math.max(320, Math.min(480, H * w / (tall ? w * 0.66 : h))) / 2) * 2;
    scale = Math.min(w / VW, h / H);
    cv.width = VW; cv.height = H;
    cv.style.width = VW * scale + 'px'; cv.style.height = H * scale + 'px';
    document.documentElement.style.setProperty('--ch', H * scale + 'px');
    ctx.imageSmoothingEnabled = false;
  }
  addEventListener('resize', fit); fit();

  // ------------------------------------------------------------------ sound
  let ac = null, out = null, noise = null;
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = pick.sound === 2 ? 0 : 0.35; const soft = ac.createWaveShaper(), bend = new Float32Array(513);      // rounds off the very loudest moments instead of crackling
      for (let i = 0; i < 513; i++) { const x = i / 256 - 1, a = Math.abs(x); bend[i] = a < 0.7 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh((a - 0.7) / 0.3)); }
      soft.curve = bend; soft.connect(ac.destination); out.connect(soft); Music.attach(ac, soft);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); let hold = 0;
      for (let i = 0; i < d.length; i++) { if (i % 3 === 0) hold = Math.random() * 2 - 1; d[i] = hold; }   // crunchy, 16-bit style hiss
    } catch (e) { ac = null; }
  }
  function tone(type, f0, f1, dur, vol, when = 0) {
    if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  }
  function hiss(f0, f1, dur, vol, type = 'lowpass', when = 0) {
    if (!ac) return; const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.3, dur);
  }
  const SFX = {
    swing: e => hiss(e.big ? 900 : 1800, 300, e.big ? 0.22 : 0.12, 0.35, 'bandpass'),
    hit: e => { hiss(e.big ? 2400 : 3200, 200, e.big ? 0.28 : 0.14, 1); tone('square', e.big ? 170 : 240, 45, e.big ? 0.26 : 0.12, 0.6); if (e.ice) tone('triangle', 2200, 900, 0.25, 0.4); if (e.zap) tone('sawtooth', 1400, 90, 0.2, 0.3); },
    block: () => { tone('square', 620, 310, 0.07, 0.4); tone('triangle', 1500, 1100, 0.14, 0.4); },
    break: () => { hiss(4000, 200, 0.4, 1); tone('square', 900, 60, 0.4, 0.5); },
    soak: () => tone('triangle', 520, 780, 0.12, 0.5),
    sleep: () => { [1047, 880, 698, 523, 440].forEach((n, i) => { tone('sine', n, n * 0.98, 0.45, 0.4, i * 0.12); tone('triangle', n * 2, n * 1.96, 0.3, 0.1, i * 0.12); }); },
    cast: e => { if (e.mv === 'chalk' || e.mv === 'book') return; if (e.mv === 'breath') hiss(500, 1600, 0.65, 0.8); else if (e.mv === 'beam') { tone('sawtooth', 180, 720, 0.4, 0.35); tone('sawtooth', 720, 660, 0.75, 0.3, 0.34); } else if (e.mv === 'jabs') { for (let i = 0; i < 4; i++) hiss(2200, 700, 0.08, 0.5, 'bandpass', 0.18 + i * 0.12); } else if (e.mv === 'hawk') { tone('square', 1700, 900, 0.3, 0.25, 0.1); } else if (e.mv === 'chain') { for (let i = 0; i < 5; i++) tone('square', 700 + i * 90, 500, 0.04, 0.25, 0.2 + i * 0.045); } else tone('triangle', 420, 1300, 0.28, 0.45); },
    ult: () => { tone('sawtooth', 70, 420, 0.5, 0.6); tone('square', 140, 840, 0.5, 0.25); hiss(300, 3000, 0.5, 0.5); },
    quake: () => { hiss(900, 60, 0.8, 1.4); tone('square', 110, 28, 0.7, 0.8); },
    blast: () => { hiss(1800, 80, 0.45, 1.1); tone('square', 200, 40, 0.35, 0.6); },
    blink: () => tone('sine', 1500, 300, 0.16, 0.5), shield: () => { tone('triangle', 260, 520, 0.3, 0.5); tone('triangle', 390, 780, 0.3, 0.4, 0.06); },
    heal: () => { [523, 659, 784, 1047].forEach((n, i) => tone('triangle', n, n, 0.22, 0.35, i * 0.06)); },
    raise: () => { hiss(700, 120, 0.25, 0.9); tone('square', 90, 160, 0.2, 0.4); },
    roar: () => { tone('sawtooth', 150, 48, 0.7, 0.9); tone('square', 95, 40, 0.75, 0.6); hiss(600, 150, 0.6, 0.8); },
    moo: e => { const f = e.up ? 1.25 : 1, n = e.up ? 0.5 : 1; tone('sawtooth', 118 * f, 168 * f, 0.22 * n, 0.5); tone('square', 59 * f, 84 * f, 0.22 * n, 0.25); tone('sawtooth', 168 * f, 96 * f, 0.95 * n, 0.5, 0.19 * n); tone('square', 84 * f, 48 * f, 0.95 * n, 0.3, 0.19 * n); hiss(500, 260, 0.9 * n, 0.2, 'bandpass', 0.1); },
    toss: () => hiss(1200, 3800, 0.14, 0.7, 'bandpass'),
    crack: () => { hiss(6500, 3500, 0.05, 1.1, 'bandpass'); tone('triangle', 2400, 1500, 0.05, 0.5); tone('triangle', 3100, 2100, 0.04, 0.35, 0.05); hiss(1500, 700, 0.3, 0.3, 'bandpass', 0.04); },
    smack: e => { const b = e.big ? 1.5 : 1; hiss(2600, 300, 0.07 * b, 1.3, 'bandpass'); tone('square', 190, 60, 0.09 * b, 0.6); hiss(5200, 2600, 0.14, 0.25, 'highpass', 0.05); },
    coffee: () => { hiss(900, 2600, 0.35, 0.5, 'bandpass'); [523, 659, 784, 1047].forEach((n, i) => tone('square', n, n, 0.1, 0.22, 0.3 + i * 0.07)); },
    cowland: () => { hiss(900, 60, 0.7, 1.4); tone('square', 110, 28, 0.6, 0.8); tone('triangle', 1250, 1180, 0.5, 0.35, 0.1); tone('triangle', 1250, 1180, 0.5, 0.25, 0.35); },
    chalk: () => { for (let i = 0; i < 3; i++) hiss(4200, 3000, 0.05, 0.35, 'bandpass', i * 0.09); }, whistle: () => tone('sine', 1900, 320, 0.95, 0.45),
    slam: () => { hiss(1200, 60, 0.4, 1.3); tone('square', 120, 30, 0.35, 0.8); },
    dawn: () => { hiss(5000, 900, 0.8, 0.8); [392, 523, 784].forEach(n => tone('sawtooth', n, n * 1.01, 0.8, 0.3)); },
    reveal: () => tone('sawtooth', 900, 200, 0.18, 0.4),
    rune: () => tone('triangle', 900, 450, 0.3, 0.4), jump: () => hiss(700, 1400, 0.09, 0.2, 'bandpass'), roll: () => hiss(500, 900, 0.18, 0.35, 'bandpass'),
    land: () => hiss(400, 120, 0.08, 0.4), thud: () => { hiss(500, 60, 0.2, 0.9); tone('square', 80, 35, 0.16, 0.5); }, empty: () => tone('square', 130, 100, 0.1, 0.25),
    fight: () => { tone('square', 220, 440, 0.12, 0.4); tone('square', 330, 660, 0.3, 0.4, 0.12); },
    finish: () => { tone('square', 440, 55, 0.6, 0.5); hiss(3000, 80, 0.6, 0.8); for (const w of [0.9, 1.7]) { tone('triangle', 98, 92, 1.1, 1, w); tone('sine', 196, 190, 0.9, 0.5, w); tone('square', 49, 46, 0.8, 0.3, w); } },
    finisher: () => { tone('sawtooth', 55, 220, 0.8, 0.6); hiss(200, 2400, 0.7, 0.5); },
    freeze: () => { for (let i = 0; i < 7; i++) tone('triangle', 1400 + i * 170, 2400 + i * 90, 0.12, 0.25, i * 0.07); hiss(6000, 2500, 0.6, 0.3, 'highpass'); },
    shatter: () => { hiss(7000, 600, 0.5, 1.1, 'bandpass'); for (let i = 0; i < 9; i++) tone('triangle', 3000 - i * 210, 900, 0.14, 0.3, i * 0.035); tone('square', 160, 30, 0.5, 0.8); },
    slash: () => { hiss(6000, 900, 0.1, 0.8, 'bandpass'); tone('sawtooth', 1900, 300, 0.08, 0.25); },
    sheath: () => { tone('triangle', 2600, 3200, 0.5, 0.5); tone('triangle', 3900, 4100, 0.4, 0.25, 0.02); },
    flame: () => { hiss(400, 1800, 1, 1); tone('sawtooth', 60, 90, 1.1, 0.4); },
    grow: () => { for (let i = 0; i < 8; i++) { tone('square', 70 + i * 14, 50, 0.08, 0.4, i * 0.1); hiss(900, 300, 0.07, 0.5, 'bandpass', i * 0.1 + 0.04); } },
    soul: () => { tone('sine', 300, 1100, 1.1, 0.5); tone('sine', 310, 1060, 1.1, 0.4); tone('triangle', 900, 260, 0.9, 0.2, 0.3); },
    portal: () => { tone('sawtooth', 42, 70, 1.2, 0.7); tone('sine', 620, 140, 1.1, 0.4); hiss(300, 900, 1, 0.5); },
    snap: () => { tone('square', 300, 30, 0.25, 0.8); hiss(1500, 60, 0.3, 1.2); },
    ko: () => { tone('square', 440, 55, 0.9, 0.5); tone('sawtooth', 220, 27, 1.1, 0.5); hiss(3000, 80, 0.9, 0.8); },
    pick: () => tone('square', 520, 660, 0.06, 0.25), go: () => { tone('square', 392, 392, 0.1, 0.3); tone('square', 587, 587, 0.22, 0.3, 0.1); }
  };
  // What should be playing right now: called with every picture.
  function band() {
    if (pick.sound) { Music.set(null, 0); return; }
    if (screen !== 'fight') { Music.set('menu', 0.85); return; }
    const p = game.phase, last = game.wins[0] === 1 && game.wins[1] === 1;
    if (p === 'over') { Music.set(game.wins[mine] > game.wins[1 - mine] || shared() ? 'win' : 'lose', 1); return; }
    Music.set(Stage.now.id, paused ? 0.25 : p === 'finisher' ? 0.12 : p === 'finish' || p === 'ko' ? 0.3 : 1, last);
  }
  const SOUND = ['MUSIC AND SOUND', 'SOUND ONLY', 'SILENT'];
  const cycleSound = () => { pick.sound = (pick.sound + 1) % 3; if (out) out.gain.value = pick.sound === 2 ? 0 : 0.35; sfx('pick'); save(); };
  // a small button: a note and a speaker, dark when off
  function soundButton(x, y) {
    plate(x, y, 30, 22, '', cycleSound); const dot = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x) + a, y + b, w, h); };
    const n = pick.sound ? '#6b5c72' : '#ffc861', s = pick.sound === 2 ? '#6b5c72' : '#ffe9c4';
    dot(n, 6, 13, 3, 3); dot(n, 8, 6, 1, 9); dot(n, 8, 5, 5, 2); dot(n, 12, 5, 1, 9); dot(n, 10, 12, 3, 3);
    dot(s, 17, 9, 2, 4); dot(s, 19, 8, 1, 6); dot(s, 20, 7, 1, 8); dot(s, 21, 6, 1, 10); if (pick.sound < 2) { dot(s, 23, 9, 1, 4); dot(s, 25, 7, 1, 8); }
  }
  const sfx = (n, e) => { if (ac && SFX[n]) SFX[n](e || {}); };

  // ------------------------------------------------------------------ input
  const keys = new Set(); let latch = [0, 0], touch = 0, touchUsed = matchMedia('(pointer: coarse)').matches;
  const K1 = { KeyA: I.L, KeyD: I.R, KeyW: I.U, KeyS: I.D, KeyJ: I.LIGHT, KeyK: I.HEAVY, KeyL: I.BLOCK, KeyU: I.S1, KeyI: I.S2, KeyO: I.S3, KeyP: I.ULT };
  const K2 = { ArrowLeft: I.L, ArrowRight: I.R, ArrowUp: I.U, ArrowDown: I.D, Numpad1: I.LIGHT, Numpad2: I.HEAVY, Numpad3: I.BLOCK, Numpad4: I.S1, Numpad5: I.S2, Numpad6: I.S3, Numpad0: I.ULT };
  const mask = map => { let m = 0; for (const k in map) if (keys.has(k)) m |= map[k]; return m; };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (screen === 'link') { if (e.code === 'Escape') { e.preventDefault(); toMenu(); } return; }      // the online screen is typed into
    if (e.target && /^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) return;
    const used = K1[e.code] || K2[e.code] || ['Enter', 'Space', 'Escape', 'KeyM'].includes(e.code);
    if (used) e.preventDefault();
    if (e.repeat) return;
    wake(); keys.add(e.code); latch[0] |= K1[e.code] || 0; latch[1] |= K2[e.code] || 0;
    if (used) { touchUsed = false; showPad(); }
    menuKey(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  const letGo = () => { keys.clear(); touch = 0; latch = [0, 0]; fingers.clear(); paintPad(); if (screen === 'fight' && game && game.phase !== 'over') hold(true); };
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (ac) ac.suspend().catch(() => {}); } else if (ac) ac.resume().catch(() => {}); });

  // On-screen buttons. Fingers may slide from one button to the next.
  const BTN = [['S1', I.S1, 'skill', 0], ['S2', I.S2, 'skill', 1], ['S3', I.S3, 'skill', 2], ['ULT', I.ULT, 'ult', 3], ['BLOCK', I.BLOCK, ''], ['LIGHT', I.LIGHT, ''], ['HEAVY', I.HEAVY, '']];
  const acts = $('acts'), stick = $('stick'), nub = $('nub'), fingers = new Map(), els = [];
  for (const [label, bit, cls, skill] of BTN) {
    const d = document.createElement('div'), c = document.createElement('canvas');
    d.className = 'b ' + cls; d.appendChild(c); acts.appendChild(d);
    els.push({ d, c, bit, skill, label });
  }
  function label(el, str) {
    if (el.text === str) return; el.text = str;
    const k = 2; el.c.width = Stage.width(str) + 4; el.c.height = 12; el.c.style.width = el.c.width * k * 0.85 + 'px';
    text(el.c.getContext('2d'), str, 2, 2, '#ffe9c4');
  }
  function paintPad() {
    for (const e of els) e.d.classList.toggle('down', !!(touch & e.bit));
    const x = touch & I.R ? 1 : touch & I.L ? -1 : 0, y = touch & I.D ? 1 : touch & I.U ? -1 : 0;
    nub.style.transform = `translate(${x * 62}%,${y * 62}%)`;
  }
  function bitsAt(x, y, wasStick) {
    const s = stick.getBoundingClientRect(), cx = s.left + s.width / 2, cy = s.top + s.height / 2;
    if (wasStick || (x < innerWidth * 0.45 && Math.hypot(x - cx, y - cy) < s.width * 0.85)) {
      const dx = (x - cx) / s.width, dy = (y - cy) / s.width; let b = 0;
      if (Math.hypot(dx, dy) > 0.13) { if (Math.abs(dx) > Math.abs(dy) * 0.45) b |= dx > 0 ? I.R : I.L; if (Math.abs(dy) > Math.abs(dx) * 0.7) b |= dy > 0 ? I.D : I.U; }
      return { stick: true, b };
    }
    for (const e of els) { const r = e.d.getBoundingClientRect(); if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) return { stick: false, b: e.bit }; }
    return { stick: false, b: 0 };
  }
  function finger(e, down) {
    const prev = fingers.get(e.pointerId); if (!down && !prev) return;
    e.preventDefault();
    fingers.set(e.pointerId, bitsAt(e.clientX, e.clientY, prev && prev.stick));
    let m = 0; for (const f of fingers.values()) m |= f.b;
    latch[0] |= m & ~touch; touch = m; paintPad();
  }
  const lift = e => { fingers.delete(e.pointerId); let m = 0; for (const f of fingers.values()) m |= f.b; touch = m; paintPad(); };
  pad.addEventListener('pointerdown', e => {
    wake();
    if (paused || screen !== 'fight' || game.phase === 'over' || !bitsAt(e.clientX, e.clientY).b && !bitsAt(e.clientX, e.clientY).stick) { tapAt(e); return; }
    finger(e, true);
  });
  pad.addEventListener('pointermove', e => finger(e, false));
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, lift);
  addEventListener('contextmenu', e => e.preventDefault());
  function showPad() {
    const on = screen === 'fight' && touchUsed;
    pad.classList.toggle('on', on); tip.classList.toggle('hide', on);
  }

  // ------------------------------------------------------------------ menus
  let screen = 'select', paused = false, regions = [], game = null, brains = null;
  let fight = null, mine = 0, waiting = 0, cued = -1;      // fight: the two-phone session, if any; mine: which fighter is ours
  const shared = () => !brains && !fight, hold = v => { if (paused === v) return; paused = v; if (fight) lobby.pause(v); };
  const CPU = ['easy', 'normal', 'hard', 'brutal'], TWO = CPU.length, NEAR = TWO + 1, FOES = CPU.map(l => 'CPU ' + l.toUpperCase()).concat('PLAYER 2', window.Link ? 'ONLINE' : []);
  const pick = { me: 'paul', foe: 'dean', mode: 0, arena: 'random', sound: 0 }, ARENAS = ['random', ...Stage.arenas.map(a => a.id)];
  try { Object.assign(pick, JSON.parse(localStorage.getItem('univ-brawl') || '{}')); if (!pick.levels) pick.mode = 0; pick.levels = 4; } catch (e) { /* storage off */ }
  if (!CLASSES[pick.me]) pick.me = 'paul'; if (!CLASSES[pick.foe]) pick.foe = 'dean'; if (!FOES[pick.mode]) pick.mode = 0; if (!ARENAS.includes(pick.arena)) pick.arena = 'random'; if (!SOUND[pick.sound]) pick.sound = 0;
  // The arena is only for show, so it stays out of the fight rules; two phones will just have to agree on its name.
  const surprise = () => { const o = Stage.arenas.filter(a => a !== Stage.now); Stage.set(o[Math.floor(Math.random() * o.length)].id); };
  const cycleArena = d => { pick.arena = ARENAS[(ARENAS.indexOf(pick.arena) + d + ARENAS.length) % ARENAS.length]; if (pick.arena !== 'random') Stage.set(pick.arena); sfx('pick'); save(); if (lobby) lobby.tell(); };
  if (pick.arena !== 'random') Stage.set(pick.arena);

  const cycle = (k, d) => { pick[k] = CLASS_IDS[(CLASS_IDS.indexOf(pick[k]) + d + CLASS_IDS.length) % CLASS_IDS.length]; sfx('pick'); save(); if (k === 'me' && lobby) lobby.cls = pick.me; };
  const cycleMode = d => { pick.mode = (pick.mode + d + FOES.length) % FOES.length; sfx('pick'); save(); };
  const save = () => { try { localStorage.setItem('univ-brawl', JSON.stringify(pick)); } catch (e) { /* storage off */ } };
  // Two phones: the lobby tells us when to begin, when the other side changes something, and when it is over.
  const lobby = window.Link ? Net.Lobby(Link, {
    begin(session, classes, arena) { fresh(session.state, arena); fight = session; mine = session.side; brains = null; if (document.hidden) hold(true); },
    changed() { if (lobby.phase === 'room' && screen === 'link') { lobby.cls = pick.me; screen = 'select'; sfx('go'); } if (inRoom() && lobby.side && lobby.arena && lobby.arena !== 'random') Stage.set(lobby.arena); },
    over(why) { fight = null; mine = 0; game = null; paused = false; screen = why ? 'link' : 'select'; showPad(); }, name: () => Online.name,
    room() { fight = null; mine = 0; game = null; paused = false; screen = 'select'; showPad(); }, arena: () => pick.arena, choose: () => { if (pick.arena === 'random') surprise(); else Stage.set(pick.arena); return Stage.now.id; }
  }) : null;
  const inRoom = () => !!lobby && lobby.phase === 'room';
  if (lobby) Online.init({ lobby, sfx, back: () => toMenu(), cls: () => pick.me });
  const again = () => { if (fight) { lobby.toggle(); sfx('pick'); } else start(); };
  const classes = () => { if (fight) { lobby.room(); fight = null; mine = 0; game = null; screen = 'select'; sfx('pick'); showPad(); } else toMenu(); };
  // The phone's Back button. False means there is nowhere left to go back to.
  window.goBack = () => { if (screen === 'fight' && game.phase !== 'over') hold(!paused); else if (screen === 'select' && !inRoom()) return false; else toMenu(); return true; };
  let reported = false;
  function fresh(g, arena) {
    reported = false; game = g; waiting = 0; cued = -1; parts.length = 0; pops.length = 0; VFX.clear(); ghost = [1, 1]; shake = 0; trails = [[], []];
    Stage.set(arena); screen = 'fight'; paused = false; latch = [0, 0]; cam = STAGE / 2; sfx('go'); showPad();
  }
  function start() {
    if (inRoom()) { lobby.toggle(); sfx('pick'); return; }
    if (pick.mode === NEAR) { lobby.open(); screen = 'link'; sfx('pick'); return; }
    if (pick.arena === 'random') surprise(); else Stage.set(pick.arena);
    fresh(Sim.create(pick.me, pick.foe), Stage.now.id);
    const seed = Date.now() >>> 0;
    brains = pick.mode === TWO ? null : Sim.brain(seed, CPU[pick.mode]); if (brains) game.f[1].power = Sim.LEVELS[brains.level].power;
  }
  function toMenu() { if (lobby && lobby.phase !== 'off') lobby.leave(); screen = 'select'; game = null; paused = false; sfx('pick'); showPad(); }
  function menuKey(c) {
    if (c === 'KeyM') { cycleSound(); return; }
    if (screen === 'select') {
      if (c === 'KeyA') cycle('me', -1); if (c === 'KeyD') cycle('me', 1);
      if (c === 'ArrowLeft') cycle('foe', -1); if (c === 'ArrowRight') cycle('foe', 1);
      if (c === 'KeyW') cycleArena(-1); if (c === 'KeyS') cycleArena(1);
      if (c === 'ArrowUp') cycleMode(-1); if (c === 'ArrowDown') cycleMode(1);
      if (c === 'Enter' || c === 'Space') start();
    } else if (screen === 'link') { if (c === 'Escape') toMenu(); } else if (game.phase === 'over') { if (c === 'Enter' || c === 'Space') again(); if (c === 'Escape') toMenu(); }
    else if (paused) { if (c === 'Enter' || c === 'Space') hold(false); if (c === 'Escape') toMenu(); }
    else if (c === 'Escape') hold(true);
  }
  function tapAt(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
    for (let i = regions.length - 1; i >= 0; i--) { const q = regions[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { q.fn(); return; } }
  }
  cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touchUsed = true; wake(); tapAt(e); showPad(); });

  function plate(x, y, w, h, str, fn, hot) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#140d1e'; ctx.fillRect(x - 1, y, w + 2, h); ctx.fillRect(x, y - 1, w, h + 2);
    ctx.fillStyle = hot ? '#e0a03c' : '#6b5c72'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hot ? '#8c2419' : '#332b45'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = hot ? '#d24a1e' : '#4a3f5b'; ctx.fillRect(x + 1, y + 1, w - 2, (h - 2) >> 1);
    text(ctx, str, x + w / 2, y + (h >> 1) - (hot ? 7 : 3), '#ffe9c4', { align: 'center', size: hot ? 2 : 1 });
    regions.push({ x: x - 3, y: y - 3, w: w + 6, h: h + 6, fn });
  }

  // ------------------------------------------------------------------ effects
  const parts = [], pops = []; let shake = 0, cam = STAGE / 2, ghost = [1, 1], trails = [[], []], flash = [0, 0], poor = [0, 0], whole = 0;
  const FIRE = ['#fff6c8', '#ffc861', '#ee7a2a', '#a83a1c', '#4b3040'], FROST = ['#ffffff', '#d6fbff', '#7ddcf5', '#3d8fcf'], SPARK = ['#ffffff', '#fff0a8', '#ffb03c', '#b8402f'], DUST = ['#c8b4ae', '#9a8490', '#6b5c72'], STEEL = ['#ffffff', '#cfdcec', '#8c9dbb'], GOLD = ['#ffffff', '#ffe9a0', '#e0a03c'];
  const BLOOD = ['#ffd6cc', '#ff7a6b', '#d42a3c', '#8c1730'], SUN = ['#ffffff', '#fffbe0', '#ffdf7e', '#e6a338'], WILD = ['#f6fff0', '#a5f0b4', '#5f9a3f', '#33663a'], SOUL = ['#ffffff', '#f7e6ff', '#d08bff', '#8a43d6', '#4a2186'], GLOW = ['#f4fff0', '#a8ff9e', '#3fd68a', '#168a6c'], SMOKE = ['#7d7a94', '#4f4b66', '#312e45', '#1d1b2c'], CHALK = ['#ffffff', '#f4f1e8', '#d8d4c8', '#b4afa8'], ACID = ['#ffffff', '#e4ff8a', '#c6ee3c', '#7fae1c'];
  const SUDS = ['#ffffff', '#e8f8ff', '#a8dcf4', '#5a9ccc'], GOOP = ['#ffffff', '#e4ff8a', '#7cf04a', '#2fa040'], BUNSEN = ['#ffffff', '#bfe8ff', '#4aa0ff', '#2a4ad0'], CHEM = ['#ffffff', '#fff27a', '#7cf04a', '#b04ae0', '#5a2a8a'];
  const PAINT = ['#ffffff', '#ffd23c', '#ff4a8a', '#3a8cff'], PAGES = ['#ffffff', '#f4ecd8', '#d8ccb4', '#a89c84'], HIVIS = ['#ffffff', '#fff0a0', '#ffb030', '#e0601c'], INK = ['#ffb0b0', '#ff4a5a', '#d01a2e', '#7a0a1a'];
  const CONFETTI = ['#ffd75a', '#ff5a7a', '#5ab0ff', '#7ae05a', '#ffffff', '#c07aff'].map(c => [c, c, c]);
  const LOOK = { janitor: SUDS, science: GOOP, grad: INK, dean: SUN, arts: PAINT, librarian: SOUL, engineer: HIVIS, paul: ACID };
  // each class: slash colours from tail to edge, then the two outline colours used for shields and a full ultimate
  const SLASH = { janitor: ['#3a6aa8', '#6aaee0', '#c0e8ff', '#ffffff'], science: ['#2a7a3a', '#4cc84a', '#b4f47a', '#ffffff'], grad: ['#8c1730', '#d42a3c', '#ff7a6b', '#ffffff'], dean: ['#95602a', '#e6a338', '#ffdf7e', '#ffffff'], arts: ['#8a1a5a', '#e0307a', '#ff8ac0', '#ffffff'], librarian: ['#4a2186', '#8a43d6', '#d08bff', '#ffffff'], engineer: ['#8a3a10', '#e0601c', '#ffb030', '#fff6c8'], paul: ['#7fae1c', '#c6ee3c', '#e4ff8a', '#ffffff'] };
  const confetti = (n, x, y, o) => { for (let i = 0; i < n; i++) puff(1, x, y, CONFETTI[i % CONFETTI.length], o); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function puff(n, x, y, pal, o = {}) {
    for (let i = 0; i < n && parts.length < 420; i++) {
      const a = o.dir === undefined ? rnd(0, 6.28) : o.dir + rnd(-1, 1) * (o.spread === undefined ? 0.5 : o.spread), v = rnd(o.v0 || 0.5, o.v1 || 3);
      parts.push({ x: x + rnd(-1, 1) * (o.rx || 0), y: y + rnd(-1, 1) * (o.ry || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g === undefined ? 0.12 : o.g, t: 0, life: rnd(o.l0 || 12, o.l1 || 26), s: rnd(o.s0 || 1, o.s1 || 3), pal, ring: o.ring });
    }
  }
  function happen(e) {
    sfx(e.type, e);
    if (e.type === 'hit') {
      flash[e.victim] = 4; const d = e.dir > 0 ? 0 : Math.PI, by = game.f[e.a], pal = e.ice || e.zap ? 'science' : by.cls, at = { x: e.x, face: e.dir, pal };
      const own = e.ice ? GOOP : e.fire ? (by.cls === 'janitor' ? SUDS : by.mv === 'rune' ? BUNSEN : CHEM) : null;
      if (e.big || e.ult) VFX.play('impacts/crit-hit', Object.assign({ up: e.y - 26 }, at)); else VFX.play('impacts/hit-spark', Object.assign({ up: e.y - 20 }, at));
      if (e.ice) { puff(16, e.x, e.y + 4, GOOP, { v0: 1, v1: 3.6, g: 0.16, s0: 2, s1: 4, l1: 34 }); puff(6, e.x, e.y + 10, GOOP, { ry: 8, v1: 1, g: -0.03, s0: 2, s1: 4, ring: 1, l1: 40 }); }
      if (e.chalk) { sfx('crack'); puff(26, e.x, e.y + 8, CHALK, { v1: 2.6, g: 0.01, rx: 6, ry: 8, s0: 2, s1: 6, l0: 20, l1: 50 }); }
      else if (by.cls === 'paul' && !['chalk', 'cow', 'low', 'upper', 'air'].includes(by.mv)) { sfx('smack', e); puff(e.big ? 9 : 3, e.x, e.y, STEEL, { v1: 3.4, g: 0.03, s0: 2, s1: 5, l1: 44 }); if (by.mv === 'book') pops.push({ k: 'word', s: 'SMACK!', x: e.x, y: 104, t: 0 }); }
      if (e.zap) VFX.play('lightning/zap-hit', { x: e.x, up: e.y, face: e.dir });
      if (by.mv === 'siphon') { VFX.play('shadow/life-steal', { x: by.x / P, up: 26, face: by.face, from: 0.3, life: 80, pal: 'grad', id: 'steal' + e.a }); puff(8, e.x, e.y, INK, { v1: 3, g: 0.14, s0: 2, s1: 4 }); }
      if (by.cls === 'arts' && e.ult) VFX.play('melee/claw-swipe', { x: e.x - e.dir * 24, up: 18, face: e.dir, pal: 'arts', sparks: 1 });
      if (by.cls === 'arts' && (by.mv === 'hawk' || e.ult)) for (let k = 0; k < 4; k++) puff(6, e.x, e.y, [PAINT[k], PAINT[k], PAINT[k]], { v0: 1, v1: 4.4, g: 0.16, s0: 2, s1: 5, l1: 36 });
      if (by.mv === 'reaper') { puff(2, e.x, e.y + 10, PAGES, { v1: 2.4, g: 0.03, s0: 3, s1: 5, l0: 30, l1: 60 }); pops.push({ k: 'word', s: ['REVISE', 'CITATION?', 'NO.', 'SEE ME', 'UNCLEAR'][Math.floor(rnd(0, 5))], x: e.x + rnd(-20, 20), y: e.y + 46, t: 0, c: '#ff5a5a' }); }
      if (by.cls === 'librarian' || by.mv === 'jabs' && by.cls === 'dean') puff(by.cls === 'dean' ? 6 : 3, e.x, e.y, by.cls === 'dean' ? GOLD : PAGES, { v1: 3, g: by.cls === 'dean' ? 0.1 : 0.03, s0: 2, s1: 4, l1: 40 });
      puff(e.ult ? 30 : e.big ? 12 : 6, e.x, e.y, own || (e.big || e.ult ? LOOK[game.f[e.a].cls] : SPARK), { dir: d + (e.dir > 0 ? 0.4 : -0.4), spread: 1, v0: 1, v1: e.big ? 5.5 : 3.8, s1: e.big ? 4 : 3, ring: own === SUDS ? 1 : 0 });
      if (e.ult) pops.push({ k: 'star', x: e.x, y: e.y, t: 0, r: 30, c: SLASH[e.ice ? 'science' : game.f[e.a].cls] });
      shake = Math.max(shake, e.ult ? 10 : e.big ? 5 : 2);
    } else if (e.type === 'block') { puff(5, e.x, e.y, STEEL, { v1: 3 }); const v = game.f[e.victim]; VFX.play('impacts/shield-block', { x: v.x / P - e.dir * 4, up: e.y > 60 ? e.y - 46 : 0, face: -e.dir, pal: v.cls, sparks: 1, life: 34, id: 'guard' + e.victim }); }
    else if (e.type === 'break') { VFX.play('impacts/parry', { x: e.x, up: e.y - 30, face: e.dir }); puff(16, e.x, e.y, STEEL, { v1: 5 }); pops.push({ k: 'word', s: 'GUARD BREAK', x: e.x, y: 96, t: 0 }); shake = 6; }
    else if (e.type === 'soak') { puff(10, e.x, e.y, HIVIS, { v1: 3 }); pops.push({ k: 'word', s: 'TINK!', x: e.x, y: e.y + 20, t: 0 }); }
    else if (e.type === 'quake') {
      if (e.meteor) {                                    // the falling flask lands: a chemical explosion
        VFX.play('shadow/dark-explosion', { x: e.x, up: -10, from: 0.4, life: 60, pal: 'science' });
        puff(30, e.x, 6, CHEM, { dir: 1.57, spread: 1.3, v0: 2, v1: 8, s0: 2, s1: 6, l1: 44, rx: 30 }); puff(14, e.x, 10, GOOP, { v1: 2, rx: 30, ry: 20, g: -0.05, s0: 3, s1: 7, ring: 1, l1: 60 });
        puff(16, e.x, 3, ['#ffffff', '#d8f4ff', '#94cce4'], { dir: 1.57, spread: 1.2, v0: 2, v1: 6, g: 0.2, s0: 1, s1: 2, l1: 40 });
        pops.push({ k: 'word', s: 'KA-BOOM!', x: e.x, y: 110, t: 0, big: 1 });
      } else {                                           // the bucket comes down: a wave of soapy water
        VFX.play('impacts/ground-slam', { x: e.x, pal: 'janitor', life: 80, id: 'slam' });
        puff(30, e.x, 4, SUDS, { dir: 1.57, spread: 1.4, v0: 2, v1: 7, s0: 2, s1: 5, l1: 40, rx: 34, g: 0.2 }); puff(18, e.x, 8, SUDS, { v1: 1.6, rx: 50, ry: 10, g: -0.03, s0: 3, s1: 8, ring: 1, l0: 30, l1: 70 });
        pops.push({ k: 'word', s: 'SPLOOSH!', x: e.x, y: 106, t: 0, big: 1 });
      }
      puff(26, e.x, 2, DUST, { v1: 4, rx: 50, g: 0.02, l1: 40, s1: 4 }); pops.push({ k: 'ring', x: e.x, y: 0, t: 0, c: e.meteor ? SLASH.science : SLASH.janitor }); shake = 12; whole = 3;
    }
    else if (e.type === 'blast') {
      if (e.bone) { VFX.play('impacts/crit-hit', { x: e.x, up: 14, face: 1, pal: 'librarian' }); puff(24, e.x, 20, PAGES, { v0: 1, v1: 5, g: 0.04, s0: 3, s1: 6, l0: 30, l1: 70, rx: 10, ry: 14 }); pops.push({ k: 'word', s: 'THUD!', x: e.x, y: 80, t: 0 }); }
      else { VFX.play('fire/flame-pillar', { x: e.x, from: 0.52, life: 48, height: 120, pal: 'bunsen' }); puff(12, e.x, 6, BUNSEN, { dir: 1.57, spread: 0.6, v0: 2, v1: 6, s1: 5, l1: 34, rx: 8, g: -0.04 }); }
      shake = 6;
    }
    else if (e.type === 'blink') { if (!e.dark) VFX.play('arcane/portal', { x: e.x, up: 4, pal: 'science', life: 12, width: 20, height: 36 }); puff(e.dark ? 22 : 10, e.x, e.y, e.dark ? SMOKE : GOOP, { v1: 2.4, ry: 34, rx: 10, g: -0.02, s1: e.dark ? 7 : 3 }); if (e.dark) puff(5, e.x, e.y, PAGES, { v1: 2, ry: 30, rx: 8, g: 0.03, s0: 3, s1: 4, l0: 30, l1: 50 }); else puff(6, e.x, e.y, GOOP, { ry: 30, rx: 8, v1: 1.4, g: -0.03, ring: 1, s0: 2, s1: 4, l1: 40 }); }
    else if (e.type === 'shield') { const w = game.f[e.who], jan = w && w.cls === 'janitor'; puff(26, e.x, 40, jan ? SUDS : HIVIS, { v1: 2.5, ry: 34, rx: 14, g: -0.05, ring: jan ? 1 : 0 }); }
    else if (e.type === 'thud' || e.type === 'land' || e.type === 'jump' || e.type === 'roll') puff(e.type === 'thud' ? 14 : 5, e.x, 1, DUST, { v1: 2, rx: 12, g: -0.01, l1: 24, s1: 4 });
    else if (e.type === 'burn') puff(5, e.x, e.y, SUDS, { dir: 1.57, v1: 1.4, rx: 8, ry: 16, g: -0.03, ring: 1, s0: 2, s1: 5, l1: 40 });
    else if (e.type === 'ult') { whole = 5; VFX.play('arcane/rune-circle', { x: e.x, pal: game.f[e.who].cls, life: 46, id: 'circle' + e.who }); pops.push({ k: 'word', s: CLASSES[game.f[e.who].cls].labels[3] + '!', x: e.x, y: 108, t: 0, big: 1 }); }
    else if (e.type === 'finish') { shake = 10; whole = 5; }
    else if (e.type === 'empty') poor[e.who] = 24;
    else if (e.type === 'reveal') pops.push({ k: 'word', s: 'SNEAK ATTACK', x: e.x, y: 100, t: 0 });
    else if (e.type === 'heal') {
      if (e.big) { VFX.play('arcane/rune-circle', { x: e.x, pal: 'dean', life: 40 }); puff(34, e.x, e.y, SUN, { dir: 1.57, spread: 0.4, v1: 2.2, rx: 16, ry: 30, g: -0.04, l1: 40 }); pops.push({ k: 'word', s: 'TENURED', x: e.x, y: 100, t: 0 }); }
      else { VFX.play('nature/healing-bloom', { x: e.x, from: 0.5, life: 70, pal: 'arts' }); for (let k = 0; k < 4; k++) puff(5, e.x, e.y, [PAINT[k], PAINT[k], PAINT[k]], { dir: 1.57, spread: 0.5, v1: 2.2, rx: 16, ry: 24, g: -0.04, l1: 40 }); }
    }
    else if (e.type === 'raise') { puff(20, e.x, 2, DUST, { dir: 1.57, spread: 1.2, v1: 3.5, rx: 16, s1: 4 }); shake = Math.max(shake, 3); }
    else if (e.type === 'roar') { shake = 7; }
    else if (e.type === 'sleep') { puff(24, e.x, e.y - 20, SOUL, { v1: 2, rx: 12, ry: 24, g: -0.03, l1: 44, s1: 4 }); VFX.play('arcane/rune-circle', { x: e.x, pal: 'librarian', life: 46, id: 'lull' }); }
    else if (e.type === 'cowland') { VFX.play('impacts/ground-slam', { x: e.x, pal: 'dean', life: 50, id: 'slam' }); puff(30, e.x, 2, DUST, { v1: 5, rx: 40, g: 0.04, l1: 40, s1: 5 }); pops.push({ k: 'ring', x: e.x, y: 0, t: 0 }); shake = 12; whole = 3; }
    else if (e.type === 'slam') { VFX.play('impacts/ground-slam', { x: e.x, pal: 'librarian', life: 44, id: 'slam' }); puff(14, e.x, 2, DUST, { v1: 5, rx: 36, g: 0.06, l1: 34, s1: 5 }); puff(12, e.x, 6, PAGES, { dir: 1.57, spread: 1.4, v1: 5, rx: 26, g: 0.06, s0: 3, s1: 5, l0: 30, l1: 60 }); pops.push({ k: 'ring', x: e.x, y: 0, t: 0, c: SLASH.librarian }, { k: 'word', s: 'SHHH!', x: e.x, y: 120, t: 0 }); shake = 10; }
    else if (e.type === 'dawn') { VFX.play('holy/smite', { x: e.x, from: 0.5, life: 80 }); puff(16, e.x, 4, SUN, { dir: 1.57, spread: 0.2, v0: 2, v1: 8, rx: 90, g: 0.03, l1: 40, s1: 4 }); confetti(72, e.x, 150, { rx: 80, ry: 24, dir: -1.57, spread: 0.8, v0: 0.3, v1: 1.6, g: 0.02, s0: 2, s1: 4, l0: 60, l1: 110 }); pops.push({ k: 'dawn', x: e.x, y: 0, t: 0 }, { k: 'ring', x: e.x, y: 0, t: 0, c: SLASH.dean }); shake = 11; whole = 6; }
  }

  // ------------------------------------------------------------------ one tick of the fight
  function tick() {
    if (game.phase === 'finisher' && game.fin.t !== cued) { cued = game.fin.t; trails = [[], []]; Finishers.tick(game, fx); }
    const solo = !!(fight || brains), a = mask(K1) | touch | latch[0] | Pad.bits(0) | (solo ? mask(K2) | latch[1] | Pad.bits(1) : 0); let b;
    if (fight) {
      const r = fight.advance(a); game = fight.state;
      if (r) for (const e of r.events) happen(e);
      if (!r || !r.moved) { waiting++; VFX.freeze(); return; }
      waiting = 0; latch = [0, 0];
    } else {
      if (brains) b = Sim.think(game, 1, brains); else b = mask(K2) | latch[1] | Pad.bits(1);
      latch = [0, 0];
      Sim.step(game, a, b);
      for (const e of game.events) happen(e);
    }
    if (fight && mine === 0 && game.phase === 'over' && !reported) { reported = true; const w = game.wins[0] > game.wins[1] ? 0 : 1, names = [Online.name, lobby.foe.name || 'GUEST']; Board.report({ winner: names[w], loser: names[1 - w], wcls: game.f[w].cls, lcls: game.f[1 - w].cls, arena: Stage.now.id }); }
    if (game.phase === 'finish' && frame % 5 === 0) { const v = game.f[1 - game.winner]; if (v.st === 'daze') puff(1, v.x / P, 84, GOLD, { rx: 12, ry: 3, v1: 0.6, g: -0.01 }); }
    if (!game.hitstop) game.proj.forEach(flying); else VFX.freeze();
    game.f.forEach((f, i) => {
      const r = f.hp / CLASSES[f.cls].hp;
      if (f.st !== 'hit' && f.st !== 'launch' && f.st !== 'pull') ghost[i] = Math.max(r, ghost[i] - 0.008);
      if (r > ghost[i]) ghost[i] = r;
      if (flash[i]) flash[i]--; if (poor[i]) poor[i]--;
      ambient(f, i);
    });
  }
  function flying(p) {
    if (p.k === 'frost' && frame % 2 === 0) puff(1, p.x / P - p.d * 6, p.y / P - 3, GOOP, { v1: 0.6, g: 0.1, s0: 1, s1: 3, l1: 24 });
    if (p.k === 'chalk') { if (p.t === 1) sfx('toss'); puff(1, p.x / P - p.d * 8, p.y / P, CHALK, { v1: 0.5, g: 0.02, l1: 30 }); }
    if (p.k === 'cow' && !p.land && frame & 1) puff(1, p.x / P - p.d * 24, p.y / P + 26, DUST, { v1: 0.8, ry: 12, g: 0.01, s1: 4 });
    if (p.k === 'meteor' && p.t > 8 && p.t < 46 && frame % 2 === 0) puff(1, p.x / P, 170 - 160 * Math.pow((p.t - 8) / 38, 2) + 6, GOOP, { v1: 0.8, g: -0.04, ring: 1, s0: 2, s1: 4, l1: 30 });
  }
  function ambient(f, i) {
    if (game.hitstop || game.fin) return;
    const x = f.x / P, y = f.y / P, m = f.st === 'attack' && Sim.moveOf(f), on = m && f.t >= m.start && f.t < m.start + m.active;
    const w = m ? Sprites.weapon(f, frame) : null, pt = p => [x + f.face * p[0], y + p[1]];
    if (m && m.box && (!m.multi || f.mv === 'reaper') && !m.low && !m.zap && f.mv !== 'siphon' && f.t >= m.start - 4 && f.t < m.start + m.active + 3) { trails[i].push([pt(w.hilt), pt(w.tip)]); if (trails[i].length > 6) trails[i].shift(); }
    else if (f.mv === 'skyfall' && f.t > 12 && f.t < 46) { trails[i].push([pt(w.hilt), pt(w.tip)]); if (trails[i].length > 7) trails[i].shift(); puff(2, ...pt(w.tip), SUDS, { v1: 1.5, g: 0.1, ring: frame & 1 }); }
    else if (trails[i].length) trails[i].shift();
    if (f.shield > 0 && f.cls !== 'janitor') VFX.hold('shield' + i, 'holy/divine-shield', { x, up: y + 20, face: f.face, pal: f.cls, radius: 42 });
    if (f.shield > 0 && f.cls === 'janitor' && frame % 6 === 0) puff(1, x + rnd(-24, 24), 1, SUDS, { dir: 1.57, spread: 0.3, v1: 0.8, g: -0.02, ring: 1, s0: 2, s1: 4, l1: 40 });
    if (f.bloom > 0 && frame % 9 === 0) puff(1, x, y + 40, PAINT, { rx: 16, ry: 20, v1: 0.6, g: -0.02, l1: 40, s0: 2, s1: 3 });
    if (f.mv === 'beam' && on) { VFX.hold('beam' + i, 'arcane/arcane-beam', { x: x + f.face * 23, up: y + 32, face: f.face, pal: 'laser' }); if (frame % 2 === 0) puff(1, x + f.face * rnd(40, 170), y + 32, HIVIS, { v1: 1.6, g: 0.1, s1: 2, l1: 16 }); }
    if (f.mv === 'reaper' && m && f.t === m.start) VFX.play('melee/dagger-flurry', { x: x + f.face * 6, up: 22, face: f.face, pal: 'grad', sparks: 1, id: 'flurry' + i });
    if (f.mv === 'reaper' && on && frame % 4 === 0) puff(1, x + f.face * rnd(0, 40), y + rnd(30, 70), PAGES, { v1: 2.4, g: 0.02, s0: 3, s1: 5, l0: 30, l1: 60 });
    if (f.mv === 'breath' && m) {                       // the spray bottle: a mist of suds and bubbles
      const h = pt(w.off), nx = h[0] + f.face * 10, ny = h[1] + 4;
      if (on) { puff(4, nx, ny, SUDS, { dir: f.face > 0 ? 0.05 : Math.PI - 0.05, spread: 0.32, v0: 2.6, v1: 5.8, g: 0.02, l0: 16, l1: 30, s0: 2, s1: 4 }); puff(2, nx, ny, SUDS, { dir: f.face > 0 ? 0.08 : Math.PI - 0.08, spread: 0.45, v0: 1.6, v1: 4.2, g: -0.02, l0: 28, l1: 48, s0: 4, s1: 10, ring: 1 }); }
      else if (f.t < m.start && f.t > m.start - 4) puff(1, nx, ny, SUDS, { v1: 1, g: -0.04, ring: 1, s0: 2, s1: 3 });
    }
    if (m && m.skill && f.t < m.start && f.cls !== 'janitor' && f.mv !== 'cow' && f.mv !== 'book' && f.mv !== 'chalk' && f.mv !== 'coffee') { const p = ['frost', 'skull', 'glyphs', 'siphon', 'beam', 'sleep'].includes(f.mv) ? pt(w.off) : pt(w.tip); puff(2, p[0], p[1], f.mv === 'rune' ? BUNSEN : m.sleep ? SOUL : LOOK[f.cls], { v1: 1.4, g: -0.03 }); }
    if (f.mv === 'upper' && f.cls === 'science' && on) puff(4, x + f.face * rnd(10, 46), rnd(2, 70), GOOP, { v1: 2, ring: frame & 1 });
    if (f.hide && frame % 6 === 0) puff(1, x, y + rnd(8, 60), SMOKE, { rx: 12, v1: 0.5, g: -0.02, s1: 5 });
    if (f.mv === 'jabs' && on) { puff(2, ...pt(w.tip), SPARK, { v1: 2.4, g: 0.1 }); if (frame % 3 === 0) puff(1, ...pt(w.tip), GOLD, { v1: 1.4, s0: 2, s1: 3 }); }
    if (f.mv === 'siphon' && on) puff(4, x + f.face * rnd(20, 104), y + 50, INK, { dir: f.face > 0 ? Math.PI : 0, spread: 0.2, v0: 1, v1: 4, ry: 12, g: 0 });
    if (f.slow && frame % 5 === 0) puff(1, x, y + rnd(10, 70), game.f[1 - i].cls === 'paul' ? CHALK : GOOP, { rx: 10, v1: 0.6, g: 0.08 });
    if (f.burn && frame % 4 === 0) puff(1, x, y + rnd(20, 70), SUDS, { rx: 10, v1: 0.6, g: -0.04, ring: 1, s0: 2, s1: 5, l1: 36 });
    if (f.ult >= MAX && frame % 4 === 0) puff(1, x, y + 4, LOOK[f.cls], { rx: 14, dir: 1.57, spread: 0.1, v0: 0.6, v1: 1.6, g: -0.02, l1: 34, s1: 2 });
  }

  // ------------------------------------------------------------------ drawing
  const quad = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.fill(); };
  function ellipse(x, y, rx, ry, col, skip) { ctx.fillStyle = col; const n = Math.ceil(rx * 3); for (let i = 0; i < n; i++) { if (skip && (i + (frame >> 2)) % skip === 0) continue; const a = i / n * 6.283; ctx.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 2, 1); } }
  function shadow(x, y) { const w = Math.round(44 - Math.min(26, y * 0.2)); ctx.fillStyle = '#1c132699'; ctx.fillRect(Math.round(x - w / 2), GROUND - 2, w, 4); ctx.fillRect(Math.round(x - w / 2 + 4), GROUND - 3, w - 8, 6); }
  function bolt(x0, x1, y) {
    for (const [w, c] of [[5, '#2373b5'], [3, '#7ddcf5'], [1, '#ffffff']]) {
      ctx.fillStyle = c; let s = (frame >> 1) * 7919, yy = 0;
      const n = Math.abs(x1 - x0), d = Math.sign(x1 - x0);
      for (let i = 0; i < n; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; yy = Math.max(-6, Math.min(6, yy + ((s >> 8) % 7) - 3)); ctx.fillRect(Math.round(x0 + i * d - (d < 0 ? 4 : 0)), Math.round(y + yy - w / 2), 5, w); }
    }
  }
  function spikes(x, face, k) {
    [[14, 44, 9], [26, 84, 13], [42, 58, 10]].forEach(([dx, h, w]) => {
      const hh = h * k, X = Math.round(x + face * dx);
      quad([X - w, GROUND], [X + face * 5, GROUND - hh], [X + face * 5, GROUND - hh], [X + w, GROUND], '#2373b5');
      quad([X - w + 3, GROUND], [X + face * 5, GROUND - hh + 3], [X + face * 5, GROUND - hh + 3], [X + w - 3, GROUND], '#52c5ea');
      quad([X + face * 2 - 2, GROUND], [X + face * 5, GROUND - hh + 8], [X + face * 5, GROUND - hh + 8], [X + face * 2 + 2, GROUND], '#d6fbff');
    });
  }

  function world(s, ox) {
    const X = v => v - ox, Y = v => GROUND - v;
    VFX.draw(ctx, ox, VW, 'back');
    if (s.fin) Finishers.draw(s, Object.assign(fx, { X, frame })); else fighters(s, ox, X, Y);
    VFX.draw(ctx, ox, VW, 'front'); sparks(X, Y);
  }
  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  // a round flask of green goo, spinning; x,y = centre on screen
  function goo(x, y, a, k = 1) {
    const ca = Math.cos(a), sa = Math.sin(a), q = (u, v) => [x + (u * ca - v * sa) * k, y + (u * sa + v * ca) * k];
    for (const [r, c] of [[6.5, '#1a1420'], [5.5, '#94cce4'], [4.5, '#d8f4ff']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(...q(0, 2), r * k, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = '#1a1420'; ctx.beginPath(); ctx.moveTo(...q(-3, -6)); ctx.lineTo(...q(3, -6)); ctx.lineTo(...q(3, 0)); ctx.lineTo(...q(-3, 0)); ctx.fill();
    ctx.fillStyle = '#d8f4ff'; ctx.beginPath(); ctx.moveTo(...q(-2, -5)); ctx.lineTo(...q(2, -5)); ctx.lineTo(...q(2, 0)); ctx.lineTo(...q(-2, 0)); ctx.fill();
    ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.moveTo(...q(-2.4, -8)); ctx.lineTo(...q(2.4, -8)); ctx.lineTo(...q(2, -5)); ctx.lineTo(...q(-2, -5)); ctx.fill();
    ctx.fillStyle = '#3cb840'; ctx.beginPath(); ctx.arc(...q(0, 3), 3.6 * k, 0, 6.283); ctx.fill(); ctx.fillStyle = '#8cf060'; ctx.beginPath(); ctx.arc(...q(-0.6, 2.4), 2.4 * k, 0, 6.283); ctx.fill();
    rect(...q(-2.5, 0), 1, 1, '#ffffff');
  }
  // the yellow "CAUTION WET FLOOR" A-frame sign
  function wetSign(x, face) {
    const X = Math.round(x), G = GROUND, d = face;
    quad([X - 9, G], [X - 4, G - 30], [X + 4, G - 30], [X + 9, G], '#1a1420');
    quad([X - 8, G - 1], [X - 3, G - 29], [X + 3, G - 29], [X + 8, G - 1], '#ffd23c');
    quad([X + d * 3, G - 29], [X + d * 4, G - 29], [X + d * 9, G - 1], [X + d * 8, G - 1], '#c89614');
    rect(X - 4, G - 25, 8, 1, '#1a1420'); rect(X - 6, G - 6, 12, 1, '#1a1420');
    quad([X, G - 22], [X - 4, G - 15], [X + 4, G - 15], [X, G - 22], '#1a1420'); rect(X, G - 20, 1, 3, '#ffd23c'); rect(X, G - 16, 1, 1, '#ffd23c');
    rect(X - 4, G - 12, 2, 1, '#1a1420'); rect(X - 1, G - 12, 2, 1, '#1a1420'); rect(X + 2, G - 12, 2, 1, '#1a1420'); rect(X - 3, G - 10, 6, 1, '#1a1420');
  }
  // a Bunsen burner set in the floor
  function bunsen(x, armed, t) {
    const X = Math.round(x), G = GROUND;
    rect(X - 8, G - 3, 17, 4, '#1a1420'); rect(X - 7, G - 2, 15, 2, '#8c96ac'); rect(X - 7, G - 2, 15, 1, '#d2dae6');
    rect(X - 3, G - 16, 7, 14, '#1a1420'); rect(X - 2, G - 15, 5, 13, '#8c96ac'); rect(X - 2, G - 15, 2, 13, '#d2dae6'); rect(X - 2, G - 8, 5, 2, '#50566c');
    rect(X + 4, G - 5, 9, 2, '#e04646'); rect(X + 12, G - 3, 4, 2, '#e04646');
    if (armed) { const fl = 6 + (t >> 1 & 3), wv = t >> 2 & 1; quad([X - 3, G - 16], [X - 1 + wv, G - 16 - fl - 6], [X + 1 + wv, G - 16 - fl - 6], [X + 4, G - 16], '#2a4ad0'); quad([X - 2, G - 16], [X + wv, G - 16 - fl], [X + 1 + wv, G - 16 - fl], [X + 3, G - 16], '#4aa0ff'); rect(X, G - 20, 1, 3, '#bfe8ff'); }
    else rect(X, G - 17, 1, 1, t >> 3 & 1 ? '#4aa0ff' : '#2a4ad0');
  }
  function fighters(s, ox, X, Y) {
    for (const p of s.proj) {
      const x = X(p.x / P);
      if (p.k === 'rune') {
        const armed = p.t > 34, r = Math.min(20, p.t), c = armed ? (frame >> 3 & 1 ? '#7fd8ff' : '#4aa0ff') : '#2a4ad0';
        ellipse(x, GROUND, r, r * 0.3, c, armed ? 0 : 4); bunsen(x, armed, frame);
        if (armed && frame % 5 === 0) puff(1, p.x / P, 22, BUNSEN, { rx: 2, dir: 1.57, spread: 0.1, v1: 1.4, g: -0.02, s1: 2 });
      } else if (p.k === 'roots' && p.t < 27) { ellipse(x, GROUND, 22, 6, '#cc7c52', 3); if (frame % 3 === 0) puff(1, p.x / P, 1, ['#f4bc94', '#cc7c52', '#904e34'], { rx: 18, dir: 1.57, v1: 1.4 });
      } else if (p.k === 'tentacle' && p.t >= -6 && p.t < 14) { ellipse(x, GROUND, 18, 5, frame >> 2 & 1 ? '#ffd640' : '#1a1420', 3);
      } else if (p.k === 'colossus') {
        if (p.t < 90) ellipse(x, GROUND, 52, 13, '#c8a060', 3);
        Sprites.prop(ctx, 'colossus', p.t, x, GROUND, p.d, { rim: '#2a1a10' });
      } else if (p.k === 'meteor') {
        const r = 52 - p.t * 0.5; ellipse(x, GROUND, r, r * 0.26, '#7cf04a', 3); ellipse(x, GROUND, r * 0.6, r * 0.16, '#e4ff8a', 4);
        if (p.t > 8) { const k = (p.t - 8) / 38, yy = GROUND - 170 + 160 * k * k; goo(x, yy, p.t * 0.3, 2.4); }
      }
    }
    s.f.forEach((f, i) => {
      if ((f.mv === 'blink' && f.t >= 3 || f.mv === 'ambush' && f.t >= 5) && f.t < 12) return;
      const x = X(f.x / P); shadow(x, f.y / P);
      if (f.shield > 0 && f.cls === 'janitor') {                  // WET FLOOR: a soapy puddle and the sign
        const k = Math.min(1, (f.shieldT || 99) / 10); ellipse(x, GROUND, 36 * k, 5, '#8ccaf0', 0); ellipse(x, GROUND, 28 * k, 3.6, '#d8f2ff', 5);
        ctx.globalAlpha = 0.45; rect(x - 34 * k, GROUND - 2, 68 * k, 4, '#a8dcf4'); ctx.globalAlpha = 1;
      }
    });
    const order = s.f[0].st === 'attack' ? [1, 0] : [0, 1];
    for (const i of order) {
      const f = s.f[i], v = s.f[1 - i], x = X(f.x / P), y = Y(f.y / P), m = f.st === 'attack' && Sim.moveOf(f);
      if (f.cls === 'science' && f.mv === 'upper' && f.t >= m.start - 2) { const k = f.t < m.start + 6 ? (f.t - m.start + 3) / 8 : Math.max(0, 1 - (f.t - m.start - 6) / 12); if (k > 0) spikes(x, f.face, Math.min(1, k)); }
      if (f.shield > 0 && f.cls === 'janitor') wetSign(x + f.face * 30, f.face);
      const o = {};
      if (flash[i] > 1) o.white = 1; else if (f.slow) o.tint = v.cls === 'paul' ? [235, 235, 225] : [140, 240, 100]; else if (f.burn && frame >> 2 & 1) o.tint = [210, 240, 255];
      const sl = SLASH[f.cls];
      if (f.shield > 0) o.rim = sl[frame >> 2 & 1 ? 2 : 1]; else if (f.ult >= MAX && frame >> 3 & 1) o.rim = sl[0];
      if (f.hide > 0) o.alpha = i === mine || shared() ? 0.32 : 0.1;
      if (f.mv === 'ambush') { if (f.t >= 5 && f.t < 12) continue; if (f.t < 5) o.alpha = 1 - f.t * 0.18; }
      if (f.mv === 'blink') { if (f.t >= 4 && f.t < 11) continue; if (f.t >= 2 && f.t < 14) o.tint = [150, 255, 120]; }
      if (f.st === 'roll' && f.t < 18) o.alpha = Math.min(o.alpha || 1, 0.75);
      const jx = (f.st === 'hit' && s.hitstop > 0) ? (s.hitstop & 2 ? 2 : -2) : 0;
      Sprites.draw(ctx, f, x + jx, y, frame, o);
      if (f.mv === 'cow' && m && f.t > 4 && f.t < m.start) {                   // up from behind him, then overhead
        const k = Math.min(1, (f.t - 4) / 13), q = k * k * (3 - 2 * k), back = f.t > m.start - 8 ? (f.t - m.start + 8) : 0;
        Sprites.prop(ctx, 'cow', f.t, x - f.face * ((1 - q) * 30 + back), y - 4 - q * 70 + (f.t >> 2 & 1), f.face, { rot: -back * 0.03 });
      }
      const tr = trails[i], cols = sl;
      for (let k = 1; k < tr.length; k++) {
        const a = tr[k - 1], b = tr[k], S = p => [X(p[0]), Y(p[1])], t = k / tr.length;
        const inr = (p, n) => [p[0][0] + (p[1][0] - p[0][0]) * n, p[0][1] + (p[1][1] - p[0][1]) * n], n = 1 - t * 0.55;
        ctx.globalAlpha = 0.45 + t * 0.5; quad(S(inr(a, n)), S(a[1]), S(b[1]), S(inr(b, n)), cols[Math.min(3, Math.floor(t * 4))]); ctx.globalAlpha = 1;
      }
      if (m && m.zap && f.t >= m.start && f.t < m.start + m.active) bolt(x + f.face * 64, x + f.face * 124, y - 62);
      if (f.mv === 'beam' && m && f.t >= m.start - 8 && f.t < m.start) for (const [w, c] of [[9, '#8c1020'], [6, '#ff3a3a'], [3, '#fff0f0']]) rect(x + f.face * 41 - w / 2, y - 56 - w / 2, w, w, c);
      if (f.mv === 'beam' && m && f.t >= m.start && f.t < m.start + m.active) { const x0 = x + f.face * 41, len = 132 + (frame & 3); for (const [w, c] of [[5, '#c01a2a'], [3, '#ff4a4a'], [1, '#ffe8e8']]) rect(f.face > 0 ? x0 : x0 - len, y - 56 - (w >> 1), len, w, c); }
      if (f.mv === 'siphon' && m && f.t >= m.start && f.t < m.start + m.active + 6) {   // red ink pulled back along a wavy line
        for (let k = 0; k < 3; k++) for (let q = 24; q < 104; q += 4) rect(x + f.face * q - 2, y - 50 + Math.sin(q * 0.09 + k * 2.1 + frame * 0.5) * (12 - q * 0.06), 4, 3 - (k >> 1), ['#7a0a1a', '#d01a2e', '#ff4a5a'][k]);
        ellipse(x + f.face * 104, y - 50, 7, 9, '#ff4a5a', 4); Stage.text(ctx, '?', x + f.face * 104, y - 56, '#ff4a5a', { align: 'center' });
      }
      if (f.ward > 0) { const a = frame * 0.09; for (let k = 0; k < 6; k++) { const q = a + k * 1.047, gx = Math.round(x + Math.cos(q) * 26), gy = Math.round(y - 42 + Math.sin(q) * 34); rect(gx - 3, gy - 3, 7, 7, '#1a1420'); rect(gx - 2, gy - 2, 5, 5, k & 1 ? '#ffd640' : '#d2dae6'); rect(gx - 1, gy - 1, 2, 2, '#50566c'); } }
      if (f.bloom > 0) for (let k = 0; k < 3; k++) {                     // music notes drifting up
        const u = (frame + k * 22) % 66, nx = Math.round(x + Math.sin(u * 0.12 + k * 2) * 14 + (k - 1) * 10), ny = Math.round(y - 50 - u * 0.7), c = ['#ff4a8a', '#ffd23c', '#3a8cff'][k];
        ctx.globalAlpha = u > 50 ? (66 - u) / 16 : 1; rect(nx - 2, ny + 2, 6, 5, '#1a1420'); rect(nx + 2, ny - 7, 3, 12, '#1a1420'); rect(nx + 3, ny - 8, 5, 4, '#1a1420'); rect(nx - 1, ny + 3, 4, 3, c); rect(nx + 3, ny - 6, 1, 10, c); rect(nx + 4, ny - 7, 3, 2, c); rect(nx - 1, ny + 3, 1, 1, '#ffffff'); ctx.globalAlpha = 1;
      }
      if (f.st === 'sleep') for (let k = 0; k < 3; k++) { const u = (frame + k * 20) % 60; ctx.globalAlpha = u > 45 ? (60 - u) / 15 : 1; Stage.text(ctx, 'Z', x + f.face * 14 + u * 0.35 + Math.sin(u * 0.15) * 4, y - 84 - u * 0.5, u & 8 ? '#f7e6ff' : '#d08bff', { size: u > 25 ? 2 : 1 }); ctx.globalAlpha = 1; }
      const reel = v.st === 'pull' && f.cls === 'janitor';
      if (f.mv === 'chain' && ((f.t >= m.start && f.t < m.start + m.active) || reel)) {   // MOP HOOK: a spare mop shoots out on a telescoping handle
        const x0 = x + f.face * 30, x1 = reel ? X(v.x / P) : x + f.face * (30 + (f.t - m.start) * 11), n = Math.abs(x1 - x0), yy = y - 52;
        rect(Math.min(x0, x1), yy - 1, n, 5, '#1a1420'); rect(Math.min(x0, x1), yy, n, 3, '#8c96ac'); rect(Math.min(x0, x1), yy, n, 1, '#e8eef6');
        for (let k = 18; k < n; k += 18) { rect(x0 + f.face * k - 2, yy - 2, 4, 7, '#1a1420'); rect(x0 + f.face * k - 1, yy - 1, 2, 5, '#3a6ae0'); }
        const X1 = Math.round(x1); rect(X1 - 2, yy - 4, 5, 11, '#1a1420'); rect(X1 - 1, yy - 3, 3, 9, '#d2dae6');
        for (let k = -4; k <= 4; k++) { const sx = X1 + f.face * (3 + (k & 1)), len = 9 + (k & 1) * 3 - Math.abs(k), wy = Math.round(yy + 1 + k * 1.6 + Math.sin(frame * 0.4 + k) * 1.2); rect(f.face > 0 ? sx : sx - len, wy, len, 2, k & 1 ? '#ece6d4' : '#ffffff'); rect(f.face > 0 ? sx + len - 2 : sx - len, wy + 1, 2, 1, '#bdb29c'); }
      }
    }
    for (const p of s.proj) {
      const x = Math.round(X(p.x / P)), y = Math.round(Y(p.y / P));
      if (p.k === 'frost') { goo(x, y, p.t * 0.45 * p.d, 1); }                // ACID: a spinning flask of green goo
      else if (p.k === 'javelin') {                                           // MEMO: a paper airplane
        const d = p.d, b = Math.round(Math.sin(p.t * 0.3)), Q = (u, v) => [x + d * u, y + v];
        quad(Q(22, -1), Q(-20, -10 + b), Q(-14, 0), Q(-20, 3), '#1a1420'); quad(Q(23, 0), Q(-14, 1), Q(-18, 7), Q(22, 2), '#1a1420');
        quad(Q(20, -1), Q(-18, -8 + b), Q(-13, -1), Q(20, -1), '#ffffff'); quad(Q(20, -1), Q(-13, -1), Q(-12, 1), Q(20, 0), '#e8eef6');
        quad(Q(20, 0), Q(-12, 1), Q(-16, 5), Q(20, 1), '#c4ccda'); rect(Math.min(x - d * 12, x + d * 18), y - 1, 30, 1, '#8c96ac');
        for (const u of [-6, -1, 4]) rect(x + d * u - 1, y - 5 + (u + 6) * 0.2, 4, 1, '#3a6ae0');
        if (!paused && frame % 2 === 0) puff(1, p.x / P - p.d * 16, p.y / P, ['#ffffff', '#e8eef6', '#b8c4d4'], { ry: 2, v1: 0.6, g: 0, s1: 2 });
      } else if (p.k === 'sleep') { Sprites.prop(ctx, 'sleep', p.t, x, y + 50, p.d, {}); Stage.text(ctx, 'Z', x + 1, y - 3, '#4a2186', { align: 'center' }); if (!paused) puff(2, p.x / P - p.d * 8, p.y / P, SOUL, { rx: 5, ry: 8, v1: 1, g: -0.02 });
      } else if (p.k === 'chalk') { Sprites.prop(ctx, 'chalk', 0, x, y + 27, p.d, { rot: p.t * 0.5, dy: 23 });
      } else if (p.k === 'cow') {
        const n = p.t - p.land, left = p.land + 260 - p.t; if (!p.land) { ctx.fillStyle = '#1c132699'; ctx.fillRect(x - 24, GROUND - 2, 48, 4); }
        Sprites.prop(ctx, 'cow', !p.land ? p.t : n < 44 ? 1000 + n : 2000 + n, x, p.land ? GROUND + 2 : y, p.d, { rot: p.land ? 0 : Math.round(p.t * 0.21 / 0.2618) * 0.2618, alpha: p.land && left < 30 ? Math.max(0, left / 30) : 1 });
        if (p.land && n < 44) for (let k = 0; k < 3; k++) { const a = frame * 0.12 + k * 2.1; ctx.fillStyle = k & 1 ? '#fff6c8' : '#ffc861'; ctx.fillRect(Math.round(x + p.d * 29 + Math.cos(a) * 13) - 1, Math.round(GROUND - 46 + Math.sin(a) * 4) - 1, 3, 3); }
      } else if (p.k === 'glyphs') {                                          // RIVETS: hot steel rivets
        const d = p.d, hot = frame >> 1 & 1;
        rect(x - 5, y - 4, 11, 9, '#1a1420'); rect(x - d * 6 - 2, y - 2, 5, 5, '#1a1420');
        rect(x - 4, y - 3, 9, 7, '#8c96ac'); rect(x - 4, y - 3, 9, 3, '#d2dae6'); rect(x - 3, y - 3, 3, 2, '#ffffff');
        rect(x - d * 6 - 1, y - 1, 3, 3, '#b8c2cc'); rect(x + d * 3 - 1, y - 2, 2, 5, hot ? '#ffb030' : '#e0601c');
        if (!paused) puff(1, p.x / P - p.d * 8, p.y / P, HIVIS, { v1: 0.8, g: 0.06, s1: 2, l1: 14 });
      } else if (p.k === 'skull') {                                           // SHHH!: a drifting speech bubble with sound rings
        for (let k = 0; k < 3; k++) { const u = (frame + k * 7) % 21, r = 8 + u; ctx.globalAlpha = 1 - u / 21; ellipse(x + p.d * (6 + u * 0.8), y - 2, r * 0.35, r * 0.8, '#d08bff', 2); } ctx.globalAlpha = 1;
        Sprites.prop(ctx, 'skull', p.t, x, y + 48, p.d, { rim: '#4a2186' });
        Stage.text(ctx, 'SHHH', x + p.d * 2, y - 6, '#4a2186', { align: 'center' });
      } else if (p.k === 'hawk') { Sprites.prop(ctx, 'hawk', p.t, x, y + 64, p.d, { rim: '#3a1030' }); if (!paused && frame % 2 === 0) puff(1, p.x / P, p.y / P, PAINT, { rx: 6, v1: 0.6, g: 0.12, s0: 2, s1: 3 });
      } else if (p.k === 'bones') { Sprites.prop(ctx, 'bones', p.t, x, GROUND, p.d, { rim: '#1a1420' }); if (!paused && frame % 5 === 0) puff(1, p.x / P, rnd(10, 40), PAGES, { rx: 10, v1: 0.8, g: 0.02, s0: 2, s1: 4, l1: 40 });
      } else if (p.k === 'bear') { Sprites.prop(ctx, 'bear', p.t, x, GROUND, p.d, { rim: '#2a1a10' }); if (!paused) { puff(2, p.x / P - p.d * 30, rnd(1, 6), DUST, { rx: 14, v1: 1.4, g: 0.01, s1: 4 }); if (frame % 4 === 0) puff(1, p.x / P, rnd(20, 50), PAGES, { rx: 20, v1: 1.4, g: 0.05, s0: 2, s1: 4, l1: 40 }); }
      } else if (p.k === 'roots' && p.t >= 24) Sprites.prop(ctx, 'roots', p.t, x, GROUND, p.d, { rim: '#3a1a10' });
      else if (p.k === 'tentacle' && p.t > 9) Sprites.prop(ctx, 'tentacle', p.t, x, GROUND, p.d, { rim: '#1a1420' });
    }
  }
  function sparks(X, Y) {
    for (const p of parts) { const i = Math.min(p.pal.length - 1, Math.floor(p.t / p.life * p.pal.length)), z = Math.max(1, Math.round(p.s * (1 - p.t / p.life * 0.5))); ctx.fillStyle = p.pal[i]; const px0 = Math.round(X(p.x) - z / 2), py0 = Math.round(Y(p.y) - z / 2); if (p.ring && z > 2) { ctx.fillRect(px0 + 1, py0, z - 2, 1); ctx.fillRect(px0 + 1, py0 + z - 1, z - 2, 1); ctx.fillRect(px0, py0 + 1, 1, z - 2); ctx.fillRect(px0 + z - 1, py0 + 1, 1, z - 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(px0 + 1, py0 + 1, 1, 1); } else ctx.fillRect(px0, py0, z, z); }
    for (const p of pops) {
      const x = Math.round(X(p.x)), y = Math.round(Y(p.y));
      if (p.k === 'star' && p.t < 8) {
        const r = p.r * (0.5 + p.t / 9), w = Math.max(1, (8 - p.t) * p.r / 34);
        for (const [q, c] of [[1.35, p.c[1]], [1, p.c[2]], [0.6, '#ffffff']]) { quad([x - r * q, y], [x, y - w * q], [x + r * q, y], [x, y + w * q], c); quad([x, y - r * q], [x - w * q, y], [x, y + r * q], [x + w * q, y], c); }
      } else if (p.k === 'ring') { const r = p.t * 5 + 10; ellipse(x, GROUND, r, r * 0.22, p.c ? p.c[p.t < 8 ? 3 : 1] : p.t < 8 ? '#fff6c8' : '#ee7a2a'); ellipse(x, GROUND, r * 0.85, r * 0.18, p.c ? p.c[2] : '#ffc861', 3); }
      else if (p.k === 'dawn') { const k = p.t < 4 ? p.t / 4 : Math.max(0, 1 - (p.t - 4) / 24); for (const [w, c, al] of [[96, '#e6a338', 0.35], [72, '#ffdf7e', 0.5], [44, '#fffbe0', 0.75], [18, '#ffffff', 1]]) { const ww = Math.round(w * k); ctx.globalAlpha = al; ctx.fillStyle = c; ctx.fillRect(x - ww, 0, ww * 2, GROUND + 4); } ctx.globalAlpha = 1; }
      else if (p.k === 'word') text(ctx, p.s, Math.max(60, Math.min(VW - 60, x)), y - Math.min(14, p.t), p.c || '#ffc861', { align: 'center', size: p.big ? 2 : 1, top: p.c ? '#ffffff' : '#fff6c8' });
    }
  }
  const fx = { ctx, GROUND, P, PAL: { FIRE, FROST, STEEL, GOLD, BLOOD, SUN, WILD, SOUL, GLOW, SMOKE, DUST }, SLASH, puff, rnd, quad, vfx: VFX, ellipse, shadow, spikes, sfx, frame: 0,
    pop: (k, x, c) => pops.push({ k, x, y: 0, t: 0, c }), star: (x, y, r, c) => pops.push({ k: 'star', x, y, r, c, t: 0 }), jolt: (n, w) => { shake = Math.max(shake, n); if (w) whole = w; } };
  function ageEffects() {
    VFX.tick();
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy -= p.g; p.vx *= 0.96; if (p.y < 0) { p.y = 0; p.vy *= -0.4; } if (++p.t > p.life) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) if (++pops[i].t > (pops[i].k === 'word' ? 50 : pops[i].k === 'dawn' ? 28 : 18)) pops.splice(i, 1);
    if (shake > 0) shake = Math.max(0, shake - 0.6); if (whole) whole--;
  }

  function hud(s) {
    const bw = Math.min(176, (VW - 44) >> 1), mid = VW / 2;
    s.f.forEach((f, i) => {
      const C = CLASSES[f.cls], r = f.hp / C.hp, x0 = i ? mid + 18 : mid - 18 - bw;
      const bar = (y, h, w, k, a, b, off = 0) => { const X = i ? x0 + off : x0 + bw - w - off; ctx.fillStyle = '#140d1e'; ctx.fillRect(X - 1, y - 1, w + 2, h + 2); const n = Math.round(w * k); ctx.fillStyle = a; ctx.fillRect(i ? X : X + w - n, y, n, h); ctx.fillStyle = b; ctx.fillRect(i ? X : X + w - n, y, n, Math.max(1, h >> 1)); return X; };
      ctx.fillStyle = '#e0a03c'; ctx.fillRect(x0 - 2, 15, bw + 4, 13);
      bar(17, 9, bw, 1, '#2c0d1d', '#3b1526');
      const gn = Math.round(bw * ghost[i]); ctx.fillStyle = '#ffe9c4'; ctx.fillRect(i ? x0 : x0 + bw - gn, 17, gn, 9);
      const n = Math.round(bw * r), lowHp = r < 0.25 && frame >> 3 & 1; ctx.fillStyle = lowHp ? '#ff7a2a' : '#a8202c'; ctx.fillRect(i ? x0 : x0 + bw - n, 17, n, 9); ctx.fillStyle = lowHp ? '#ffc861' : '#e04a3c'; ctx.fillRect(i ? x0 : x0 + bw - n, 17, n, 4);
      const half = (bw >> 1) - 2;
      bar(31, 4, half, f.mag / MAX, poor[i] & 4 ? '#ffffff' : '#26438e', poor[i] & 4 ? '#ffffff' : '#5f9bea');
      bar(31, 4, half, f.sta / MAX, '#2f6b35', '#6cbf5a', half + 4);
      const full = f.ult >= MAX; bar(38, 3, half, f.ult / MAX, full && frame >> 2 & 1 ? '#fff6c8' : '#b0641f', '#ffc861');
      const ux = i ? x0 + half + 5 : x0 + bw - half - 5; if (full) text(ctx, C.labels[3], ux, 37, frame >> 3 & 1 ? '#fff6c8' : '#ffc861', { align: i ? 'left' : 'right' });
      text(ctx, C.name, i ? x0 + bw : x0, 5, '#ffe9c4', { align: i ? 'right' : 'left' });
      for (let k = 0; k < 2; k++) { const gx = i ? x0 + 2 + k * 10 : x0 + bw - 8 - k * 10; ctx.fillStyle = '#140d1e'; ctx.fillRect(gx - 1, 4, 8, 8); ctx.fillStyle = s.wins[i] > k ? '#ffc861' : '#4a3f5b'; ctx.fillRect(gx, 5, 6, 6); if (s.wins[i] > k) { ctx.fillStyle = '#fff6c8'; ctx.fillRect(gx + 1, 6, 2, 2); } }
      const v = s.f[i], show = (v.st === 'hit' || v.st === 'launch' || v.st === 'pull') && v.combo > 1;   // combo on the other side's screen half
      if (show) { const cx = i ? 12 : VW - 12, al = i ? 'left' : 'right'; text(ctx, v.combo + ' HITS', cx, 52, '#ffc861', { align: al, size: 2, top: '#fff6c8' }); text(ctx, v.comboDmg + ' DAMAGE', cx, 70, '#ffe9c4', { align: al }); }
    });
    text(ctx, Math.max(0, Math.ceil(s.clock / 60)), mid, 14, s.clock < 600 ? '#ff7a2a' : '#ffe9c4', { align: 'center', size: 2 });
    if (s.phase !== 'over' && !paused) regions.push({ x: mid - 22, y: 0, w: 44, h: 44, fn: () => hold(true) });
    if (fight && (s.phase === 'intro' || s.clock > 3600 - 100) && s.round === 1) { const x = Math.max(12, Math.min(VW - 12, s.f[mine].x / P - eye)), y = GROUND + 9 + (frame >> 4 & 1); ctx.fillStyle = '#ffc861'; for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x) - 1 - i, y + i, 2 + i * 2, 1); text(ctx, 'YOU', x, y + 7, '#ffc861', { align: 'center' }); }
  }

  function banner(s) {
    if (s.phase === 'finisher') {
      const t = s.fin.t, h = Math.min(18, t), w = s.f[s.fin.who].cls; ctx.fillStyle = '#0c0813'; ctx.fillRect(0, 0, VW, h); ctx.fillRect(0, H - h, VW, h);
      if (t > 14 && t < 110) text(ctx, Sim.FINISH[w].name, VW / 2, 26, SLASH[w][2], { align: 'center', size: 3, top: '#ffffff' });
    } else if (s.phase === 'finish' && s.f[1 - s.winner].st === 'daze') {
      const me = s.winner === mine || shared(), k = s.timer / Sim.FINISH_WINDOW;
      text(ctx, 'FINISH THEM!', VW / 2, 60, frame >> 3 & 1 ? '#ffc861' : '#ee5a2a', { align: 'center', size: 4, top: '#fff6c8' });
      if (me) { text(ctx, touchUsed ? 'TAP FINISH' : s.winner && shared() ? 'PRESS NUMPAD 0 OR RT' : 'PRESS P OR RT', VW / 2, 94, '#ffe9c4', { align: 'center' }); ctx.fillStyle = '#140d1e'; ctx.fillRect(VW / 2 - 41, 105, 82, 5); ctx.fillStyle = '#ffc861'; ctx.fillRect(VW / 2 - 40, 106, Math.round(80 * k), 3); }
    }
    const c = VW / 2, big = (a, y, col = '#ffc861', size = 4) => text(ctx, a, c, y, col, { align: 'center', size, top: '#fff6c8' });
    if (s.phase === 'intro') { if (s.timer < 90) big(s.wins[0] === 1 && s.wins[1] === 1 ? 'FINAL ROUND' : 'ROUND ' + s.round, 78, '#ffc861', 3); if (s.round === 1) text(ctx, Stage.now.name, c, 108, '#ffe9c4', { align: 'center' }); }
    else if (s.phase === 'fight' && s.clock > 3600 - 45) big('FIGHT!', 76, '#ee7a2a');
    else if (s.phase === 'ko') {
      const timeUp = s.clock <= 0, w = s.winner;
      if (s.timer > 110) big(timeUp ? 'TIME UP' : 'K.O.', 76, '#ee7a2a', timeUp ? 3 : 4);
      else big(w === 2 ? 'DRAW' : CLASSES[s.f[w].cls].name + ' WINS', 80, '#ffc861', 2);
    } else if (s.phase === 'over') {
      const w = s.wins[0] > s.wins[1] ? 0 : 1;
      ctx.fillStyle = '#140d1eaa'; ctx.fillRect(0, 62, VW, 96);
      big(w === mine ? 'VICTORY' : shared() ? 'PLAYER 2 WINS' : 'DEFEATED', 72, w === mine ? '#ffc861' : '#ee7a2a', 3);
      text(ctx, CLASSES[s.f[w].cls].name + ' WINS ' + s.wins[w] + '-' + s.wins[1 - w], c, 102, '#ffe9c4', { align: 'center' });
      if (s.fin) text(ctx, Sim.FINISH[s.f[w].cls].name, c, 54, SLASH[s.f[w].cls][2], { align: 'center' });
      if (fight && lobby.ready) plate(c - 112, 120, 106, 28, 'WAITING', again); else plate(c - 112, 120, 106, 28, 'REMATCH', again, true);
      plate(c + 6, 120, 106, 28, 'CLASSES', classes); if (fight && lobby.foe.ready) text(ctx, 'YOUR FRIEND WANTS A REMATCH!', c, 166, '#a8ff9e', { align: 'center' });
    }
    if (fight && !paused && s.phase !== 'over' && waiting > 45) { ctx.fillStyle = '#140d1eaa'; ctx.fillRect(0, 84, VW, 40); big(lobby.away ? 'YOUR FRIEND PAUSED' : 'WAITING FOR YOUR FRIEND', 92, '#ffc861', VW < 340 ? 1 : 2); }
    if (paused) {
      ctx.fillStyle = '#140d1ecc'; ctx.fillRect(0, 0, VW, H);
      big('PAUSED', 54, '#ffc861', 3); plate(c - 112, 100, 106, 30, 'RESUME', () => hold(false), true); plate(c + 6, 100, 106, 30, 'QUIT FIGHT', toMenu); plate(c - 112, 136, 224, 24, SOUND[pick.sound], cycleSound);
      text(ctx, touchUsed ? 'BLOCK + LEFT OR RIGHT TO DODGE' : 'HOLD L, TAP A OR D TO DODGE', c, 170, '#cdb894', { align: 'center' });
      text(ctx, touchUsed ? 'DOWN + HEAVY LAUNCHES' : Pad.count ? 'PAD: A B LIGHT HEAVY, X Y RB SKILLS, RT ULT' : 'S + K LAUNCHES. M CHANGES SOUND.', c, 184, '#cdb894', { align: 'center' });
    }
  }

  const doll = { me: null, foe: null };
  const shortName = a => { const s = a.name.replace(/ UNIVERSITY$/, ''); return s.length > 16 ? s.split(' ').map(w => w[0]).join('.') + '.' : s; };
  function select() {
    const room = inRoom(), guest = room && lobby.side === 1, arena = guest ? lobby.arena || 'random' : pick.arena;
    if (arena === 'random' && frame % 300 === 0) surprise();
    Stage.draw(ctx, (STAGE - VW) / 2 + (calm ? 0 : Math.sin(frame * 0.004) * 40), VW, frame);
    const c = VW / 2, q = VW / 4 - 6;
    ctx.fillStyle = '#140d1e88'; ctx.fillRect(0, 0, VW, 40); ctx.fillStyle = '#140d1ecc'; ctx.fillRect(0, GROUND - 8, VW, H - GROUND + 8);
    text(ctx, 'UNIVERSITY BRAWL', VW < 372 ? c - 16 : c, VW < 372 ? 14 : 10, '#e0a03c', { align: 'center', size: VW < 372 ? 2 : 3, top: '#fff6c8' });
    [['me', q + 6, 'YOU', 1], ['foe', VW - q - 6, FOES[pick.mode], -1]].forEach(([k, x, who, face]) => {
      const friend = room && k === 'foe', cls = friend ? lobby.foe.cls : pick[k], C = CLASSES[cls];
      if (!doll[k] || doll[k].cls !== cls) doll[k] = { cls, face, st: 'win', t: 0, mv: '', vx: 0, vy: 0, y: 0, cr: 0 };
      const d = doll[k]; d.t++; if (d.st === 'win' && d.t > 60) d.st = 'idle';
      shadow(x, 0); ctx.save(); Sprites.draw(ctx, d, x, GROUND - 12, frame); ctx.restore();
      text(ctx, C.name, x, GROUND - 3, '#ffc861', { align: 'center', top: '#fff6c8' });
      text(ctx, C.blurb, x, GROUND + 9, '#ffe9c4', { align: 'center' });
      text(ctx, 'ULT: ' + C.labels[3], x, GROUND + 21, '#86b4ee', { align: 'center' });
      if (friend) { text(ctx, lobby.foe.ready ? 'FRIEND IS READY' : 'YOUR FRIEND', x, 66, lobby.foe.ready ? '#a8ff9e' : '#ffe9c4', { align: 'center' }); plate(x - 42, 43, 84, 16, 'LEAVE', toMenu); return; }
      plate(x - 66, 104, 22, 34, '<', () => cycle(k, -1)); plate(x + 44, 104, 22, 34, '>', () => cycle(k, 1));
      for (let n = 0; n < CLASS_IDS.length; n++) { const on = CLASS_IDS[n] === cls, px = Math.round(x - CLASS_IDS.length * 5 + n * 10 + 1); ctx.fillStyle = '#140d1e'; ctx.fillRect(px - 1, 64, 9, 7); ctx.fillStyle = on ? '#ffc861' : '#6b5c72'; ctx.fillRect(px, 65, 7, 5); regions.push({ x: px - 1, y: 60, w: 10, h: 16, fn: () => { pick[k] = CLASS_IDS[n]; sfx('pick'); save(); if (k === 'me' && lobby) lobby.cls = pick.me; } }); }
      if (k === 'me') text(ctx, who, x, 50, '#ffe9c4', { align: 'center' });
      else plate(x - 42, 46, 84, 16, who, () => cycleMode(1));
    });
    plate(c - 52, 43, 104, 22, arena === 'random' ? 'ANY ARENA' : Stage.now.short || shortName(Stage.now), () => { if (!guest) cycleArena(1); });
    if (room && lobby.ready) plate(c - 38, 72, 76, 28, 'WAITING', start); else plate(c - 38, 72, 76, 28, room ? 'READY' : 'FIGHT', start, true);
    soundButton(VW - 36, 8);
  }

  // Finding the other phone.
  function link() {
    Stage.draw(ctx, (STAGE - VW) / 2 + (calm ? 0 : Math.sin(frame * 0.004) * 40), VW, frame);
    ctx.fillStyle = '#140d1ecc'; ctx.fillRect(0, 0, VW, H);
  }

  let last = 0, acc = 0, eye = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    acc = Math.min(acc + (now - last) / (1000 / 60), 4); last = now;
    let ran = false;
    while (acc >= 1) {
      acc--; ran = true; frame++;
      if (screen === 'fight' && !paused) {
        const v = game.winner < 0 || game.winner > 1 ? null : game.f[1 - game.winner], slow = game.hitstop === 0 && v && v.st === 'launch' && v.t < 36 && (game.phase === 'finish' || game.phase === 'ko');
        if (!slow || frame % 3 === 0) { tick(); ageEffects(); }
      }
    }
    for (const k of Pad.keys()) { wake(); if (k === 'Start') { if (screen === 'fight' && game.phase !== 'over') hold(!paused); else menuKey('Enter'); } else if (screen !== 'fight' || paused || game.phase === 'over') menuKey(k); }
    if (ran) { paint(); band(); }
  }
  function paint() {
    regions = []; ctx.imageSmoothingEnabled = false; if (window.Online) Online.show(screen === 'link');
    if (screen === 'select') { select(); return; } if (screen === 'link') { link(); return; }
    const s = game, a = s.f[0].x / P, b = s.f[1].x / P;
    cam += (Math.max(VW / 2, Math.min(STAGE - VW / 2, (a + b) / 2)) - cam) * 0.16;
    const lo = Math.max(a, b) + 24 - VW / 2, hi = Math.min(a, b) - 24 + VW / 2;      // both fighters always in view
    let cx = lo < hi ? Math.max(lo, Math.min(hi, cam)) : (a + b) / 2; cx = Math.max(VW / 2, Math.min(STAGE - VW / 2, cx));
    const j = calm ? 0 : shake, ox = Math.round(cx - VW / 2 + (j ? rnd(-j, j) * 0.6 : 0)), oy = j ? Math.round(rnd(-j, j) * 0.4) : 0;
    eye = ox; ctx.save(); ctx.translate(0, oy); Stage.draw(ctx, ox, VW, frame);
    if (s.fin) { ctx.fillStyle = '#140d1e' + (s.phase === 'over' ? '66' : '99'); ctx.fillRect(0, -10, VW, H + 20); }
    else if (s.f.some(f => f.mv && CLASSES[f.cls].moves[f.mv].ult) || s.proj.some(p => p.k === 'colossus')) { ctx.fillStyle = '#140d1e88'; ctx.fillRect(0, -10, VW, H + 20); }
    world(s, ox); ctx.restore();
    if (whole && !calm) { ctx.fillStyle = '#fff6c844'; ctx.fillRect(0, 0, VW, H); }
    if (s.phase !== 'finisher') hud(s); banner(s);
    pad.classList.toggle('rest', paused || s.phase === 'over' || s.phase === 'finisher');
    const last = s.phase === 'finish' && s.winner === mine;
    const me = s.f[mine], C = CLASSES[me.cls];
    for (const e of els) { label(e, e.skill === undefined ? e.label : last && e.skill === 3 ? 'FINISH' : C.labels[e.skill]); if (e.skill === 3) { e.d.classList.toggle('ready', last || me.ult >= MAX); e.d.classList.toggle('off', !last && me.ult < MAX); } else if (e.skill !== undefined) e.d.classList.toggle('off', me.mag < C.moves[C.skills[e.skill]].cost); }
  }
  // For automated play-testing on this computer only.
  if (['localhost', '127.0.0.1'].includes(location.hostname)) window.Game = { pick, start, toMenu, tick: n => { for (let i = 0; i < n; i++) { frame++; tick(); ageEffects(); } paint(); band(); }, get sound() { return { state: ac && ac.state, pick: pick.sound, now: Music.now }; }, get state() { return game; }, get net() { return { screen, lobby, fight, mine, waiting }; }, set pause(v) { paused = v; }, setInput: m => { touch = m; }, paint, els, get regions() { return regions; } };
  showPad(); requestAnimationFrame(t => { last = t; loop(t); });
})();
