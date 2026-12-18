// The eight finishers. Each is a short scene driven only by its frame number t, so both
// phones show the same thing. `cue` fires sounds and sparks once; `show` draws frame t.
(function () {
  'use strict';
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const ramp = (t, a, b) => clamp((t - a) / (b - a));                       // 0 before a, 1 after b
  const ease = k => k * k * (3 - 2 * k);
  const HUE = { janitor: ['#0c1a26', '#2f5f80'], science: ['#08180e', '#2f8a2a'], grad: ['#0c0813', '#4d0f26'], dean: ['#0b1430', '#9a7428'], arts: ['#1e0f2e', '#2d5fa8'], librarian: ['#1a152b', '#4a2186'], engineer: ['#1d1406', '#b8701a'], paul: ['#16261c', '#3f6b4a'] };

  // Draw a fighter in any pose without touching the real fight state.
  function actor(g, f, dx, up, o = {}, opt = {}) {
    const a = Object.assign({}, f, { st: 'idle', t: 0, mv: '', vx: 0, vy: 0, cr: 0, con: 0, dir: f.face }, o);
    Sprites.draw(g.ctx, a, g.X(f.x / g.P + dx), g.GROUND - up, opt.still === undefined ? g.frame : opt.still, opt);
  }
  const cast = (mv, t) => ({ st: 'attack', mv, t });
  const won = t => ({ st: 'win', t });

  // --- small pixel-art toolbox for the props (all in screen pixels) ---------------------------
  const INK = '#140d1e';
  const hh = (i, k = 0) => { let h = Math.imul(i * 7919 + k * 104729 + 13, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function disc(c, cx, cy, r, col) { c.fillStyle = col; const R0 = Math.max(0.5, r); for (let y = -Math.floor(R0); y <= Math.floor(R0); y++) { const h = Math.round(Math.sqrt(R0 * R0 - y * y)); if (h > 0) c.fillRect(Math.round(cx - h), Math.round(cy + y), h * 2, 1); } }
  function orb(c, cx, cy, r, ramp) { disc(c, cx, cy, r + 1, INK); disc(c, cx, cy, r, ramp[2]); disc(c, cx - r * 0.12, cy - r * 0.12, r * 0.8, ramp[1]); disc(c, cx - r * 0.35, cy - r * 0.38, Math.max(1, r * 0.3), ramp[0]); }
  function panel(c, x, y, w, h, ramp) { R(c, x - 1, y - 1, w + 2, h + 2, INK); R(c, x, y, w, h, ramp[1]); R(c, x, y, w, 1, ramp[0]); R(c, x, y, 1, h, ramp[0]); R(c, x, y + h - 2, w, 2, ramp[2]); R(c, x + w - 1, y + 1, 1, h - 1, ramp[2]); }
  function line(c, x0, y0, x1, y1, col, s = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); c.fillStyle = col; for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), s, s); }
  // run fn() with the canvas stretched / turned about the point (ax, ay), then moved by (tx, ty)
  function xform(g, ax, ay, o, fn) { const c = g.ctx; c.save(); c.translate(Math.round(ax + (o.tx || 0)), Math.round(ay + (o.ty || 0))); if (o.rot) c.rotate(o.rot); c.scale(o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy); c.translate(-Math.round(ax), -Math.round(ay)); fn(); c.restore(); }
  function clipTo(g, x, y, w, h, fn) { const c = g.ctx; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); fn(); c.restore(); }
  const say = (g, s, x, y, col, size = 1, top) => Stage.text(g.ctx, s, x, y, col, { align: 'center', size, top });
  const at = (g, f, sx) => sx - g.X(f.x / g.P);                                // screen x -> actor() offset
  const WATER = ['#a8e0ff', '#4fa3d8', '#2a6fa8', '#1a3f6a'], SUDS = ['#ffffff', '#d8f2ff', '#a8e0ff'], PAPER = ['#fff8ea', '#e8dcc4', '#c9b99a', '#8a7a5e'];
  const CONFETTI = ['#ff5a6a', '#ffc861', '#5fd0ff', '#8aff7a', '#d08bff', '#ffffff'], PAINT = ['#e04a3c', '#3a7ad8', '#f2c230', '#5fbf4a'], BRICK = ['#c46a4a', '#8c3f2a', '#5a2a1e', '#d8c8b0'];
  const GOLD = ['#fff2a8', '#f2c230', '#c48a1c', '#6a3e0e'], WOOD = ['#d89a5a', '#a8683a', '#734224', '#3e2214'], STEELR = ['#e6ecf2', '#9aa6b6', '#5e6878', '#2c3240'];

  function puddle(c, x, G, r) {
    const ry = Math.max(2, r * 0.2);
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) { const h = Math.round(r * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2))); if (h > 0) R(c, x - h, G + y, h * 2, 1, Math.abs(y) > ry * 0.6 ? WATER[2] : WATER[1]); }
    R(c, x - r * 0.4, G - 1, r * 0.3, 1, WATER[0]); R(c, x + r * 0.2, G + 1, r * 0.15, 1, WATER[0]);
  }
  function bucket(c, bx, G, wob, full) {                                       // yellow mop bucket on castors
    const top = G - 26, sk = wob;
    for (let y = 0; y < 21; y++) { const w = 30 - y * 0.25, X = bx - w / 2 + sk * (21 - y) / 21; R(c, X - 1, top + y, w + 2, 1, INK); R(c, X, top + y, w, 1, y < 3 ? GOLD[0] : y > 16 ? GOLD[2] : GOLD[1]); R(c, X, top + y, 2, 1, GOLD[0]); R(c, X + w - 3, top + y, 3, 1, GOLD[2]); }
    R(c, bx - 15 + sk, top + 6, 30, 2, GOLD[2]); R(c, bx - 15 + sk, top + 13, 30, 1, GOLD[2]);
    if (full) { R(c, bx - 14 + sk, top, 28, 2, WATER[1]); R(c, bx - 8 + sk, top, 6, 1, WATER[0]); }
    R(c, bx + 9 + sk, top - 9, 10, 9, INK); R(c, bx + 10 + sk, top - 8, 8, 7, STEELR[1]); R(c, bx + 10 + sk, top - 8, 8, 2, STEELR[0]); R(c, bx + 10 + sk, top - 3, 8, 2, STEELR[2]);
    for (const dx of [-11, 0, 11]) { R(c, bx + dx - 2, G - 5, 5, 5, INK); R(c, bx + dx - 1, G - 4, 3, 3, STEELR[2]); }
  }
  function wetSign(c, x, G) {                                                   // yellow A-frame "WET" sign
    for (let y = 0; y < 30; y++) { const w = 15 + y * 0.42; R(c, x - w / 2 - 1, G - 31 + y, w + 2, 1, INK); R(c, x - w / 2, G - 31 + y, w, 1, y < 2 ? GOLD[0] : GOLD[1]); R(c, x + w / 2 - 2, G - 31 + y, 2, 1, GOLD[2]); }
    R(c, x - 8, G - 31, 16, 2, INK);
    for (let y = 0; y < 7; y++) R(c, x - y * 0.7, G - 27 + y, y * 1.4 + 1, 1, INK);
    R(c, x, G - 25, 1, 3, GOLD[1]); R(c, x, G - 21, 1, 1, GOLD[1]);
    Stage.text(c, 'WET', x, G - 16, INK, { align: 'center', ink: null });
    R(c, x - 12, G - 2, 4, 2, INK); R(c, x + 8, G - 2, 4, 2, INK);
  }
  function flask(c, x, y, a, liquid = ['#c6ff8a', '#7fe04a', '#3fae2a']) {      // round-bottom flask, turned by a
    const s = Math.sin(a), k = Math.cos(a), P = (dx, dy) => [x + dx * k - dy * s, y + dx * s + dy * k];
    const [nx, ny] = P(0, -7), [cx, cy] = P(0, 0);
    line(c, cx, cy, nx, ny, INK, 4); line(c, cx, cy, nx, ny, '#d8f2ff', 2);
    orb(c, cx, cy, 5, liquid); const [kx, ky] = P(0, -9); R(c, kx - 2, ky - 1, 4, 3, WOOD[1]);
  }
  function paperBall(c, x, y, r, a) {
    orb(c, x, y, r, PAPER);
    for (let i = 0; i < 5; i++) { const q = a + i * 1.3, d = r * (0.25 + hh(i, 9) * 0.5); line(c, x + Math.cos(q) * d, y + Math.sin(q) * d, x + Math.cos(q + 0.9) * d * 0.8, y + Math.sin(q + 0.9) * d * 0.8, PAPER[3]); }
    for (let i = 0; i < 3; i++) { const q = a * 1.1 + i * 2.1; R(c, x + Math.cos(q) * r * 0.5, y + Math.sin(q) * r * 0.5, 2, 1, '#d42a3c'); }
  }
  function bin(c, bx, G, wob) {                                                 // wire waste-paper basket
    for (let y = 0; y < 24; y++) { const w = 16 + y * 0.3, X = bx - w / 2 + wob * (24 - y) / 24, Y = G - 1 - y; R(c, X - 1, Y, w + 2, 1, INK); R(c, X, Y, w, 1, y > 21 ? STEELR[0] : STEELR[2]); for (let i = 2; i < w - 1; i += 4) R(c, X + i, Y, 1, 1, y > 21 ? STEELR[1] : STEELR[1]); if (y % 6 === 3) R(c, X, Y, w, 1, STEELR[1]); }
    R(c, bx - 13 + wob, G - 26, 26, 2, STEELR[0]);
  }
  function scribble(c, x, y, kind, k) {                                          // red-pen marks drawn in over k (0..1)
    const red = '#d42a3c', dk = '#7a0f22';
    if (kind === 'x') { line(c, x - 4, y - 4, x - 4 + 8 * Math.min(1, k * 2), y - 4 + 8 * Math.min(1, k * 2), red, 2); if (k > 0.5) line(c, x + 4, y - 4, x + 4 - 8 * (k - 0.5) * 2, y - 4 + 8 * (k - 0.5) * 2, red, 2); }
    else if (kind === 'o') { const n = Math.round(22 * k); for (let i = 0; i < n; i++) { const q = i / 20 * 6.6; R(c, x + Math.cos(q) * 7, y + Math.sin(q) * 5, 2, 2, red); } }
    else if (kind === 'u') { const n = Math.round(16 * k); for (let i = 0; i < n; i++) R(c, x - 8 + i, y + Math.round(Math.sin(i * 0.9) * 1.5), 1, 2, red); }
    else if (k > 0.3) Stage.text(c, '?', x, y - 4, red, { align: 'center', ink: dk });
  }
  function bigStamp(c, cx, by, w, word, wood = WOOD) {                          // rubber stamp; by = bottom of the rubber
    const L = Math.round(cx - w / 2);
    R(c, L - 1, by - 7, w + 2, 8, INK); R(c, L + 1, by - 6, w - 2, 6, '#b8202c'); R(c, L + 1, by - 6, w - 2, 1, '#e04a3c');
    panel(c, L, by - 28, w, 21, wood);
    R(c, L + 6, by - 24, w - 12, 13, INK); R(c, L + 7, by - 23, w - 14, 11, '#efe6cf');
    Stage.text(c, word, cx, by - 21, '#b8202c', { align: 'center', ink: null });
    panel(c, cx - 7, by - 46, 14, 18, wood); R(c, cx - 9, by - 32, 18, 4, wood[2]);
    orb(c, cx, by - 54, 10, wood);
  }
  function frame(c, x, y, w, h) {                                               // gilded picture frame, (x,y) = top-left
    R(c, x - 1, y - 1, w + 2, 1, INK); R(c, x - 1, y + h, w + 2, 1, INK); R(c, x - 1, y, 1, h, INK); R(c, x + w, y, 1, h, INK);
    for (let i = 0; i < 6; i++) { const col = GOLD[i < 1 ? 0 : i < 3 ? 1 : i < 5 ? 2 : 3]; R(c, x + i, y + i, w - i * 2, 1, col); R(c, x + i, y + h - 1 - i, w - i * 2, 1, col); R(c, x + i, y + i, 1, h - i * 2, col); R(c, x + w - 1 - i, y + i, 1, h - i * 2, col); }
    R(c, x + 6, y + 6, w - 12, 1, INK); R(c, x + 6, y + h - 7, w - 12, 1, INK); R(c, x + 6, y + 6, 1, h - 12, INK); R(c, x + w - 7, y + 6, 1, h - 12, INK);
    for (const [px, py] of [[x + 2, y + 2], [x + w - 5, y + 2], [x + 2, y + h - 5], [x + w - 5, y + h - 5]]) R(c, px, py, 3, 3, GOLD[0]);
  }
  function book(c, x, y, w, h, col, dark) {                                     // a book lying flat, (x,y) = top-left
    R(c, x - 1, y - 1, w + 2, h + 2, INK); R(c, x, y, w, h, col); R(c, x + 2, y + 2, w - 3, h - 4, '#efe6cf');
    for (let i = x + 4; i < x + w - 2; i += 3) R(c, i, y + 3, 1, Math.max(1, h - 6), '#cbbf9f');
    R(c, x, y, 3, h, dark); R(c, x, y, w, 1, '#ffffff33'); R(c, x + 1, y + 1, 1, h - 2, col);
  }
  const BOOKS = [['#b8202c', '#6a0f18'], ['#2a5fb0', '#13305e'], ['#2f8a3a', '#164020'], ['#7a3fa8', '#3e1d5a'], ['#c48a1c', '#6a4410'], ['#2c8a8a', '#124444']];
  const PILE = (() => { const out = []; let y = 0, i = 0; [4, 4, 4, 3, 3, 3, 2, 2, 2, 1].forEach((n, r) => { const h = 8 + (r & 1); for (let k = 0; k < n; k++) { out.push({ dx: Math.round((k - (n - 1) / 2) * 22 + (hh(i, 2) - 0.5) * 6), y, h, w: 19 + Math.floor(hh(i, 1) * 8), col: BOOKS[(i * 5 + r) % BOOKS.length] }); i++; } y += h; }); out.top = y; return out; })();
  function twinkle(c, x, y, r) { if (r <= 0) return; for (const [col, s] of [['#ffc861', 3], ['#fff6c8', 1]]) { R(c, x - r, y - s / 2, r * 2 + 1, s, col); R(c, x - s / 2, y - r * 1.4, s, r * 2.8 + 1, col); } R(c, x - 1, y - 1, 3, 3, '#ffffff'); }

  const SCENE = {
    // The janitor scrubs, the foe slips, melts into the puddle, gets mopped up and wrung into the
    // bucket, and the bucket gets booted off stage. A "WET" sign marks the spot.
    janitor: {
      cue(t, g, w, v) {
        const fc = w.face, bx = w.x - fc * 34;
        if (t >= 20 && t < 72 && (t - 20) % 13 === 0) { g.sfx('roll'); g.puff(7, v.x - fc * 4, 2, SUDS, { rx: 16, dir: 1.57, spread: 1, v1: 1.8, g: -0.02, l0: 20, l1: 44, s1: 4 }); }
        if (t === 46 || t === 66) g.sfx('soak');
        if (t === 74) { g.sfx('swing', { big: 1 }); g.sfx('soak'); }
        if (t === 94) { g.sfx('thud'); g.jolt(8, 3); g.puff(26, v.x, 4, WATER, { dir: 1.57, spread: 1.1, v0: 2, v1: 5, rx: 20, g: 0.16, l1: 30, s1: 4 }); }
        if (t > 112 && t < 164 && t % 6 === 0) { g.puff(2, v.x, 3, SUDS, { rx: 22, dir: 1.57, spread: 0.4, v1: 1.3, g: -0.02, l1: 40, s1: 4 }); if (t % 18 === 0) g.sfx('soak'); }
        if (t >= 166 && t < 204 && (t - 166) % 12 === 0) { g.sfx('roll'); g.puff(4, v.x - fc * 10, 2, WATER, { rx: 10, dir: 1.57, spread: 0.6, v1: 2, g: 0.1 }); }
        if (t === 212) { g.sfx('soak'); g.sfx('land'); g.puff(14, bx, 24, WATER, { dir: 1.57, spread: 0.6, v1: 3, g: 0.14, rx: 6 }); }
        if (t === 222) { g.sfx('blink'); g.puff(8, bx, 26, SUDS, { dir: 1.57, spread: 0.8, v1: 2, g: -0.02, rx: 8 }); }
        if (t === 236) { g.sfx('smack', { big: 1 }); g.jolt(6); }
        if (t > 238 && t < 280 && t % 7 === 0) g.sfx('empty');
        if (t === 256) { g.sfx('land'); g.puff(8, v.x, 2, g.PAL.DUST, { v1: 2, rx: 10, g: 0.05 }); }
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P);
        const pud = Math.max(0, ramp(t, 20, 72) * 22 + ramp(t, 94, 104) * 10 + ramp(t, 112, 164) * 8 - ease(ramp(t, 168, 206)) * 42);
        if (pud > 1) puddle(c, x, G, pud);
        if (t >= 254) wetSign(c, x, G + 1 - Math.max(0, 6 - (t - 254)) * 4);
        if (t < 94) {                                                       // scrubbed, then the slip
          const k = ramp(t, 74, 94); g.shadow(x, 0);
          actor(g, v, 0, Math.sin(k * Math.PI) * 30, { st: t < 74 ? 'daze' : 'held' }, { rot: -ease(k) * 1.5, still: t < 74 ? undefined : 6 });
        } else if (t < 168) {                                               // lying in the puddle, melting into it
          const melt = ramp(t, 116, 164);
          actor(g, v, 0, 0, { st: 'down' }, { tint: melt ? [90, 170, 235] : undefined, rim: melt > 0.3 ? WATER[3] : undefined, dissolve: melt * 1.02 });
        }
        if (t >= 94 && t < 124) say(g, 'SPLOOSH!', x, G - 74 - (t - 94) * 0.4, WATER[0], 1, '#ffffff');
        // the bucket waits behind the janitor; after the wring the foe peeks out of it, then it gets kicked away
        const kk = Math.max(0, t - 236), bx = wx - fc * (34 + kk * 1.2 + kk * kk * 0.12), wob = t >= 212 && t < 236 ? Math.sin((t - 212) * 0.8) * 2 * (1 - ramp(t, 212, 236)) : kk ? Math.sin(kk * 0.9) : 0;
        const turned = t >= 204 && t < 244, mopping = t >= 166 && t < 204, step = ease(ramp(t, 160, 172)) * (1 - ease(ramp(t, 200, 210))) * 26;
        const jpose = t < 16 ? {} : t < 72 ? cast('light', (t - 16) % 13) : t < 100 ? cast('heavy', clamp(t - 72, 0, 14)) : t < 160 ? won(t - 100) : mopping ? cast('light', (t - 166) % 12) : t < 236 ? cast('heavy', t < 214 ? 8 : 14) : t < 250 ? cast('low', clamp(t - 236, 0, 12)) : won(t - 250);
        g.shadow(wx + fc * step, 0);
        actor(g, w, fc * step, 0, Object.assign(jpose, turned ? { face: -fc } : {}));
        if (bx > -60 && bx < c.canvas.width + 60) {
          if (t >= 220) {                                                   // a dazed, soggy head pokes out of the bucket
            const bob = Math.sin((t - 220) * 0.25) * 2 - (t < 228 ? (228 - t) * 2.5 : 0), top = G - 26;
            clipTo(g, bx - 40, 0, 80, top, () => actor(g, v, at(g, v, bx + wob), 2 + bob, { st: 'daze' }, { scale: 0.72, tint: [120, 190, 240], rim: WATER[3] }));
          }
          bucket(c, bx, G, wob, t >= 212);
        }
      }
    },

    // A flask of something bubbly lands on the foe: they turn green, swell up like a balloon,
    // drift into the air on a string, and the science student pops them with a pin. Confetti.
    science: {
      cue(t, g, w, v) {
        const fc = w.face;
        if (t === 26) g.sfx('toss');
        if (t === 46) { g.sfx('crack'); g.sfx('soak'); g.jolt(4); g.puff(30, v.x, 70, ['#e4ff8a', '#7fe04a', '#3fae2a', '#1e6a1a'], { v1: 3.4, ry: 8, g: 0.08, l1: 32, s1: 4 }); }
        if (t > 50 && t < 120 && t % 9 === 0) { g.sfx('soak'); g.puff(2, v.x + Math.sin(t) * 8, 60 + (t - 50) * 0.3, ['#e4ff8a', '#7fe04a', '#ffffff'], { rx: 8, dir: 1.57, spread: 0.4, v1: 1.2, g: -0.03, l1: 40, s0: 2, s1: 4 }); }
        if (t === 84) g.sfx('raise');
        if (t === 112) g.sfx('jump');
        if (t === 170) g.sfx('toss');
        if (t === 188) { g.sfx('blast'); g.sfx('crack'); g.jolt(10, 4); g.puff(70, v.x + fc * 6, 112, CONFETTI, { v0: 1, v1: 5, ry: 14, rx: 14, g: 0.035, l0: 50, l1: 110, s0: 2, s1: 4 }); }
        if (t === 196) g.sfx('heal');
        if (t > 196 && t < 250 && t % 5 === 0) g.puff(1, v.x + fc * 6, 150, CONFETTI, { rx: 70, dir: -1.57, v1: 0.6, g: 0.02, l0: 80, l1: 120, s0: 2, s1: 3 });
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P);
        if (t >= 26 && t < 46) { const k = (t - 26) / 20; flask(c, wx + fc * 14 + (x - wx - fc * 14) * k, G - 74 - Math.sin(k * Math.PI) * 40 + k * 4, (t - 26) * 0.5 * fc); }
        const grn = ramp(t, 46, 70), swell = ease(ramp(t, 80, 124)), lift = ease(ramp(t, 112, 186)) * 56, popped = t >= 188;
        if (!popped) {
          const sway = lift ? Math.sin((t - 112) * 0.07) * 10 * ramp(t, 112, 140) : 0, cx = x + sway, wob = Math.sin(t * 0.2) * 0.04 * swell;
          if (lift > 2) {                                                   // the balloon string
            for (let i = 0; i < 26; i++) R(c, cx + Math.sin(i * 0.5 + t * 0.15) * 2 * (i / 26), G - lift + 2 + i * Math.min(1.5, lift / 26), 1, 2, '#e8dcc4');
          }
          g.shadow(x, lift);
          xform(g, cx, G - lift, { sx: 1 + swell * 0.4 + wob, sy: 1 + swell * 0.06 - wob }, () =>
            actor(g, v, at(g, v, cx), lift, { st: t < 80 ? 'daze' : 'held' }, { tint: grn ? [80 + 40 * (1 - grn), 230, 70] : undefined, rim: grn > 0.5 ? '#1e4a14' : undefined, scale: 1 + swell * 0.08, rot: lift ? Math.sin((t - 112) * 0.05) * 0.18 : 0, still: t > 80 ? 8 : undefined }));
          if (t >= 50 && t < 80 && (t >> 3) & 1) say(g, 'HIC!', x + fc * 18, G - 96, '#c6ff8a');
          if (t >= 170 && t < 188) { const k = (t - 170) / 18; R(c, wx + fc * 10 + (cx - wx - fc * 10) * k - 2, G - 70 - (lift + 44 - 70) * k - 1, 5, 1, STEELR[0]); R(c, wx + fc * 10 + (cx - wx - fc * 10) * k + fc * 3, G - 70 - (lift + 44 - 70) * k - 2, 2, 3, '#e04a3c'); }
        } else {                                                            // pop: a burst ring, then confetti settling to the floor
          const k = t - 188, px = x + fc * 6, py = G - 112;
          if (k < 10) { for (let i = 0; i < 12; i++) { const q = i / 12 * 6.283, r = 8 + k * 4; R(c, px + Math.cos(q) * r, py + Math.sin(q) * r * 0.8, 3, 3, i & 1 ? '#ffffff' : '#c6ff8a'); } say(g, 'POP!', px, py - 6, '#ffffff', 2, '#e4ff8a'); }
          for (let i = 0; i < 46; i++) {
            const sx = px + (hh(i, 1) - 0.5) * 150, fall = Math.min(G - 2, py + (hh(i, 2) - 0.6) * 30 + k * (0.55 + hh(i, 3) * 0.6)), down = fall >= G - 2;
            const xx = sx + (down ? 0 : Math.sin(k * 0.12 + i) * 4); if (k < 4 && hh(i, 4) > 0.3) continue;
            R(c, xx, fall, down ? 3 : (k + i) >> 2 & 1 ? 3 : 1, down ? 1 : 2, CONFETTI[i % CONFETTI.length]);
          }
        }
        g.shadow(wx, 0);
        actor(g, w, 0, 0, t < 12 ? {} : t < 40 ? cast('frost', clamp(t - 12, 0, 14)) : t < 160 ? won(t - 40) : t < 186 ? cast('frost', clamp(t - 160, 0, 14)) : won(t - 186));
        if (t > 200) say(g, 'EUREKA!', wx, G - 118, '#c6ff8a', 2, '#f6ffd0');
      }
    },

    // Red pen everywhere, a giant REJECTED stamp, then the foe is crumpled up and kicked into the bin.
    grad: {
      cue(t, g, w, v) {
        const fc = w.face;
        if (t >= 20 && t < 100 && (t - 20) % 8 === 0) { g.sfx('chalk'); g.jolt(2); g.puff(4, v.x, 50, PAPER, { ry: 24, v1: 2.4, g: 0.04, s0: 2, s1: 4, l1: 30 }); g.puff(3, v.x, 50, g.PAL.BLOOD, { ry: 20, v1: 2, g: 0.04 }); }
        if (t === 104) g.sfx('swing', { big: 1 });
        if (t === 112) { g.sfx('slam'); g.sfx('hit', { big: 1 }); g.jolt(11, 4); g.star(v.x, 50, 30, g.SLASH.grad); g.puff(30, v.x, 40, PAPER, { v1: 4, ry: 30, g: 0.05, s0: 2, s1: 4, l1: 40 }); }
        if (t >= 150 && t < 178 && t % 5 === 0) { g.sfx('chalk'); g.puff(2, v.x, 30, PAPER, { ry: 20, rx: 10, v1: 1.5, g: 0.05 }); }
        if (t === 178) g.sfx('thud');
        if (t === 194) { g.sfx('smack', { big: 1 }); g.sfx('toss'); g.jolt(4); }
        if (t === 222) { g.sfx('land'); g.sfx('block'); g.puff(10, v.x + fc * 62, 20, PAPER, { dir: 1.57, spread: 0.7, v1: 2.4, g: 0.08 }); }
        if (t === 240) g.sfx('heal');
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P), binX = x + fc * 62;
        const MARKS = [[-8, 64, 'x'], [7, 48, 'o'], [-3, 30, 'u'], [10, 72, 'q'], [-10, 44, 'x'], [3, 16, 'u'], [9, 32, 'x'], [-7, 78, 'o'], [1, 56, 'q'], [-9, 22, 'x']];
        const WORDS = [[2, 'SOURCE?', -30, 86], [5, 'NO.', 28, 70], [8, 'WHY?', -26, 52]];
        const crumple = ease(ramp(t, 150, 178)), stampK = ramp(t, 104, 112), stampA = 1 - ramp(t, 150, 166);
        let bw = 0; if (t >= 222 && t < 244) bw = Math.sin((t - 222) * 0.9) * 3 * (1 - ramp(t, 222, 244));
        bin(c, binX, G, bw);
        if (t < 178) {
          const n = Math.floor((t - 20) / 8), k = (t - 20) % 8, hit = t >= 20 && t < 100 && k < 3, cx = x + (hit ? (k & 1 ? 2 : -2) : 0);
          g.shadow(x, 0);
          xform(g, x, G - 40 * crumple, { sx: 1 - crumple * 0.82, sy: 1 - crumple * 0.85, rot: crumple * 5 * fc, ty: 40 * crumple - crumple * 10 }, () => {
            actor(g, v, at(g, v, cx), 0, hit ? { st: 'hit', t: 2 } : { st: 'daze' }, { tint: crumple ? [240, 232, 215] : undefined, still: t > 112 ? 30 : undefined });
            for (let i = 0; i < MARKS.length; i++) { const b = 20 + i * 8; if (t >= b) scribble(c, x + MARKS[i][0], G - MARKS[i][1], MARKS[i][2], ramp(t, b, b + 6)); }
          });
          for (const [i, s, dx, y] of WORDS) { const b = 20 + i * 8; if (t >= b && t < b + 34) { c.globalAlpha = 1 - ramp(t, b + 22, b + 34); say(g, s, x + dx, G - y - (t - b) * 0.3, '#ff7a6b', 1, '#ffffff'); c.globalAlpha = 1; } }
        } else {                                                            // the paper ball: kicked in an arc into the bin
          const k = ramp(t, 194, 222), bxp = x + (binX - x) * k, byp = G - 9 - Math.sin(k * Math.PI) * 74 - k * 8;
          if (t < 222) { g.shadow(bxp, 0); paperBall(c, bxp, byp, 9, (t - 178) * 0.3 * fc); }
          else paperBall(c, binX + bw, G - 27, 9, 2);
          if (t >= 222 && t < 250) say(g, 'SWISH!', binX, G - 56 - (t - 222) * 0.3, '#ffffff', 1, '#ffc861');
        }
        const step = ease(ramp(t, 12, 20)) * (1 - ease(ramp(t, 100, 110))) * 12 + ease(ramp(t, 178, 190)) * (1 - ease(ramp(t, 210, 226))) * 34;
        const gp = t < 14 ? {} : t < 100 ? cast(((t - 20) >> 3) & 1 ? 'light' : 'heavy', clamp((t - 20) % 8 * 2, 0, 14)) : t < 150 ? cast('heavy', clamp(t - 100, 0, 14)) : t < 190 ? { st: 'idle' } : t < 210 ? cast('low', clamp(t - 188, 0, 14)) : won(t - 210);
        g.shadow(wx + fc * step, 0); actor(g, w, fc * step, 0, gp);
        if (t >= 104 && stampA > 0) {                                       // the stamp, slammed on at an angle, over everyone
          const s = 1 + (1 - stampK) * 1.6, sx = x - fc * 6; c.globalAlpha = stampA;
          xform(g, sx, G - 50, { rot: -0.2, sx: s, sy: s }, () => { const L = sx - 54, T = G - 64; R(c, L, T, 108, 28, '#b8202c'); R(c, L + 3, T + 3, 102, 22, '#fff0e8'); R(c, L + 5, T + 5, 98, 18, '#b8202c'); R(c, L + 6, T + 6, 96, 16, '#fff0e8'); Stage.text(c, 'REJECTED', sx, T + 7, '#b8202c', { align: 'center', size: 2, ink: null }); for (let i = 0; i < 14; i++) R(c, L + hh(i, 5) * 104, T + hh(i, 6) * 26, 2, 1, '#fff0e8'); });
          c.globalAlpha = 1;
        }
      }
    },

    // A giant rubber stamp comes down from the sky, flattens the foe into a pancake that reads
    // EXPELLED, and the dean flicks the pancake off stage like a paper frisbee.
    dean: {
      cue(t, g, w, v) {
        const fc = w.face;
        if (t === 20) g.sfx('cast', { mv: 'dawn' });
        if (t === 46 || t === 70) g.sfx('block');
        if (t === 100) g.sfx('whistle');
        if (t === 140) { g.sfx('slam'); g.sfx('quake'); g.jolt(16, 6); g.pop('ring', v.x, g.SLASH.dean); g.vfx.play('impacts/ground-slam', { x: v.x, pal: 'dean', life: 70 }); g.puff(50, v.x, 3, g.PAL.DUST, { v0: 1, v1: 6, rx: 44, g: 0.05, l0: 24, l1: 56, s1: 6 }); g.puff(24, v.x, 4, CONFETTI, { dir: 1.57, spread: 1.2, v1: 4, rx: 40, g: 0.08, l1: 60 }); }
        if (t === 172) g.sfx('raise');
        if (t === 206) g.sfx('jump');
        if (t === 226) { g.sfx('smack', { big: 1 }); g.sfx('toss'); g.jolt(5); }
        if (t === 252) g.sfx('dawn');
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P);
        const hover = G - 98 + Math.sin(t * 0.12) * 3, by = t < 96 ? -80 : t < 120 ? -80 + (hover + 80) * ease(ramp(t, 96, 120)) : t < 134 ? hover - ramp(t, 126, 134) * 10 : t < 140 ? hover - 10 + (G + 10 - hover) * ramp(t, 134, 140) ** 2 : t < 172 ? G + 1 : G + 1 - ease(ramp(t, 172, 204)) * 260;
        const flat = t >= 140;
        if (t >= 60 && t < 140) { const r = 8 + ramp(t, 60, 136) * 34; for (const [k, col] of [[1, '#1c132666'], [0.7, '#1c132699']]) R(c, x - r * k, G - 2, r * 2 * k, 4, col); }
        if (flat) xform(g, x, G, { sy: 0.45 }, () => Stage.text(c, 'EXPELLED', x, G - 6, '#b8202c', { align: 'center', size: 2, ink: '#5a0d12' }));
        if (!flat) { g.shadow(x, 0); actor(g, v, t > 116 && t & 2 ? 1 : 0, 0, { st: t < 116 ? 'daze' : 'held' }, { still: t > 116 ? 4 : undefined }); }
        else if (t < 226) {                                                 // the pancake (peels up a little before the flick)
          const peel = ease(ramp(t, 208, 226)), sy = 0.1 + peel * 0.12 + (t < 148 ? (148 - t) * 0.01 : 0);
          xform(g, x, G, { sx: 1.45, sy, ty: -peel * 6 }, () => actor(g, v, 0, 0, { st: 'held' }, { still: 4 }));
        } else {                                                            // spinning off like a paper frisbee
          const k = t - 226, fx = x + fc * (k * 4.6), fy = G - 8 - k * 2.4 + k * k * 0.004;
          if (fx > -80 && fx < c.canvas.width + 80) xform(g, fx, fy, { sx: 1.45 * Math.cos(k * 0.35), sy: 0.22, rot: Math.sin(k * 0.2) * 0.4 }, () => actor(g, v, at(g, v, fx), G - fy, { st: 'held' }, { still: 4 }));
        }
        if (by > -90 && by < G + 20) bigStamp(c, x, by, 92, 'EXPELLED');
        g.shadow(wx, 0);
        actor(g, w, 0, 0, t < 14 ? {} : t < 136 ? cast('dawn', clamp(t - 14, 0, 21)) : t < 212 ? won(t - 136) : t < 238 ? cast('jabs', clamp(t - 212, 0, 20)) : won(t - 238));
        if (t >= 44 && t < 96) say(g, t < 70 ? 'BY ORDER OF' : 'THE BOARD...', wx, G - 118, '#ffdf7e', 1, '#fffbe0');
      }
    },

    // Four paint balloons, a gilded frame drops over the foe, they turn into a cubist painting,
    // and someone slaps a SOLD sticker on it.
    arts: {
      cue(t, g, w, v) {
        [18, 34, 50, 66].forEach((b, i) => { if (t === b) g.sfx('toss'); if (t === b + 12) { g.sfx('soak'); g.sfx('smack'); g.jolt(3); g.puff(16, v.x, 40 + i * 9, [PAINT[i], PAINT[i], '#ffffff'], { v1: 3, ry: 8, g: 0.1, l1: 28, s1: 4 }); } });
        if (t === 92) g.sfx('swing', { big: 1 });
        if (t === 104) { g.sfx('thud'); g.sfx('slam'); g.jolt(9, 3); g.puff(20, v.x, 2, g.PAL.DUST, { v1: 3, rx: 40, g: 0.05, s1: 5 }); }
        if (t === 124) g.sfx('reveal'); if (t === 136) g.sfx('heal');
        if (t > 124 && t < 160 && t % 4 === 0) g.puff(1, v.x, 50, CONFETTI.slice(0, 5), { rx: 30, ry: 40, v1: 0.8, g: -0.01, l1: 30 });
        if (t === 206) { g.sfx('smack'); g.sfx('coffee'); g.jolt(3); }
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P);
        const FW = 76, FH = 118, fy = t < 84 ? -200 : t < 104 ? -FH - 20 + (G + 4 - FH + FH + 20) * ramp(t, 84, 104) ** 2 - 0 : G + 4 - FH, fl = Math.round(x - FW / 2);
        const fb = t >= 104 ? Math.max(0, 6 - (t - 104)) : 0, cub = ease(ramp(t, 120, 150)), canvasA = ramp(t, 104, 118);
        const splats = [[-6, 70], [7, 52], [-4, 34], [5, 18]];
        const drawFoe = () => {
          g.shadow(x, 0);
          actor(g, v, t > 28 && t < 84 && (t >> 1) & 1 ? 1 : 0, 0, { st: 'daze' }, { still: t >= 104 ? 40 : undefined, tint: t >= 30 ? [[224, 74, 60], [58, 122, 216], [242, 194, 48], [95, 191, 74]][clamp(Math.floor((t - 30) / 16), 0, 3)].map(q => q * 0.6 + 80) : undefined });
          for (let i = 0; i < 4; i++) if (t >= 30 + i * 16) { const [dx, y] = splats[i], q = Math.min(1, (t - 30 - i * 16) / 4); disc(c, x + dx, G - y, 5 * q, PAINT[i]); for (let j = 0; j < 4; j++) disc(c, x + dx + Math.cos(j * 1.7 + i) * 8 * q, G - y + Math.sin(j * 1.7 + i) * 6 * q, 1.5, PAINT[i]); R(c, x + dx - 2, G - y - 3, 2, 1, '#ffffff'); }
        };
        if (t < 104) drawFoe();
        else {                                                              // inside the frame: canvas, then the cubist remix
          const ix = fl + 6, iy = fy + 6, iw = FW - 12, ih = FH - 12;
          clipTo(g, ix, iy, iw, ih, () => {
            c.globalAlpha = canvasA; R(c, ix, iy, iw, ih, '#efe6cf');
            if (cub) { const blocks = [[0, 0, 0.45, 0.3, '#e04a3c'], [0.62, 0.12, 0.38, 0.4, '#3a7ad8'], [0, 0.58, 0.3, 0.42, '#f2c230'], [0.55, 0.72, 0.45, 0.28, '#e04a3c'], [0.3, 0.38, 0.25, 0.2, '#5fbf4a']]; c.globalAlpha = cub; for (const [a, b, ww, hh2, col] of blocks) R(c, ix + a * iw, iy + b * ih, ww * iw, hh2 * ih, col); for (const q of [0.3, 0.6]) R(c, ix + q * iw, iy, 2, ih, INK); for (const q of [0.35, 0.7]) R(c, ix, iy + q * ih, iw, 2, INK); }
            c.globalAlpha = 1;
            if (!cub) drawFoe();
            else {
              const T = [[-7, 4, 0.6], [6, -3, -0.2], [-4, -5, 0.3], [8, 6, -0.5], [-6, 2, 0.15], [5, -6, 0.4]];
              for (let i = 0; i < 6; i++) { const col = i & 1, row = i >> 1, cy = G - 102 + row * 34; clipTo(g, x - 40 + col * 40, cy, 40, 34, () => xform(g, x, cy + 17, { tx: T[i][0] * cub * 1.6, ty: T[i][1] * cub * 1.4, rot: T[i][2] * cub * 0.7 }, () => actor(g, v, 0, 0, { st: 'daze' }, { still: 40, tint: [[224, 74, 60], [58, 122, 216], [242, 194, 48], [95, 191, 74], [208, 139, 255], [255, 200, 97]][i], rim: INK }))); }
              disc(c, x + 3, G - 82, 3, '#ffffff'); disc(c, x + 3, G - 82, 1.5, INK);    // a third eye, for art
            }
          });
        }
        if (fy > -FH - 30) frame(c, fl, Math.round(fy) + fb * 0, FW, FH);
        if (t >= 104) { R(c, x - 27, G + 4, 54, 10, INK); R(c, x - 26, G + 5, 52, 8, GOLD[1]); Stage.text(c, 'UNTITLED', x, G + 5, INK, { align: 'center', ink: null }); }
        if (t >= 206) { const s = Math.min(1, (t - 206) / 4) * 13, sx = fl + FW - 6, sy = Math.round(fy) + 8; disc(c, sx, sy, s + 1, INK); disc(c, sx, sy, s, '#d42a3c'); disc(c, sx - 3, sy - 3, s * 0.3, '#ff7a6b'); if (s > 12) Stage.text(c, 'SOLD', sx, sy - 3, '#ffffff', { align: 'center', ink: null }); }
        for (let i = 0; i < 4; i++) { const b = 18 + i * 16, k = (t - b) / 12; if (k >= 0 && k < 1) { const px = wx + fc * 16 + (x - wx - fc * 16) * k, py = G - 70 - Math.sin(k * Math.PI) * 34 + (70 - splats[i][1]) * k; orb(c, px, py, 4, [PAINT[i] === '#f2c230' ? '#fff2a8' : '#ffffff', PAINT[i], PAINT[i]]); } }
        g.shadow(wx, 0);
        actor(g, w, 0, 0, t < 14 ? {} : t < 84 ? cast('hawk', clamp((t - 14) % 16 + 2, 0, 16)) : t < 196 ? won(t - 84) : t < 210 ? cast('light', clamp(t - 196, 0, 12)) : won(t - 210));
      }
    },

    // An enormous overdue notice, then the whole stacks: books rain down and bury the foe, a
    // dictionary lands on top, and the librarian asks for quiet. The fine keeps going up.
    librarian: {
      cue(t, g, w, v) {
        if (t === 18) g.sfx('cast', { mv: 'skull' });
        if (t === 72) { g.sfx('smack', { big: 1 }); g.jolt(5); g.puff(10, v.x, 52, PAPER, { v1: 2.5, ry: 10, g: 0.05 }); }
        for (let i = 0; i < PILE.length; i++) if (t === 96 + Math.round(i * 4.4) + 14) { g.sfx(i % 3 ? 'land' : 'thud'); g.jolt(2 + (i % 3 === 0 ? 2 : 0)); g.puff(3, v.x + PILE[i].dx, PILE[i].y, g.PAL.DUST, { rx: 8, v1: 1.6, g: 0.05 }); }
        if (t === 214) g.sfx('whistle');
        if (t === 232) { g.sfx('slam'); g.sfx('quake'); g.jolt(14, 5); g.pop('ring', v.x, g.SLASH.librarian); g.puff(40, v.x, 4, g.PAL.DUST, { v0: 1, v1: 5, rx: 46, g: 0.05, l0: 24, l1: 50, s1: 5 }); g.puff(12, v.x, PILE.top + 10, PAPER, { v1: 3, rx: 20, g: 0.04 }); }
        if (t === 250) g.sfx('sleep');
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P);
        const squish = t >= 232 && t < 244 ? Math.sin((t - 232) / 12 * Math.PI) * 0.1 : 0;
        if (t < 240) { g.shadow(x, 0); actor(g, v, 0, 0, { st: t < 96 ? 'daze' : 'held' }, { still: t > 200 ? 3 : undefined }); }
        if (t >= 40) {                                                      // the notice flutters down and sticks to the foe
          const k = ramp(t, 40, 72), nx = x + Math.sin(k * 9) * 18 * (1 - k), ny = -40 + (G - 70 + 40) * ease(k), rot = Math.sin(k * 7) * 0.5 * (1 - k);
          xform(g, nx, ny, { rot, sx: 1, sy: 1 }, () => { const L = nx - 24, T = ny - 14; R(c, L - 1, T - 1, 50, 36, INK); R(c, L, T, 48, 34, '#fff8ea'); R(c, L, T, 48, 9, '#b8202c'); Stage.text(c, 'OVERDUE', nx, T + 1, '#fff8ea', { align: 'center', ink: null }); for (let i = 0; i < 3; i++) R(c, L + 4, T + 13 + i * 5, 40 - i * 9, 1, '#8a7a5e'); R(c, L + 32, T + 23, 12, 8, '#b8202c'); });
        }
        xform(g, x, G, { sy: 1 - squish, sx: 1 + squish * 0.5 }, () => {
          for (let i = 0; i < PILE.length; i++) {
            const b = PILE[i], land = 96 + Math.round(i * 4.4) + 14, k = (t - land + 14) / 14; if (k < 0) continue;
            const bx = x + b.dx - b.w / 2, byLand = G - b.y - b.h;
            if (k < 1) xform(g, bx + b.w / 2, byLand, { ty: -(1 - k * k) * 200, rot: (1 - k) * (i & 1 ? 3 : -3) }, () => book(c, bx, byLand, b.w, b.h, b.col[0], b.col[1]));
            else book(c, bx, byLand, b.w, b.h, b.col[0], b.col[1]);
          }
          if (t >= 214) { const k = ramp(t, 214, 232), dy = G - PILE.top - 18 - (1 - k * k) * 220; book(c, x - 34, dy, 68, 18, '#5a1420', '#2e0a10'); Stage.text(c, 'DICTIONARY', x + 2, dy + 6, GOLD[1], { align: 'center', ink: null }); }
          if (t >= 252) { const fy = G - PILE.top - 18, fx = x + 26; R(c, fx, fy - 18, 1, 18, WOOD[2]); for (let i = 0; i < 9; i++) R(c, fx + 1 + i, fy - 18 + Math.round(Math.sin(g.frame * 0.15 + i * 0.6) * 1.2), 1, 6, i > 6 ? '#d8d0c0' : '#ffffff'); }
        });
        const landed = PILE.filter((b, i) => t >= 96 + Math.round(i * 4.4) + 14).length + (t >= 232 ? 40 : 0);
        if (t >= 80) { const fine = landed >= 40 ? '9999.99' : (0.25 + landed * landed * 3.17).toFixed(2); say(g, 'LATE FEE: ' + fine, x, G - PILE.top - 52, landed >= 40 ? '#ff7a6b' : '#ffc861', 1, '#fff6c8'); }
        g.shadow(wx, 0);
        actor(g, w, 0, 0, t < 12 ? {} : t < 90 ? cast('skull', clamp(t - 12, 0, 22)) : t < 240 ? cast('colossus', clamp(t - 90, 0, 22)) : t < 262 ? cast('skull', clamp(t - 240, 0, 14)) : won(t - 262));
        if (t >= 14 && t < 60) say(g, 'SHHH!', wx + fc * 22, G - 104, '#d08bff', 1, '#f7e6ff');
        if (t >= 246) say(g, 'SHHHHH...', wx, G - 120, '#d08bff', 2, '#f7e6ff');
      }
    },

    // The engineer wires up some dynamite and pushes the plunger: a dud. Then the wrecking ball
    // swings in from off stage and knocks the foe into orbit. Ding.
    engineer: {
      cue(t, g, w, v) {
        const fc = w.face;
        if (t === 22) g.sfx('land'); if (t === 44) g.sfx('rune');
        if (t === 60) g.sfx('block'); if (t === 64) { g.sfx('empty'); g.puff(6, v.x + fc * 14, 6, g.PAL.SMOKE, { v1: 0.8, g: -0.02, rx: 3, s1: 4, l1: 40 }); }
        if (t === 86) g.sfx('whistle');
        if (t === 106) { g.sfx('blast'); g.sfx('hit', { big: 1 }); g.jolt(15, 6); g.star(v.x, 46, 36, g.SLASH.engineer); g.vfx.play('impacts/crit-hit', { x: v.x, up: 20, face: fc, pal: 'engineer' }); g.puff(36, v.x - fc * 6, 40, BRICK, { dir: fc > 0 ? -0.6 : 3.74, spread: 1, v0: 2, v1: 7, ry: 20, g: 0.14, l0: 24, l1: 50, s0: 2, s1: 5 }); g.puff(24, v.x, 4, g.PAL.DUST, { v1: 4, rx: 30, g: 0.04, s1: 5 }); }
        if (t === 176) g.sfx('heal');
        if (t === 200) g.sfx('fight');
      },
      show(t, g, w, v) {
        const c = g.ctx, G = g.GROUND, fc = w.face, x = g.X(v.x / g.P), wx = g.X(w.x / g.P), boxX = wx + fc * 22, dyn = x + fc * 14;
        // wrecking ball on a long chain from a crane off the top of the screen
        const L = 230, px = x + 4 * fc, py = G - 44 - L;
        let th = null;
        if (t >= 84 && t < 106) th = -fc * 1.25 * (1 - ramp(t, 84, 106) ** 2);
        else if (t >= 106) { const k = t - 106; th = fc * 0.5 * Math.sin(k * 0.055) * Math.exp(-k / 140); }
        // the plunger box and the wire to the dynamite
        const wire = ease(ramp(t, 26, 46));
        if (t >= 22) { R(c, Math.min(boxX, boxX + (dyn - boxX) * wire), G + 1, Math.abs(dyn - boxX) * wire, 1, '#2c2430'); if (t < 106 && wire >= 1) { for (let i = 0; i < 3; i++) { R(c, dyn - 5 + i * 3, G - 10, 3, 10, INK); R(c, dyn - 4 + i * 3, G - 9, 1, 9, '#d42a3c'); } R(c, dyn - 5, G - 6, 9, 2, '#2c2430'); R(c, dyn, G - 13, 1, 3, '#e8dcc4'); if (t < 64 && t >> 2 & 1) R(c, dyn, G - 14, 2, 2, '#ffc861'); } }
        if (t >= 22) { const press = t >= 56 ? Math.min(1, (t - 56) / 4) : 0, hy = G - 22 + press * 7; panel(c, boxX - 8, G - 12, 16, 12, WOOD); for (let i = 0; i < 4; i++) R(c, boxX - 7 + i * 4, G - 9, 2, 3, i & 1 ? INK : GOLD[1]); R(c, boxX - 1, hy, 2, G - 12 - hy, STEELR[1]); R(c, boxX - 7, hy - 2, 14, 3, INK); R(c, boxX - 6, hy - 1, 12, 1, STEELR[0]); }
        if (t >= 66 && t < 100) say(g, '...?', x, G - 104, '#ffe9c4');
        // the foe: dazed, then launched into the sky, shrinking to a twinkle
        if (t < 106) { g.shadow(x, 0); actor(g, v, 0, 0, { st: t < 66 ? 'daze' : 'idle' }); }
        else if (t < 172) { const k = ramp(t, 106, 172), e = 1 - (1 - k) ** 2; actor(g, v, fc * e * 72, e * 126, { st: 'launch', vy: 60 }, { scale: 1 - k * 0.9, rot: (t - 106) * 0.32, still: 10 }); }
        if (t >= 170 && t < 200) { const k = (t - 170) / 30; twinkle(c, x + fc * 72, G - 126 - 4, Math.round(Math.sin(k * Math.PI) * 9)); }
        if (th !== null) {
          const bx = px + Math.sin(th) * L, byy = py + Math.cos(th) * L;
          for (let i = 0; i < 40; i++) { const q = i / 40, lx = px + (bx - px) * q, ly = py + (byy - py) * q; if (ly < -4) continue; R(c, lx - 1, ly - 1, 3, 4, INK); R(c, lx, ly, 1, 2, i & 1 ? STEELR[1] : STEELR[0]); }
          orb(c, bx, byy + 18, 18, ['#9aa6b6', '#5e6878', '#2c3240']); R(c, bx - 3, byy - 2, 6, 4, STEELR[2]);
          if (t >= 100 && t < 112) for (let i = 0; i < 6; i++) R(c, bx - fc * (10 + i * 6), byy + 6 + i * 4, 6, 1, '#ffffff');
        }
        g.shadow(wx, 0);
        actor(g, w, 0, 0, t < 14 ? {} : t < 30 ? cast('beam', clamp(t - 14, 0, 10)) : t < 112 ? { st: 'kneel' } : won(t - 112));
        if (t >= 180) say(g, 'DEMOLISHED!', wx, G - 132, '#ffc861', 1, '#fff6c8');
      }
    }
  };

  // Paul works it out on an imaginary blackboard first. The cow is simply the answer.
  const BOARD = [[22, 'FORCE: MASS X COW', -58, 24], [40, 'HEIGHT: PLENTY', -58, 35], [58, 'DRAG: IGNORE', -58, 46], [76, 'COW: SPHERICAL', -58, 57]];
  SCENE.paul = {
    cue(t, g, w, v) {
      if (BOARD.some(b => t === b[0] || t === b[0] + 8)) g.sfx('chalk');
      if (t >= 22 && t < 92 && t % 5 === 0) g.puff(1, w.x + w.face * 30, 84, g.PAL.STEEL, { v1: 0.6, g: 0.03, s1: 2 });
      if (t === 104) g.sfx('whistle'); if (t === 122) g.sfx('moo', { up: 1 });
      if (t === 156) { g.sfx('cowland'); g.sfx('quake'); g.jolt(16, 6); g.pop('ring', v.x); g.vfx.play('impacts/ground-slam', { x: v.x, pal: 'dean', life: 80 }); g.star(v.x, 30, 44, g.SLASH.paul); g.puff(60, v.x, 3, g.PAL.DUST, { v0: 1, v1: 7, rx: 44, g: 0.05, l0: 24, l1: 60, s1: 6 }); }
      if (t === 196) g.sfx('moo', {}); if (t === 226) g.sfx('coffee');
    },
    show(t, g, w, v) {
      const c = g.ctx, x = g.X(v.x / g.P), wx = g.X(w.x / g.P), G = g.GROUND, fall = ramp(t, 108, 156) ** 2, fade = 1 - ramp(t, 160, 190), board = ramp(t, 12, 22) * fade, bx = Math.round((x + wx) / 2);
      if (board > 0) {
        c.globalAlpha = board * 0.9; c.fillStyle = '#8a5f3e'; c.fillRect(bx - 66, 50, 132, 74); c.fillStyle = '#1d3a2c'; c.fillRect(bx - 63, 53, 126, 68); c.globalAlpha = board;
        for (const [at, s, dx, y] of BOARD) { const n = Math.floor(clamp((t - at) / 14) * s.length); if (n > 0) Stage.text(c, s.slice(0, n), bx + dx, y + 35, '#e9f5e6'); }
        c.globalAlpha = 1;
      }
      if (t >= 104 && t < 156) { const r = 12 + fall * 36; g.ellipse(x, G, r, r * 0.24, '#c6ee3c', 3); c.fillStyle = '#1c132699'; c.fillRect(Math.round(x - r), G - 2, Math.round(r * 2), 5); }
      const flat = t >= 156;
      if (!flat) { g.shadow(x, 0); actor(g, v, 0, 0, { st: t < 112 ? 'daze' : 'held' }); }
      else { actor(g, v, -v.face * 8, 0, { st: 'down' }); }
      g.shadow(wx, 0);
      actor(g, w, 0, 0, t < 16 ? {} : t < 96 ? cast('write', 12 + (t % 12 < 6 ? 0 : 1)) : t < 150 ? { st: 'block' } : t < 212 ? won(t - 150) : cast('coffee', clamp(t - 212, 0, 22)));
      if (t >= 108) {
        const squash = flat ? Math.max(0, 1 - (t - 156) / 10) : 0, bob = squash * 5, stand = t > 190;
        Sprites.prop(c, 'cow', t < 156 ? t : stand ? 2004 : 1000 + t - 156, x, flat ? G - 6 + bob : G - 6 - (1 - fall) * 250, w.face, { scale: 1.7, rot: flat ? 0 : (1 - fall) * -0.5 });
        if (t > 200) Stage.text(c, 'Q.E.D.', x, 40, '#c6ee3c', { align: 'center', size: 3, top: '#f6ffd0' });
      }
    }
  };

  const sides = s => [s.f[s.fin.who], s.f[1 - s.fin.who]];
  function tick(s, g) {
    const [w, v] = sides(s), px = f => ({ x: f.x / g.P, face: f.face });
    SCENE[w.cls].cue(s.fin.t, g, px(w), px(v));
  }
  function draw(s, g) {
    const [w, v] = sides(s), t = s.fin.t, c = HUE[w.cls], W = g.ctx.canvas.width, k = ramp(t, 0, 24) * (s.phase === 'over' ? 0.4 : 1);
    g.phase = s.phase;
    for (let i = 0; i < 38; i++) { g.ctx.globalAlpha = k * 0.5 * (1 - i / 38); g.ctx.fillStyle = c[0]; g.ctx.fillRect(0, i * 4 - 10, W, 4); g.ctx.globalAlpha = k * 0.28 * Math.sin(i / 38 * 3.14); g.ctx.fillStyle = c[1]; g.ctx.fillRect(0, i * 4 - 10, W, 4); } g.ctx.globalAlpha = 1;
    SCENE[w.cls].show(t, g, w, v);
  }
  window.Finishers = { tick, draw };
})();
