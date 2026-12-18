// Fight rules. Pure, integer-only and deterministic: the same inputs always give
// the same fight, which is what lets two phones stay in sync by sending only buttons.
// Nothing in here may touch the screen, the clock, Math.random or floating-point maths.
(function (root) {
  'use strict';

  const I = { L: 1, R: 2, U: 4, D: 8, LIGHT: 16, HEAVY: 32, BLOCK: 64, S1: 128, S2: 256, S3: 512, ULT: 1024 };
  const ACTIONS = [I.ULT, I.S1, I.S2, I.S3, I.HEAVY, I.LIGHT];
  const P = 16;            // sub-pixels per pixel
  const STAGE = 600;       // arena width in pixels
  const WALL = 22;
  const MAXSEP = 290;      // furthest apart two fighters can be (so both fit on any phone)
  const GRAV = 4;
  const MAX = 1000;        // full magicka / stamina / ultimate
  const ROUND_FRAMES = 60 * 60;
  const ROLL = { total: 26, inv0: 2, inv1: 18, cost: 280, speed: 78 };

  // box = [near x, far x, low y, high y] in pixels, measured from the fighter's feet, facing right.
  // rank: a move that connects can be cancelled into any move of higher rank.
  const CLASSES = {
    janitor: {
      name: 'JANITOR', pow: 90, hp: 1005, fwd: 25, back: 20, jump: 100, jx: 34, magRegen: 2,
      blurb: 'NIGHT SHIFT. GET CLOSE.',
      labels: ['MOP HOOK', 'SUDS', 'WET FLOOR', 'CLEAN SWEEP'],
      skills: ['chain', 'breath', 'scales', 'skyfall'],
      moves: {
        light:  { start: 6, active: 4, rec: 11, dmg: 42, stun: 18, bstun: 11, kx: 28, box: [8, 52, 34, 72], rank: 1 },
        light2: { start: 7, active: 4, rec: 14, dmg: 48, stun: 21, bstun: 12, kx: 30, box: [8, 54, 30, 80], rank: 2 },
        heavy:  { start: 15, active: 5, rec: 21, dmg: 98, stun: 26, bstun: 16, kx: 62, box: [8, 64, 12, 78], rank: 3, restore: 120, big: 1 },
        low:    { start: 7, active: 4, rec: 12, dmg: 36, stun: 17, bstun: 10, kx: 26, box: [6, 44, 0, 18], rank: 1, low: 1 },
        upper:  { start: 9, active: 5, rec: 27, dmg: 112, stun: 0, bstun: 14, kx: 30, ky: 96, box: [4, 42, 24, 98], rank: 3, launch: 1, big: 1 },
        air:    { start: 6, active: 12, rec: 99, dmg: 64, stun: 20, bstun: 12, kx: 30, box: [0, 50, -6, 44], rank: 3, over: 1 },
        chain:  { start: 14, active: 15, rec: 22, dmg: 40, stun: 20, bstun: 14, kx: 10, rank: 4, cost: 240, skill: 1, pull: 1, reach: 190, ai: [70, 185] },
        breath: { start: 13, active: 30, rec: 18, dmg: 28, stun: 18, bstun: 11, kx: 14, box: [14, 96, 26, 74], rank: 4, cost: 300, skill: 1, multi: 10, burn: 100, fire: 1, ai: [0, 88] },
        scales: { start: 12, active: 1, rec: 14, rank: 4, cost: 280, skill: 1, self: 1, ai: [90, 300], when: 'noshield' },
        skyfall:{ start: 12, active: 30, rec: 28, dmg: 245, stun: 0, bstun: 24, kx: 50, ky: 84, rank: 5, ult: 1, skill: 1, launch: 1, big: 1, fire: 1, reach: 999, ai: [0, 300] }
      }
    },
    science: {
      name: 'SCIENCE STUDENT', pow: 108, hp: 990, fwd: 29, back: 25, jump: 102, jx: 36, magRegen: 3, ranged: 1,
      blurb: 'LAB SAFETY? NEVER.',
      labels: ['ACID', 'QUANTUM', 'BUNSEN', 'CHAIN REACTION'],
      skills: ['frost', 'blink', 'rune', 'starfall'],
      moves: {
        light:  { start: 7, active: 4, rec: 10, dmg: 40, stun: 18, bstun: 11, kx: 32, box: [8, 56, 36, 66], rank: 1 },
        light2: { start: 7, active: 4, rec: 14, dmg: 45, stun: 22, bstun: 12, kx: 34, box: [8, 56, 30, 76], rank: 2 },
        heavy:  { start: 17, active: 7, rec: 19, dmg: 88, stun: 25, bstun: 15, kx: 58, box: [14, 122, 56, 68], rank: 3, restore: 150, big: 1, zap: 1 },
        low:    { start: 8, active: 4, rec: 12, dmg: 32, stun: 17, bstun: 10, kx: 28, box: [6, 48, 0, 16], rank: 1, low: 1 },
        upper:  { start: 10, active: 6, rec: 28, dmg: 100, stun: 0, bstun: 14, kx: 34, ky: 94, box: [8, 48, 0, 94], rank: 3, launch: 1, big: 1, ice: 1 },
        air:    { start: 7, active: 12, rec: 99, dmg: 54, stun: 20, bstun: 12, kx: 32, box: [0, 48, -6, 42], rank: 3, over: 1 },
        frost:  { start: 14, active: 1, rec: 20, dmg: 80, stun: 24, bstun: 15, kx: 44, rank: 4, cost: 240, skill: 1, slow: 90, ice: 1, ai: [62, 300] },
        blink:  { start: 9, active: 1, rec: 10, rank: 4, cost: 280, skill: 1, self: 1, ai: [0, 60], flee: 1 },
        rune:   { start: 16, active: 1, rec: 16, dmg: 92, stun: 0, bstun: 16, kx: 24, ky: 92, rank: 4, cost: 300, skill: 1, launch: 1, fire: 1, big: 1, ai: [50, 160] },
        starfall:{ start: 18, active: 1, rec: 30, dmg: 255, stun: 0, bstun: 24, kx: 40, ky: 88, rank: 5, ult: 1, skill: 1, launch: 1, big: 1, fire: 1, ai: [0, 300] }
      }
    }
  };

  // Later classes start from a weapon template and change what makes them different.
  const tune = (from, changes) => {
    const o = {};
    for (const k of ['light', 'light2', 'heavy', 'low', 'upper', 'air']) { o[k] = Object.assign({}, CLASSES[from].moves[k], changes[k]); if (from === 'science') { delete o[k].zap; delete o[k].ice; } }
    return o;
  };
  const S = o => Object.assign({ rank: 4, skill: 1, active: 1, kx: 20, bstun: 14 }, o);
  const U = o => Object.assign({ rank: 5, skill: 1, ult: 1, big: 1, launch: 1, stun: 0, active: 1, kx: 46, ky: 86, bstun: 24 }, o);

  CLASSES.grad = {
    name: 'GRAD STUDENT', pow: 106, hp: 985, fwd: 32, back: 27, jump: 106, jx: 40, magRegen: 2,
    blurb: 'NO SLEEP. NO MERCY.',
    labels: ['DEADLINE', 'ALL-NIGHTER', 'PEER REVIEW', 'THESIS DEFENSE'], skills: ['ambush', 'cloak', 'siphon', 'reaper'],
    moves: Object.assign(tune('janitor', {
      light: { start: 5, rec: 9, dmg: 38, stun: 17, box: [6, 48, 34, 70] }, light2: { start: 6, rec: 12, dmg: 44, box: [6, 52, 30, 78] },
      heavy: { start: 12, rec: 18, dmg: 88, box: [6, 62, 14, 78] }, low: { start: 6, rec: 10, dmg: 32 }, upper: { start: 8, rec: 25, dmg: 94 }, air: { start: 5, dmg: 58 }
    }), {
      ambush: S({ start: 15, active: 5, rec: 15, dmg: 84, stun: 24, kx: 34, cost: 300, box: [-10, 52, 8, 78], reach: 290, ai: [90, 290] }),
      cloak:  S({ start: 12, rec: 8, cost: 300, self: 1, ai: [80, 300], when: 'seen' }),
      siphon: S({ start: 13, active: 8, rec: 17, dmg: 66, stun: 22, kx: 30, cost: 290, box: [10, 106, 34, 66], heal: 100, blood: 1, ai: [30, 110] }),
      reaper: U({ start: 12, active: 36, rec: 24, dmg: 62, stun: 18, bstun: 12, kx: 8, launch: 0, multi: 6, box: [-6, 58, 8, 84], blood: 1, reach: 130, ai: [0, 105] })
    })
  };
  CLASSES.dean = {
    name: 'THE DEAN', pow: 113, hp: 1070, fwd: 24, back: 20, jump: 98, jx: 32, magRegen: 2,
    blurb: 'YOUR FUNDING IS CUT.',
    labels: ['MEMO', 'BUDGET CUTS', 'TENURE', 'CONVOCATION'], skills: ['javelin', 'jabs', 'mend', 'dawn'],
    moves: Object.assign(tune('science', {
      light: { start: 8, rec: 12, dmg: 42, box: [8, 66, 38, 64] }, light2: { start: 8, rec: 14, dmg: 46, box: [8, 64, 30, 78] },
      heavy: { start: 16, active: 5, rec: 22, dmg: 94, box: [12, 80, 34, 66], restore: 120 }, low: { dmg: 34 }, upper: { start: 10, dmg: 106, box: [4, 46, 20, 100] }, air: { dmg: 60 }
    }), {
      javelin: S({ start: 16, rec: 21, dmg: 88, stun: 26, kx: 40, cost: 280, holy: 1, ai: [75, 300] }),
      jabs:    S({ start: 11, active: 28, rec: 16, dmg: 30, stun: 17, bstun: 10, kx: 12, cost: 290, box: [10, 88, 28, 72], multi: 7, heal: 25, holy: 1, ai: [0, 84] }),
      mend:    S({ start: 30, rec: 12, cost: 480, self: 1, ai: [130, 300], when: 'hurt' }),
      dawn:    U({ start: 20, rec: 32, dmg: 240, holy: 1, reach: 115, ai: [0, 88] })
    })
  };
  CLASSES.arts = {
    name: 'ARTS STUDENT', pow: 107, hp: 1060, fwd: 26, back: 21, jump: 100, jx: 34, magRegen: 2,
    blurb: 'IT IS NOT A PHASE.',
    labels: ['PAINT BOMB', 'CLAY', 'INSPIRE', 'MOOSE-TERPIECE'], skills: ['hawk', 'roots', 'bloom', 'bear'],
    moves: Object.assign(tune('janitor', {
      light: { dmg: 40, box: [8, 48, 34, 72] }, heavy: { start: 15, dmg: 98, box: [8, 66, 12, 78] }, upper: { dmg: 110 }
    }), {
      hawk:  S({ start: 13, rec: 19, dmg: 82, stun: 23, kx: 34, cost: 250, wild: 1, ai: [70, 300] }),
      roots: S({ start: 15, rec: 16, dmg: 78, stun: 38, kx: 0, cost: 310, wild: 1, ai: [40, 230] }),
      bloom: S({ start: 14, rec: 14, cost: 390, self: 1, ai: [80, 300], when: 'hurt' }),
      bear:  U({ start: 18, rec: 26, dmg: 240, wild: 1, ai: [0, 300] })
    })
  };
  CLASSES.librarian = {
    name: 'LIBRARIAN', pow: 90, hp: 930, fwd: 24, back: 22, jump: 98, jx: 33, magRegen: 3, ranged: 1,
    blurb: 'QUIET. OR ELSE.',
    labels: ['SHHH!', 'BOOK STACK', 'OVERDUE', 'SILENCE'], skills: ['skull', 'bones', 'scythe', 'colossus'],
    moves: Object.assign(tune('janitor', {
      light: { start: 8, dmg: 40, box: [8, 58, 34, 72] }, light2: { start: 8, dmg: 45, box: [8, 58, 30, 80] }, heavy: { start: 18, rec: 22, dmg: 98, box: [8, 72, 12, 80] }, upper: { start: 11, dmg: 104 }
    }), {
      skull:    S({ start: 15, rec: 22, dmg: 74, stun: 23, kx: 38, cost: 260, death: 1, ai: [65, 300] }),
      bones:    S({ start: 17, rec: 16, dmg: 88, stun: 0, kx: 26, ky: 88, launch: 1, big: 1, cost: 360, death: 1, ai: [60, 300] }),
      scythe:   S({ start: 14, active: 6, rec: 21, dmg: 94, stun: 0, kx: 40, ky: 82, launch: 1, big: 1, cost: 280, box: [-66, 74, 14, 84], death: 1, ai: [0, 72] }),
      colossus: U({ start: 20, rec: 26, dmg: 108, death: 1, ai: [0, 300] })
    })
  };
  CLASSES.engineer = {
    name: 'ENGINEER', pow: 90, hp: 915, fwd: 27, back: 24, jump: 100, jx: 35, magRegen: 3, ranged: 1,
    blurb: 'IT WORKED IN THEORY.',
    labels: ['RIVETS', 'LASER', 'HARD HAT', 'PISTONS'], skills: ['glyphs', 'beam', 'ward', 'abyss'],
    moves: Object.assign(tune('janitor', {
      light: { dmg: 38, box: [8, 50, 34, 72] }, light2: { dmg: 43 }, heavy: { start: 15, dmg: 88, box: [8, 60, 12, 78], restore: 150 }, upper: { start: 10, dmg: 98 }, air: { dmg: 56 }
    }), {
      glyphs: S({ start: 13, active: 14, rec: 16, dmg: 33, stun: 20, bstun: 11, kx: 20, cost: 270, arcane: 1, ai: [62, 300] }),
      beam:   S({ start: 20, active: 46, rec: 22, dmg: 22, stun: 17, bstun: 12, kx: 12, cost: 400, box: [18, 172, 44, 64], multi: 9, arcane: 1, ai: [50, 168] }),
      ward:   S({ start: 8, rec: 12, cost: 250, self: 1, ai: [60, 300], when: 'noshield' }),
      abyss:  U({ start: 18, rec: 28, dmg: 180, arcane: 1, ai: [0, 210] })
    })
  };
  CLASSES.paul = {
    name: 'PROF. PAUL', pow: 114, hp: 1020, fwd: 27, back: 23, jump: 100, jx: 35, magRegen: 3,
    blurb: 'PHD. HITS THE BOOKS.',
    labels: ['CHALK', 'SLEEP', 'BOOK', 'COW'], skills: ['chalk', 'sleep', 'book', 'cow'],
    moves: Object.assign(tune('janitor', {
      light: { dmg: 40, box: [8, 58, 34, 72] }, light2: { dmg: 46, box: [8, 58, 30, 80] }, heavy: { dmg: 94, box: [8, 68, 12, 78] }, upper: { start: 10, dmg: 104 }, air: { dmg: 60 }
    }), {
      chalk:  S({ start: 13, rec: 16, dmg: 70, stun: 22, kx: 20, cost: 240, slow: 100, ai: [60, 300] }),
      sleep:  S({ start: 20, rec: 18, dmg: 24, stun: 20, kx: 14, cost: 380, sleep: 60, ai: [50, 230] }),      // asleep for one second, or until hit
      write:  S({ start: 12, rec: 10, self: 1 }),                                                             // these two are only seen in his finisher
      coffee: S({ start: 22, rec: 10, self: 1 }),
      book:   S({ start: 15, active: 5, rec: 20, dmg: 104, stun: 0, kx: 34, ky: 84, launch: 1, big: 1, cost: 290, box: [4, 66, 4, 92], ai: [0, 62] }),
      cow:    U({ start: 30, rec: 24, dmg: 245, ai: [40, 290] })
    })
  };
  const CLASS_IDS = ['paul', 'dean', 'janitor', 'grad', 'arts', 'science', 'engineer', 'librarian'];

  // Finishers: the rules only need where to stand and how long it lasts; finishers.js draws them.
  const FINISH = {
    janitor: { name: 'MOPPED UP', gap: 70, len: 290 }, science: { name: 'EUREKA', gap: 84, len: 276 }, grad: { name: 'REJECTED', gap: 64, len: 280 },
    dean: { name: 'EXPELLED', gap: 80, len: 296 }, arts: { name: 'ABSTRACT', gap: 84, len: 270 }, librarian: { name: 'LATE FEES', gap: 72, len: 300 }, engineer: { name: 'DEMOLITION', gap: 96, len: 260 },
    paul: { name: 'HOLY COW', gap: 104, len: 300 }
  };
  const FINISH_WINDOW = 300, SLIDE = 16;

  const idiv = (a, b) => Math.trunc(a / b);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function fighter(cls, side) {
    return {
      cls, x: (side ? STAGE / 2 + 70 : STAGE / 2 - 70) * P, y: 0, vx: 0, vy: 0, face: side ? -1 : 1,
      st: 'idle', t: 0, mv: '', con: 0, hits: 0, cr: 0, stun: 0, tx: 0, sx: 0, dir: 0,
      power: 100, hp: CLASSES[cls].hp, mag: MAX, sta: MAX, ult: 0, shield: 0, shieldT: 0, slow: 0, burn: 0, hide: 0, bloom: 0, ward: 0, awake: 0,
      prev: 0, buf: 0, bt: 0, combo: 0, comboDmg: 0, juggle: 0
    };
  }

  function create(c0, c1) {
    const s = { frame: 0, phase: 'intro', timer: 110, round: 1, wins: [0, 0], clock: ROUND_FRAMES, hitstop: 0, winner: -1, fin: null, f: [fighter(c0, 0), fighter(c1, 1)], proj: [], events: [] };
    return s;
  }
  const clone = s => JSON.parse(JSON.stringify(s));

  function nextRound(s) {
    const u = [s.f[0].ult, s.f[1].ult], pw = [s.f[0].power, s.f[1].power];
    s.round++; s.phase = 'intro'; s.timer = 100; s.clock = ROUND_FRAMES; s.hitstop = 0; s.winner = -1; s.proj = [];
    s.f = [fighter(s.f[0].cls, 0), fighter(s.f[1].cls, 1)];
    s.f[0].ult = u[0]; s.f[1].ult = u[1]; s.f[0].power = pw[0]; s.f[1].power = pw[1];
  }

  const ev = (s, type, o) => s.events.push(Object.assign({ type }, o));
  const set = (f, st) => { f.st = st; f.t = 0; f.mv = ''; f.con = 0; f.hits = 0; };
  const moveOf = f => CLASSES[f.cls].moves[f.mv];
  const height = f => f.cr && (f.st === 'crouch' || f.st === 'block' || f.st === 'attack') ? 50 : f.st === 'launch' ? 46 : 78;
  const grounded = f => f.y <= 0 && f.st !== 'jump' && f.st !== 'launch';

  function untouchable(f) {
    if (f.st === 'down' || f.st === 'getup' || f.st === 'win') return true;
    if (f.st === 'roll') return f.t >= ROLL.inv0 && f.t <= ROLL.inv1;
    if (f.st === 'attack' && f.mv === 'blink') return f.t < 15;
    if (f.st === 'attack' && f.mv === 'skyfall') return f.t < 42;
    if (f.st === 'attack' && f.mv === 'ambush') return f.t >= 5 && f.t < 13;
    return f.st === 'launch' && f.juggle >= 3;
  }

  // The dazed loser finally drops.
  function topple(s, v, vy, vx) {
    set(v, 'launch'); v.y = 1; v.vy = vy; v.vx = vx;
    s.phase = 'ko'; s.timer = 160; ev(s, 'ko', { winner: s.winner });
  }

  // Returns true when the blow connected (hit or blocked).
  function strike(s, ai, m, fromX) {
    const a = s.f[ai], v = s.f[1 - ai];
    if (s.phase === 'finish' && v.st === 'daze') {           // an ordinary blow ends it without a finisher
      const d = v.x >= fromX ? 1 : -1;
      topple(s, v, 70, d * 40); s.hitstop = 12;
      ev(s, 'hit', { x: idiv(v.x, P), y: 46, dir: d, big: true, a: ai, n: 1, victim: 1 - ai });
      return true;
    }
    if (s.phase !== 'fight' || untouchable(v)) return false;
    const dir = v.x >= fromX ? 1 : -1;
    const px = idiv(v.x, P), py = idiv(v.y, P) + 46;
    const blocking = v.st === 'block' && !(m.low && !v.cr) && !(m.over && v.cr);
    const atWall = v.x <= WALL * P + 8 || v.x >= (STAGE - WALL) * P - 8;

    if (blocking) {
      v.sta -= idiv(m.dmg * 5, 2);
      if (m.skill) v.hp = Math.max(1, v.hp - idiv(m.dmg * a.power, 800));
      a.ult = Math.min(MAX, a.ult + idiv(m.dmg, 3));
      if (v.sta <= 0) {
        v.sta = 0; set(v, 'hit'); v.stun = 48; v.vx = dir * 30; v.cr = 0;
        s.hitstop = 14; ev(s, 'break', { x: px, y: py, dir });
      } else {
        v.stun = m.bstun; v.vx = dir * idiv(m.kx * 3, 4); v.t = 0;
        s.hitstop = m.big ? 7 : 4; ev(s, 'block', { x: px - dir * 14, y: py, dir, victim: 1 - ai });
      }
      if (atWall && !m.ranged) a.vx = -dir * idiv(m.kx * 3, 4);
      return true;
    }

    if (v.st !== 'hit' && v.st !== 'launch' && v.st !== 'pull') { v.combo = 0; v.comboDmg = 0; v.juggle = 0; }
    v.combo++;
    let dmg = idiv(m.dmg * Math.max(40, 112 - 12 * v.combo) * (CLASSES[a.cls].pow || 100), 10000);   // pow: class balance knob, in %
    dmg = idiv(dmg * a.power, 100);      // only the gentler computer players are below 100
    if (a.hide > 0 && !m.ranged) { dmg = idiv(dmg * 3, 2); a.hide = 0; ev(s, 'reveal', { x: px, y: py }); }
    v.hide = 0;
    if (m.heal) a.hp = Math.min(CLASSES[a.cls].hp, a.hp + idiv(dmg * m.heal, 100));
    v.comboDmg += dmg;
    a.ult = Math.min(MAX, a.ult + idiv(dmg * 5, 4));
    v.ult = Math.min(MAX, v.ult + idiv(dmg * 3, 4));
    if (m.restore) a.mag = Math.min(MAX, a.mag + m.restore);
    if (v.shield > 0) {
      const soak = Math.min(v.shield, dmg);
      v.shield -= soak; dmg -= soak;
      ev(s, 'soak', { x: px, y: py });
    }
    v.hp = Math.max(0, v.hp - dmg);
    if (m.slow) v.slow = m.slow;
    if (m.burn) v.burn = m.burn;
    const air = v.y > 0 || v.st === 'launch';
    v.cr = 0;
    if (m.pull && !air && v.hp > 0) {
      set(v, 'pull'); v.tx = a.x + a.face * 40 * P; v.stun = m.stun;
    } else if (m.launch || air || v.hp <= 0) {
      if (v.st === 'launch') v.juggle++;
      set(v, 'launch'); v.vy = m.launch ? m.ky : v.hp <= 0 ? 74 : 56; v.vx = dir * Math.max(22, m.kx); v.y = Math.max(v.y, 1);
    } else if (m.sleep && !v.awake) {                        // cannot be put to sleep again for a few seconds
      set(v, 'sleep'); v.stun = m.sleep; v.vx = 0; v.awake = 360; v.buf = 0; ev(s, 'sleep', { x: px, y: py + 34 });
    } else {
      set(v, 'hit'); v.stun = m.stun; v.vx = dir * m.kx;
    }
    v.face = -dir;
    if (atWall && !m.ranged) a.vx = -dir * idiv(m.kx * 3, 4);
    s.hitstop = v.hp <= 0 ? 26 : m.ult ? 16 : m.big ? 10 : 6;
    ev(s, 'hit', { x: px - dir * 6, y: py, dir, big: !!m.big, ult: !!m.ult, fire: !!m.fire, ice: !!m.ice, zap: !!m.zap, chalk: m === CLASSES.paul.moves.chalk, a: ai, n: v.combo, victim: 1 - ai });
    return true;
  }

  function boxHits(a, v, b) {
    const x0 = a.x + (a.face > 0 ? b[0] : -b[1]) * P, x1 = a.x + (a.face > 0 ? b[1] : -b[0]) * P;
    const y0 = a.y + b[2] * P, y1 = a.y + b[3] * P;
    return x1 > v.x - 13 * P && x0 < v.x + 13 * P && y1 > v.y && y0 < v.y + height(v) * P;
  }

  function begin(s, f, id) {
    const m = CLASSES[f.cls].moves[id];
    if (m.ult) { if (f.ult < MAX) return false; f.ult = 0; }
    else if (m.cost) {
      if (f.mag < m.cost) { ev(s, 'empty', { who: s.f.indexOf(f) }); f.buf = 0; return false; }
      f.mag -= m.cost;
    }
    if (m.ult) f.hide = 0;
    const crouched = id === 'low' || id === 'upper';
    set(f, 'attack'); f.mv = id; f.cr = crouched ? 1 : 0; f.buf = 0;
    if (f.y <= 0) f.vx = 0;
    ev(s, m.ult ? 'ult' : m.skill ? 'cast' : 'swing', { who: s.f.indexOf(f), mv: id, x: idiv(f.x, P), y: idiv(f.y, P) + 46, big: !!m.big });
    return true;
  }

  // Which move does the buffered button mean right now?
  function wanted(f, inp) {
    const sk = CLASSES[f.cls].skills;
    switch (f.buf) {
      case I.LIGHT: return inp & I.D ? 'low' : 'light';
      case I.HEAVY: return inp & I.D ? 'upper' : 'heavy';
      case I.S1: return sk[0];
      case I.S2: return sk[1];
      case I.S3: return sk[2];
      case I.ULT: return sk[3];
    }
    return '';
  }

  function readInput(f, inp, frozen) {
    const pressed = inp & ~f.prev;
    f.prev = inp;
    if (!frozen && f.bt > 0 && --f.bt === 0) f.buf = 0;   // presses wait out the hit freeze
    for (const a of ACTIONS) if (pressed & a) { f.buf = a; f.bt = 9; break; }
    return pressed;
  }

  function special(s, i, f, v, m) {
    const at = f.t === m.start;
    const shoot = (dx, y) => s.proj.push({ k: f.mv, c: f.cls, o: i, x: f.x + f.face * dx * P, y: y * P, d: f.face, t: 0 });
    const place = (k, x, t = 0) => s.proj.push({ k, c: f.cls, o: i, x, y: 0, d: f.face, t, hit: 0 });
    switch (f.mv) {
      case 'chain': {
        const reach = 30 + (f.t - m.start) * 11;
        if (f.t >= m.start && f.t < m.start + m.active && !f.con && boxHits(f, v, [10, reach, 40, 56])) {
          if (strike(s, i, m, f.x)) { f.con = 1; f.t = m.start + m.active; }
        }
        return;
      }
      case 'scales': if (at) { f.shield = 170; f.shieldT = 300; ev(s, 'shield', { who: i, x: idiv(f.x, P), y: 46 }); } return;
      case 'skyfall': {
        if (at) { f.sx = f.x; f.tx = clamp(v.x, WALL * P, (STAGE - WALL) * P); }
        if (f.t >= m.start && f.t < 42) {
          const k = f.t - m.start;                       // 0..29
          f.x = f.sx + idiv((f.tx - f.sx) * k, 29);
          f.y = idiv(4 * 120 * P * k * (29 - k), 29 * 29);
        }
        if (f.t === 42) {
          f.y = 0; ev(s, 'quake', { x: idiv(f.x, P), y: 0 });
          if (Math.abs(v.x - f.x) < 64 * P && v.y < 40 * P) strike(s, i, m, f.x);
        }
        return;
      }
      case 'frost': if (at) shoot(30, 50); return;
      case 'skull': if (at) shoot(30, 48); return;
      case 'javelin': if (at) shoot(34, 54); return;
      case 'glyphs': if (f.t >= m.start && f.t < m.start + 14 && (f.t - m.start) % 6 === 0) shoot(28, [46, 58, 40][idiv(f.t - m.start, 6)]); return;
      case 'hawk':
        if (at) { const x = f.x - f.face * 30 * P; s.proj.push({ k: 'hawk', c: f.cls, o: i, x, y: 134 * P, d: f.face, t: 0, vx: clamp(idiv(v.x - x, 19), -230, 230), vy: -72 }); }
        return;
      case 'roots': if (at) place('roots', v.x); return;
      case 'bones':
        if (at) { s.proj = s.proj.filter(p => !(p.k === 'bones' && p.o === i)); place('bones', clamp(f.x + f.face * 34 * P, WALL * P, (STAGE - WALL) * P)); ev(s, 'raise', { x: idiv(f.x, P) + f.face * 34, y: 0 }); }
        return;
      case 'bear': if (at) { place('bear', f.x - f.face * 70 * P); ev(s, 'roar', {}); } return;
      case 'colossus': if (at) { place('colossus', v.x); ev(s, 'roar', {}); } return;
      case 'abyss': if (at) for (let n = 0; n < 4; n++) place('tentacle', f.x + f.face * (46 + n * 48) * P, -n * 7); return;
      case 'chalk': if (at) shoot(30, 60); return;
      case 'sleep': if (at) shoot(30, 50); return;
      case 'cow':                                          // lifted overhead, then thrown so it comes down where the opponent is now
        if (f.t === 8) ev(s, 'moo', { up: 1 });
        if (at) { const x = f.x + f.face * 12 * P; s.proj.push({ k: 'cow', c: f.cls, o: i, x, y: 72 * P, d: f.face, t: 0, vx: clamp(idiv(v.x - x, 30), -160, 160), vy: 54, hit: 0, land: 0 }); ev(s, 'moo', {}); }
        return;
      case 'cloak': if (at) { f.hide = 170; ev(s, 'blink', { x: idiv(f.x, P), y: 46, dark: 1 }); } return;
      case 'mend': if (at) { f.hp = Math.min(CLASSES[f.cls].hp, f.hp + 130); f.burn = 0; ev(s, 'heal', { x: idiv(f.x, P), y: 46, big: 1 }); } return;
      case 'bloom': if (at) { f.bloom = 240; ev(s, 'heal', { x: idiv(f.x, P), y: 30 }); } return;
      case 'ward': if (at) { f.ward = 170; f.shield = Math.max(f.shield, 80); f.shieldT = 170; ev(s, 'shield', { who: i, x: idiv(f.x, P), y: 46 }); } return;
      case 'dawn':
        if (at) { ev(s, 'dawn', { x: idiv(f.x, P), y: 0 }); if (Math.abs(v.x - f.x) < 98 * P && v.y < 100 * P) strike(s, i, m, f.x); }
        return;
      case 'reaper':
        if (f.t >= m.start && f.t < m.start + m.active) f.vx = Math.abs(v.x - f.x) > 34 * P ? f.face * 88 : 0;
        return;
      case 'ambush':
        if (f.t === 5) ev(s, 'blink', { x: idiv(f.x, P), y: 46, dark: 1 });
        if (f.t === 12) {
          f.x = clamp(v.x - v.face * 34 * P, WALL * P, (STAGE - WALL) * P);
          f.face = v.x >= f.x ? 1 : -1;
          ev(s, 'blink', { x: idiv(f.x, P), y: 46, dark: 1 });
        }
        return;
      case 'blink':
        if (at) {
          ev(s, 'blink', { x: idiv(f.x, P), y: 46 });
          f.x = clamp(f.x + f.dir * 125 * P, WALL * P, (STAGE - WALL) * P);
          f.face = v.x >= f.x ? 1 : -1;
          ev(s, 'blink', { x: idiv(f.x, P), y: 46 });
        }
        return;
      case 'rune':
        if (at) {
          s.proj = s.proj.filter(p => !(p.k === 'rune' && p.o === i));
          s.proj.push({ k: 'rune', c: f.cls, o: i, x: clamp(f.x + f.face * 66 * P, WALL * P, (STAGE - WALL) * P), y: 0, d: 1, t: 0 });
          ev(s, 'rune', { x: idiv(f.x, P) + f.face * 66, y: 0 });
        }
        return;
      case 'starfall': if (at) s.proj.push({ k: 'meteor', c: f.cls, o: i, x: v.x, y: 0, d: f.face, t: 0 }); return;
    }
  }

  function stepFighter(s, i, inp) {
    const f = s.f[i], v = s.f[1 - i], C = CLASSES[f.cls];
    const live = s.phase === 'fight';
    const pressed = readInput(f, inp);
    f.t++;

    if (live) {
      f.mag = Math.min(MAX, f.mag + C.magRegen);
      if (f.st !== 'block' && f.st !== 'roll') f.sta = Math.min(MAX, f.sta + 3);
      if (s.frame % 4 === 0) f.ult = Math.min(MAX, f.ult + 1);
      if (f.burn > 0) { f.burn--; if (f.burn % 20 === 0 && f.hp > 1) { f.hp = Math.max(1, f.hp - idiv(7 * v.power, 100)); ev(s, 'burn', { x: idiv(f.x, P), y: idiv(f.y, P) + 40 }); } }
    }
    if (f.slow > 0) f.slow--;
    if (f.hide > 0) f.hide--;
    if (f.ward > 0) f.ward--;
    if (f.awake > 0) f.awake--;
    if (f.bloom > 0 && live) { f.bloom--; if (f.bloom % 8 === 0 && f.hp > 0) f.hp = Math.min(C.hp, f.hp + 3); }
    if (f.shieldT > 0 && --f.shieldT === 0) f.shield = 0;
    if (f.shield <= 0) f.shieldT = 0;

    const free = f.st === 'idle' || f.st === 'walk' || f.st === 'crouch' || (f.st === 'block' && f.stun <= 0);
    if (free) {
      f.face = v.x >= f.x ? 1 : -1;
      f.vx = 0;
      const want = s.phase === 'finish' && f.buf === I.ULT ? '' : wanted(f, inp);
      const dir = inp & I.R ? (inp & I.L ? 0 : 1) : inp & I.L ? -1 : 0;
      if ((inp & I.BLOCK) && (pressed & (I.L | I.R)) && dir && !(inp & I.D) && f.sta >= ROLL.cost) {
        f.sta -= ROLL.cost; set(f, 'roll'); f.dir = dir; f.cr = 0; f.buf = 0;
        ev(s, 'roll', { x: idiv(f.x, P), y: 0 });
      } else if (want && begin(s, f, want)) {
        f.dir = dir || f.face;
      } else if (inp & I.BLOCK) {
        if (f.st !== 'block') set(f, 'block');
        f.cr = inp & I.D ? 1 : 0;
      } else if (inp & I.U) {
        set(f, 'jump'); f.cr = 0; f.vy = C.jump; f.y = 1; f.vx = dir * (f.slow ? C.jx >> 1 : C.jx);
        ev(s, 'jump', { x: idiv(f.x, P), y: 0 });
      } else if (inp & I.D) {
        if (f.st !== 'crouch') set(f, 'crouch');
        f.cr = 1;
      } else if (dir) {
        if (f.st !== 'walk') set(f, 'walk');
        f.cr = 0;
        const sp = dir === f.face ? C.fwd : C.back;
        f.vx = dir * (f.slow ? sp >> 1 : sp); f.dir = dir;
      } else {
        if (f.st !== 'idle') set(f, 'idle');
        f.cr = 0;
      }
    } else switch (f.st) {
      case 'block':
        f.stun--; f.vx = idiv(f.vx * 7, 8);
        f.cr = inp & I.D ? 1 : 0;
        break;
      case 'jump':
        if (f.buf === I.LIGHT || f.buf === I.HEAVY) begin(s, f, 'air');
        break;
      case 'roll':
        f.vx = f.t < 20 ? f.dir * ROLL.speed : 0;
        if (f.t >= ROLL.total) { set(f, 'idle'); f.vx = 0; }
        break;
      case 'hit':
        f.vx = idiv(f.vx * 7, 8);
        if (--f.stun <= 0) set(f, 'idle');
        break;
      case 'pull': {
        const d = f.tx - f.x;
        if (Math.abs(d) <= 11 * P || f.t > 30) { if (Math.abs(d) <= 11 * P) f.x = f.tx; const st = f.stun; set(f, 'hit'); f.stun = st; f.vx = 0; }
        else f.vx = d > 0 ? 11 * P : -11 * P;
        break;
      }
      case 'launch': break;
      case 'down':
        f.vx = idiv(f.vx * 3, 4);
        if (f.t > 26 && (f.hp > 0 || s.phase === 'finish')) set(f, 'getup');
        break;
      case 'getup': f.vx = 0; if (f.t > 16) set(f, f.hp > 0 ? 'idle' : 'daze'); break;
      case 'sleep': f.vx = 0; if (--f.stun <= 0) { f.stun = 0; set(f, 'idle'); } break;
      case 'daze': f.vx = 0; f.face = v.x >= f.x ? 1 : -1; break;
      case 'attack': {
        const m = moveOf(f);
        if (f.y <= 0) f.vx = idiv(f.vx * 7, 8);
        // Weaving: a blow that connected can flow straight into a stronger one.
        if (f.con && f.buf && m.rank < 4 && f.mv !== 'air') {
          let want = wanted(f, inp);
          if (want === 'light' && f.mv !== 'low') want = 'light2';
          const w = want && C.moves[want];
          if (w && w.rank > m.rank && !(w.ult && s.phase === 'finish') && begin(s, f, want)) { f.dir = inp & I.L ? -1 : inp & I.R ? 1 : f.face; break; }
        }
        if (m.box) {
          if (f.t >= m.start && f.t < m.start + m.active) {
            if (m.multi && f.t > m.start && (f.t - m.start) % m.multi === 0) f.con = 0;
            const last = m.ult && m.multi && f.t >= m.start + m.active - m.multi;      // a flurry ends by launching
            if (!f.con && boxHits(f, v, m.box) && strike(s, i, last ? Object.assign({}, m, { launch: 1 }) : m, f.x)) f.con = 1;
          }
        }
        if (m.skill) special(s, i, f, v, m);
        if (f.st === 'attack' && f.mv !== 'air' && f.t >= m.start + m.active + m.rec) { f.cr = 0; set(f, 'idle'); }
        break;
      }
    }
  }

  function physics(s, px) {      // px: where both stood when the frame began, before any blink
    for (const f of s.f) {
      f.x += f.vx;
      const leaping = f.st === 'attack' && f.mv === 'skyfall';
      if (f.y > 0 && !leaping) {
        f.y += f.vy; f.vy -= GRAV;
        if (f.y <= 0) {
          f.y = 0; f.vy = 0;
          if (f.st === 'launch') { set(f, 'down'); ev(s, 'thud', { x: idiv(f.x, P), y: 0 }); }
          else { set(f, 'idle'); f.vx = 0; ev(s, 'land', { x: idiv(f.x, P), y: 0 }); }
        }
      }
      f.x = clamp(f.x, WALL * P, (STAGE - WALL) * P);
    }
    const [a, b] = s.f;
    const ghost = f => f.st === 'roll' || f.st === 'down' || f.st === 'getup' || f.st === 'launch' || f.mv === 'skyfall' || ((f.mv === 'blink' || f.mv === 'ambush') && f.t < 13);
    if (!ghost(a) && !ghost(b) && Math.abs(a.y - b.y) < 54 * P) {
      const gap = 26 * P, d = b.x - a.x;
      if (Math.abs(d) < gap) {
        const sgn = d === 0 ? (a.face > 0 ? 1 : -1) : d > 0 ? 1 : -1;
        const push = (gap - Math.abs(d)) >> 1;
        a.x = clamp(a.x - sgn * push, WALL * P, (STAGE - WALL) * P);
        b.x = clamp(b.x + sgn * push, WALL * P, (STAGE - WALL) * P);
        const left = gap - Math.abs(b.x - a.x);          // one of them is against the wall
        if (left > 0) {
          if (a.x <= WALL * P || a.x >= (STAGE - WALL) * P) b.x = clamp(b.x + sgn * left, WALL * P, (STAGE - WALL) * P);
          else a.x = clamp(a.x - sgn * left, WALL * P, (STAGE - WALL) * P);
        }
      }
    }
    // Leash: whoever moved away gives the ground back.
    let over = Math.abs(a.x - b.x) - MAXSEP * P;
    if (over > 0) {
      const sgn = a.x < b.x ? 1 : -1;
      const ma = Math.max(0, (px[0] - a.x) * sgn), back = Math.min(over, ma);
      a.x += back * sgn; b.x -= (over - back) * sgn;
    }
  }

  // Things that fly: speed, half-width, and the height they can touch above and below.
  const FLY = { frost: [74, 18, 6], javelin: [104, 22, 4], skull: [50, 17, 9], glyphs: [86, 12, 5], hawk: [0, 20, 14], chalk: [124, 10, 5], sleep: [60, 14, 12] };
  function stepProjectiles(s) {
    const keep = [], made = s.proj;
    s.proj = [];
    for (const p of made) {
      p.t++;
      const v = s.f[1 - p.o], dx = Math.abs(p.x - v.x);
      const id = p.k === 'meteor' ? 'starfall' : p.k === 'tentacle' ? 'abyss' : p.k;
      const m = Object.assign({ ranged: 1 }, CLASSES[p.c].moves[id]);
      let alive = true;
      if (FLY[p.k]) {
        const [sp, w, h] = FLY[p.k];
        if (p.k === 'hawk') { p.x += p.vx; p.y += p.vy; } else p.x += p.d * sp;
        if (p.k === 'skull') p.y += clamp(v.y + idiv(height(v) * P * 3, 5) - p.y, -10, 10);          // drifts toward its target
        if (p.x < -20 * P || p.x > (STAGE + 20) * P || p.y < 4 * P) { alive = false; if (p.k === 'hawk') ev(s, 'land', { x: idiv(p.x, P), y: 0 }); }
        else if (dx < w * P && v.y < p.y + h * P && v.y + height(v) * P > p.y - h * P) {
          if (v.ward > 0 && !untouchable(v)) {                                                         // the Arcanist sends it back
            p.o = 1 - p.o; p.d = -p.d; p.t = 0; if (p.vx) p.vx = -p.vx; if (p.vy) p.vy = -p.vy >> 1;
            ev(s, 'soak', { x: idiv(p.x, P), y: idiv(p.y, P) });
          } else if (strike(s, p.o, m, p.x - p.d * 40 * P)) alive = false;
        }
        if (p.t > 200) alive = false;
      } else if (p.k === 'rune') {
        if (p.t > 480) alive = false;
        else if (p.t > 34 && dx < 20 * P && v.y < 12 * P && strike(s, p.o, m, p.x - p.d)) { alive = false; ev(s, 'blast', { x: idiv(p.x, P), y: 0 }); }
      } else if (p.k === 'meteor') {
        if (p.t >= 46) {
          alive = false; ev(s, 'quake', { x: idiv(p.x, P), y: 0, meteor: 1 });
          if (dx < 52 * P && v.y < 70 * P) strike(s, p.o, m, p.x);
        }
      } else if (p.k === 'roots') {
        if (p.t === 26) { ev(s, 'raise', { x: idiv(p.x, P), y: 0 }); if (dx < 24 * P && v.y < 12 * P) strike(s, p.o, m, p.x); }
        if (p.t > 56) alive = false;
      } else if (p.k === 'bones') {
        if (p.t > 26) {
          p.d = v.x >= p.x ? 1 : -1; p.x += p.d * Math.min(44, dx);
          if (dx < 20 * P && v.y < 50 * P && strike(s, p.o, m, p.x - p.d)) { alive = false; ev(s, 'blast', { x: idiv(p.x, P), y: 0, bone: 1 }); }
        }
        if (p.t > 230) alive = false;
      } else if (p.k === 'bear') {
        p.x += p.d * 94;
        if (!p.hit && dx < 40 * P && v.y < 56 * P && strike(s, p.o, m, p.x - p.d * 60 * P)) { p.hit = 1; ev(s, 'thud', { x: idiv(p.x, P), y: 0 }); }
        if (p.x < -70 * P || p.x > (STAGE + 70) * P) alive = false;
      } else if (p.k === 'cow') {
        if (!p.land) {
          p.x = clamp(p.x + p.vx, 10 * P, (STAGE - 10) * P); p.y += p.vy; p.vy -= 6;
          if (!p.hit && dx < 36 * P && v.y < p.y + 40 * P && v.y + height(v) * P > p.y && strike(s, p.o, m, p.x - p.d * 60 * P)) { p.hit = 1; p.vx = p.vx >> 2; ev(s, 'moo', {}); }
          if (p.y <= 0) {
            p.y = 0; p.land = p.t; ev(s, 'cowland', { x: idiv(p.x, P), y: 0 });
            if (!p.hit && Math.abs(p.x - v.x) < 56 * P && v.y < 24 * P) strike(s, p.o, m, p.x - p.d);
          }
        } else if (p.t > p.land + 44) p.x += p.d * 26;      // gets up, quite unharmed, and wanders off
        if (p.land && (p.t > p.land + 260 || p.x < -40 * P || p.x > (STAGE + 40) * P)) alive = false;
      } else if (p.k === 'colossus') {
        if (p.t < 90) p.x += clamp(v.x - p.x, -18, 18);
        if (p.t === 44 || p.t === 66 || p.t === 88) {
          ev(s, 'slam', { x: idiv(p.x, P), y: 0 });
          if (dx < 56 * P && v.y < 80 * P) strike(s, p.o, p.t === 88 ? m : Object.assign(m, { launch: 0, stun: 28, kx: 6 }), p.x);
        }
        if (p.t > 112) alive = false;
      } else if (p.k === 'tentacle') {
        if (p.t === 10) ev(s, 'raise', { x: idiv(p.x, P), y: 0 });
        if (p.t >= 12 && p.t < 22 && !p.hit && dx < 30 * P && v.y < 96 * P && strike(s, p.o, m, p.x - p.d * 20 * P)) p.hit = 1;
        if (p.t > 46) alive = false;
      }
      if (alive) keep.push(p);
    }
    s.proj = keep.concat(s.proj);
  }

  function beginFinisher(s) {
    const w = s.f[s.winner], v = s.f[1 - s.winner], face = v.x >= w.x ? 1 : -1, gap = FINISH[w.cls].gap * P, edge = WALL * P;
    const vx = face > 0 ? clamp(v.x, edge + gap, (STAGE - 64) * P) : clamp(v.x, 64 * P, STAGE * P - edge - gap);
    s.phase = 'finisher'; s.proj = []; s.fin = { who: s.winner, t: 0, w0: w.x, w1: vx - face * gap, v0: v.x, v1: vx };
    set(w, 'finish'); set(v, 'doom'); w.face = face; v.face = -face;
    for (const f of s.f) { f.vx = f.vy = f.y = f.cr = f.buf = f.hide = f.slow = f.burn = f.bloom = f.ward = f.awake = f.shield = f.shieldT = 0; }
    w.ult = 0; ev(s, 'finisher', { who: s.winner });
  }

  function stepFinisher(s) {
    const n = s.fin, w = s.f[n.who], v = s.f[1 - n.who], k = Math.min(SLIDE, ++n.t);
    w.x = n.w0 + idiv((n.w1 - n.w0) * k, SLIDE); v.x = n.v0 + idiv((n.v1 - n.v0) * k, SLIDE); w.t = v.t = n.t;
    if (n.t >= FINISH[w.cls].len) { s.phase = 'over'; ev(s, 'over', {}); }
  }

  function endRound(s, winner) {
    if (winner < 2 && s.wins[winner] === 1 && s.f[1 - winner].hp <= 0) {      // the match is decided by a knockout
      const v = s.f[1 - winner];
      s.wins[winner]++; s.winner = winner; s.phase = 'finish'; s.timer = FINISH_WINDOW;
      s.proj = s.proj.filter(p => !FLY[p.k] && p.k !== 'rune' && p.k !== 'bones');
      v.shield = v.shieldT = v.ward = v.hide = v.bloom = v.burn = v.slow = 0;
      ev(s, 'finish', { winner });
      return;
    }
    s.phase = 'ko'; s.timer = 190; s.winner = winner;
    if (winner === 2) { s.wins[0]++; s.wins[1]++; if (s.wins[0] > 1 && s.wins[1] > 1) s.wins = [1, 1]; }
    else s.wins[winner]++;
    ev(s, 'ko', { winner });
  }

  function step(s, in0, in1) {
    s.events = [];
    s.frame++;
    if (s.phase === 'over') return s;
    if (s.phase === 'finisher') { stepFinisher(s); return s; }
    if (s.phase === 'finish') { if (s.winner) in0 = 0; else in1 = 0; }        // only the winner still has control
    else if (s.phase !== 'fight') { in0 = 0; in1 = 0; }
    if (s.hitstop > 0) { s.hitstop--; readInput(s.f[0], in0, 1); readInput(s.f[1], in1, 1); return s; }

    if (s.phase === 'intro' && --s.timer <= 0) { s.phase = 'fight'; ev(s, 'fight', {}); }

    // Alternate who goes first so neither phone's player has a hidden edge.
    const first = s.frame & 1, px = [s.f[0].x, s.f[1].x];
    stepFighter(s, first, first ? in1 : in0);
    stepFighter(s, 1 - first, first ? in0 : in1);
    physics(s, px);
    stepProjectiles(s);

    if (s.phase === 'fight') {
      s.clock--;
      const d0 = s.f[0].hp <= 0, d1 = s.f[1].hp <= 0;
      if (d0 || d1) endRound(s, d0 && d1 ? 2 : d0 ? 1 : 0);
      else if (s.clock <= 0) {
        const r = i => idiv(s.f[i].hp * 1000, CLASSES[s.f[i].cls].hp);
        endRound(s, r(0) === r(1) ? 2 : r(0) > r(1) ? 0 : 1);
      }
    } else if (s.phase === 'finish') {
      const w = s.f[s.winner], v = s.f[1 - s.winner];
      if (w.buf === I.ULT) w.bt = 9;                        // an early press is remembered until the loser is up
      if (v.st === 'daze') {
        if (w.buf === I.ULT && w.y <= 0 && (w.st === 'idle' || w.st === 'walk' || w.st === 'crouch' || w.st === 'block')) beginFinisher(s);
        else if (--s.timer <= 0) topple(s, v, 24, v.face * 14);
      }
    } else if (s.phase === 'ko') {
      s.timer--;
      if (s.winner < 2) {
        const w = s.f[s.winner];
        if (s.timer < 120 && (w.st === 'idle' || w.st === 'walk' || w.st === 'crouch' || w.st === 'block')) set(w, 'win');
      }
      if (s.timer <= 0) { if (s.wins[0] > 1 || s.wins[1] > 1) { s.phase = 'over'; ev(s, 'over', {}); } else nextRound(s); }
    }
    return s;
  }

  // ---------------------------------------------------------------- computer opponent
  // Only produces button presses, exactly like a human, so it never bends the rules.
  const LEVELS = {
    // rest: how long it waits after an attack, skill: how often it remembers its skills, power: its damage in percent
    easy:   { think: 40, block: 6,  combo: 0,  aggro: 25, finish: 35,  rest: 55, skill: 30,  power: 50, kind: 1 },
    normal: { think: 32, block: 18, combo: 12, aggro: 40, finish: 60,  rest: 36, skill: 50,  power: 65, kind: 1 },
    hard:   { think: 26, block: 28, combo: 28, aggro: 50, finish: 80,  rest: 24, skill: 70,  power: 75 },
    brutal: { think: 8,  block: 80, combo: 92, aggro: 80, finish: 100, rest: 0,  skill: 100, power: 100 }
  };
  const brain = (seed, level) => ({ seed: seed >>> 0 || 1, level, q: [], wait: 0, seen: '', guard: 0, fin: 0 });

  function think(s, i, b) {
    const L = LEVELS[b.level], f = s.f[i], v = s.f[1 - i];
    const roll = n => { b.seed = (Math.imul(b.seed, 1664525) + 1013904223) >>> 0; return (b.seed >>> 8) % n; };
    const chance = p => roll(100) < p;
    if (s.phase === 'finish') {
      b.q = [];
      if (s.winner !== i || v.st !== 'daze' || v.t < 40) return 0;
      if (!b.fin) b.fin = chance(L.finish) ? 1 : 2;
      if (b.fin === 1) return v.t % 8 < 4 ? I.ULT : 0;
      return Math.abs(v.x - f.x) > 40 * P ? (v.x >= f.x ? I.R : I.L) : v.t % 12 < 3 ? I.LIGHT : 0;
    }
    if (s.phase !== 'fight') { b.q = []; return 0; }
    const toward = v.x >= f.x ? I.R : I.L, away = toward ^ (I.L | I.R);
    const d = Math.abs(v.x - f.x) / P, C = CLASSES[f.cls], far = !!C.ranged;

    // Notice an incoming attack once, then decide whether to defend.
    let threat = '';
    if (v.st === 'attack') {
      const m = CLASSES[v.cls].moves[v.mv], reach = m.reach || (m.box ? m.box[1] + 22 : 0);
      if (d < reach && v.t < m.start + m.active) threat = 'a' + v.mv + (s.frame - v.t - 0);
    }
    for (const p of s.proj) if (p.o !== i) {
      const pd = Math.abs(p.x - f.x) / P;
      if (FLY[p.k] && pd < 80) threat = p.k + '....';
      if (p.k === 'meteor' && p.t > 18 && pd < 60) threat = 'meteor';
      if (p.k === 'roots' && p.t > 8 && p.t < 26 && pd < 30) threat = 'meteor';
      if ((p.k === 'bear' && pd < 120 && !p.hit) || (p.k === 'bones' && p.t > 20 && pd < 60)) threat = p.k + '....';
      if (p.k === 'cow' && !p.land && !p.hit && pd < 130) threat = 'cow....';
      if (p.k === 'colossus' && p.t > 24 && pd < 70) threat = 'giant' + (p.t > 46 ? 2 : 1);
      if (p.k === 'tentacle' && p.t < 14 && pd < 44) threat = 'tentacle';
    }
    if (b.guard > 0) {
      b.guard--;
      const m = v.st === 'attack' && CLASSES[v.cls].moves[v.mv];
      return I.BLOCK | (m && m.low ? I.D : 0);
    }
    if (threat && threat.slice(0, 5) !== b.seen) {
      b.seen = threat.slice(0, 5);
      if (chance(L.block)) {
        b.q = [];
        if (threat[0] === 'm' && f.sta > 300) b.q = [[I.BLOCK, 1], [I.BLOCK | away, 3]];
        else b.guard = 20 + roll(10);
      }
    } else if (!threat) b.seen = '';

    const KEYS = [I.S1, I.S2, I.S3];
    const usable = at => KEYS.filter((k, n) => {
      const m = C.moves[C.skills[n]];
      if (m.flee || f.mag < m.cost + 30 || at < m.ai[0] || at > m.ai[1]) return false;
      if (m.when === 'hurt') return f.hp * 10 < C.hp * 7 && !f.bloom;
      if (m.when === 'noshield') return !f.shield && f.mag > 600;
      if (m.when === 'seen') return !f.hide && f.mag > 600;
      return true;
    });

    // Keep a combo going once something lands.
    if (f.st === 'attack' && f.con && !b.q.length && chance(L.combo)) {
      if (f.mv === 'light' || f.mv === 'low') b.q = [[0, 1], [I.LIGHT, 2]];
      else if (f.mv === 'light2') b.q = [[0, 1], [I.HEAVY, 2]];
      else if (f.mv === 'heavy') b.q = [[0, 1], [f.ult >= MAX ? I.ULT : usable(60)[0] || 0, 2]];
    }

    if (!b.q.length) {
      if (b.wait > 0) { b.wait--; return 0; }
      b.wait = roll(L.think);
      const go = chance(L.aggro), r = roll(100);
      const hold = (k, n) => b.q.push([k, n]), tap = k => b.q.push([k, 3], [0, 2]);
      const ready = chance(L.skill) ? usable(d) : [], skill = ready.length ? ready[roll(ready.length)] : 0, um = C.moves[C.skills[3]];
      const ult = f.ult >= MAX && d >= um.ai[0] && d <= um.ai[1], zone = C.moves.heavy.box[1] + 4;
      const cornered = far && d < 120 && Math.min(f.x, STAGE * P - f.x) / P < 70 && (f.x < v.x) === (f.x < STAGE * P / 2);
      const blink = C.skills.indexOf('blink');
      if (v.hide > 0 && chance(55)) hold(roll(2) ? toward : away, 10 + roll(14));             // loses track of a cloaked foe
      else if (L.kind && (v.st === 'down' || v.st === 'getup' || v.st === 'hit' || v.st === 'sleep')) hold(d < 110 ? away : 0, 18 + roll(16));      // lets you get up
      else if (v.st === 'down' || v.st === 'getup') {
        if (f.cls === 'science' && f.mag > 500 && d < 110 && d > 40) tap(I.S3); else hold(far ? away : toward, 12 + roll(12));
      } else if (cornered && r < 60) {                         // escape past the other fighter
        if (blink >= 0 && f.mag > 300) b.q.push([toward, 1], [toward | KEYS[blink], 3]);
        else if (f.sta > 300) b.q.push([I.BLOCK, 1], [I.BLOCK | toward, 3]);
        else tap(I.D | I.HEAVY);
      } else if (d < 66) {
        if (ult && r < 35) tap(I.ULT);
        else if (blink >= 0 && r < 14 && f.mag > 300) b.q.push([away, 1], [away | KEYS[blink], 3]);
        else if (r < 42) tap(I.LIGHT);
        else if (r < 53) tap(I.D | I.LIGHT);
        else if (r < 64) tap(I.D | I.HEAVY);
        else if (r < 78 && skill) tap(skill);
        else if (r < 86) tap(I.HEAVY);
        else hold(away, 10 + roll(far ? 14 : 4));
      } else {
        if (ult && r < 45) tap(I.ULT);
        else if (skill && r < (far ? 56 : 30)) tap(skill);
        else if (r < 66 && d < zone && zone > 75) tap(I.HEAVY);
        else if (r < 76 && go) b.q.push([toward | I.U, 4], [toward, 19], [I.LIGHT, 3]);
        else if (!far && r < 83 && f.sta > 500) b.q.push([I.BLOCK, 1], [I.BLOCK | toward, 3]);
        else hold(far && d < 130 ? away : toward, 13 + roll(17));
      }
      if (L.rest && b.q.some(q => q[0] & ~15)) b.wait = L.rest + roll(L.think);
    }
    if (!b.q.length) return 0;
    const cur = b.q[0], out = cur[0];
    if (--cur[1] <= 0) b.q.shift();
    return out;
  }

  const api = { I, P, STAGE, MAX, MAXSEP, ROLL, CLASSES, CLASS_IDS, FINISH, FINISH_WINDOW, LEVELS, create, clone, step, brain, think, moveOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
