// Draws whichever arena is chosen (the ten province arenas are painted in arenas.js and arenas2.js) and the pixel lettering.
(function () {
  'use strict';
  const H = 216, GROUND = 182, HORIZON = 150, W = Sim.STAGE;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const layer = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function ridge(seed, w, base, amp, body, lit, snow, jag) {
    return layer(w, H, (g) => {
      const r = rng(seed), pk = []; let x = -40;
      while (x < w + 60) { pk.push([x, base - amp * (0.35 + r() * 0.65)]); x += jag * (0.6 + r() * 0.9); pk.push([x, base - amp * r() * 0.3]); x += jag * (0.5 + r() * 0.6); }
      for (let i = 0; i + 1 < pk.length; i++) {
        const a = pk[i], b = pk[i + 1], down = b[1] > a[1];
        for (let xx = Math.floor(a[0]); xx < b[0]; xx++) {
          const t = (xx - a[0]) / (b[0] - a[0]), y = a[1] + (b[1] - a[1]) * t + (((xx * 7) ^ (xx >> 2)) & 3) * 0.8;
          box(g, down ? lit : body, xx, y, 1, H - y);
          const top = down ? a[1] : b[1], sl = top + amp * 0.2 + ((xx * 5) & 7);
          if (snow && y < sl && top < base - amp * 0.55) box(g, down ? snow : lit, xx, y, 1, sl - y);
        }
      }
    });
  }
  const DUSK = ['#8f7f8c', '#6b5c72', '#4a3f5b', '#332b45'];
  function blocks(g, x, y, w, h, r, shade = 0, STONE = DUSK) {
    for (let yy = 0, row = 0; yy < h; yy += 9, row++) for (let xx = -(row & 1) * 8; xx < w; xx += 16) {
      const x0 = Math.max(0, xx), x1 = Math.min(w, xx + 16), hh = Math.min(9, h - yy); if (x1 <= x0) continue;
      const u = (x0 + x1) / 2 / w, i = Math.min(3, Math.max(0, (u > 0.72 ? 0 : u > 0.34 ? 1 : 2) + shade));
      box(g, STONE[i], x + x0, y + yy, x1 - x0, hh); box(g, STONE[Math.max(0, i - 1)], x + x0, y + yy, x1 - x0 - 1, 1);
      box(g, STONE[3], x + x0, y + yy + hh - 1, x1 - x0, 1); box(g, STONE[3], x + x0, y + yy, 1, hh);
      if (r() > 0.6) box(g, STONE[Math.min(3, i + 1)], x + x0 + 3 + r() * 6, y + yy + 3, 3, 1);
    }
  }
  const FH = H - HORIZON, FW = 1000;
  // flagstones; each row scrolls by its own depth
  const tiles = (tones, lit, dark, spots, fog) => layer(FW, FH, (g) => {
    const r = rng(3); let y = 0, row = 0;
    while (y < FH) {
      const h = Math.round(5 + row * 2.6);
      for (let x = -((row & 1) * 22) - 10; x < FW; x += 44 + (row & 1) * 4) {
        box(g, tones[Math.floor(r() * 4)], x, y, 48, h); box(g, lit, x, y, 47, 1); box(g, dark, x, y + h - 1, 48, 1); box(g, dark, x, y, 1, h);
        for (let k = 0; k < 5; k++) box(g, spots[r() > 0.5 ? 0 : 1], x + 3 + r() * 40, y + 1 + r() * (h - 3), 1 + r() * 4, 1);
        if (r() > 0.82) { let cx = x + 8, cy = y + 1; while (cy < y + h - 1) { box(g, dark, cx, cy, 2, 1); cx += r() > 0.4 ? 2 : -1; cy++; } }
      }
      y += h; row++;
    }
    for (let i = 0; i < 6; i++) { g.globalAlpha = 0.4 - i * 0.06; box(g, fog, 0, i * 2, FW, 2); }
    g.globalAlpha = 1;
  });
  // Flames: at = [x, y, size] in arena space.
  const FLAME = ['#fff0a8', '#ffb03c', '#e85a22', '#8c2a2c'];
  function fire(ctx, at, rx, VW, frame, cols = FLAME) {
    at.forEach(([bx, by, z], k) => {
      const x = Math.round(bx + rx); if (x < -30 || x > VW + 30) return;
      const n = z > 5 ? 9 : 4;
      for (let i = 0; i < n; i++) {
        const t = (frame * 0.035 + i / n + k * 0.4) % 1, w = Math.round((1 - t) * z) + 1, sx = Math.round(Math.sin(t * 7 + i * 2) * z / 3 * t);
        ctx.fillStyle = cols[t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.78 ? 2 : 3]; ctx.fillRect(x - (w >> 1) + sx, Math.round(by - t * z * 2.9), w, z > 5 ? 4 : 2);
      }
    });
  }
  function ground(ctx, f, cam) {
    for (let y = 0; y < FH; y++) {
      const sp = 1 + (y - (GROUND - HORIZON)) * 0.009;
      ctx.drawImage(f, 0, y, FW, 1, Math.round(-(cam - 60) * sp - 120), HORIZON + y, FW, 1);
    }
  }
  // --- choosing an arena: each is built the first time it is seen
  const arenas = [];      // filled by arenas.js and arenas2.js, British Columbia first
  let now = null;
  const set = id => { now = arenas.find(a => a.id === id) || arenas[0]; };
  const draw = (ctx, cam, VW, frame) => { if (!now) now = arenas[0]; if (!now.draw) now.draw = now.build(); now.draw(ctx, cam, VW, frame); };

  // --- 5x7 pixel lettering -----------------------------------------------------
  const G = {};
  ('A0E11111F111111 B1E11111E11111E C0E11101010110E D1E11111111111E E1F10101E10101F F1F10101E101010 G0E11101711110F H1111111F111111 I0E04040404040E J0702020202120C K11121418141211 L1010101010101F M111B1515111111 N11191513111111 O0E11111111110E P1E11111E101010 Q0E11111115120D R1E11111E141211 S0F10100E01011E T1F040404040404 U1111111111110E V11111111110A04 W11111115151B11 X11110A040A1111 Y11110A04040404 Z1F01020408101F ' +
   '00E11131519110E 1040C040404040E 20E11010204081F 31F02040201110E 402060A121F0202 51F101E0101110E 60608101E11110E 71F010204080808 80E11110E11110E 90E11110F01020C :00040400040400 .00000000000404 !04040404040004 -0000001F000000 +0004041F040400 /01010204081010 <02040810080402 >08040201020408 \'04040800000000 ,00000000040408 ?0E110102040004')
    .split(' ').forEach(s => { G[s[0]] = s.slice(1).match(/../g).map(h => parseInt(h, 16)); });
  const width = (s, k = 1) => s.length * 6 * k - k;
  function text(ctx, str, x, y, color, o = {}) {
    const k = o.size || 1, s = String(str).toUpperCase();
    if (o.align === 'center') x -= width(s, k) / 2; else if (o.align === 'right') x -= width(s, k);
    x = Math.round(x); y = Math.round(y);
    const paint = (dx, dy, c, top) => {
      for (let i = 0; i < s.length; i++) {
        const g = G[s[i]]; if (!g) continue;
        for (let r = 0; r < 7; r++) {
          ctx.fillStyle = top && r < 3 ? top : c;
          for (let b = 0; b < 5; b++) if (g[r] >> (4 - b) & 1) ctx.fillRect(x + dx + (i * 6 + b) * k, y + dy + r * k, k, k);
        }
      }
    };
    if (o.ink !== null) { const n = o.ink || '#140d1e', d = k > 2 ? 2 : 1; for (const [a, b] of [[-d, 0], [d, 0], [0, -d], [0, d], [d, d]]) paint(a, b, n); }
    paint(0, 0, color, o.top);
  }

  window.Stage = { draw, text, width, H, GROUND, arenas, set, get now() { return now || arenas[0]; }, kit: { layer, rng, box, ridge, blocks, tiles, fire, ground, W, H, HORIZON, FW, FH, BAYER } };
})();
