// The ten province arenas, part one: a shared campus kit, then British Columbia, Alberta, Saskatchewan, Manitoba and Ontario.
// Part two (arenas2.js) has Quebec, New Brunswick, Nova Scotia, Prince Edward Island and Newfoundland.
// Each arena is painted once into a few layers the first time it is seen; only weather, water, lights and banners move.
(function () {
  'use strict';
  const { layer, rng, box, ridge, blocks, tiles, ground, fire, W, H, HORIZON, FW, FH, BAYER } = Stage.kit, BASE = HORIZON + 8, LW = 680;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), dith = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const pixels = (w, h, fn) => layer(w, h, g => {
    const im = g.createImageData(w, h), d = im.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const c = fn(x, y); if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } }
    g.putImageData(im, 0, 0);
  });
  const ramp = (cols, v, x, y) => { v = Math.max(0, Math.min(cols.length - 1, v)); const i = Math.floor(v); return cols[Math.min(cols.length - 1, i + (v - i > dith(x, y) ? 1 : 0))]; };
  const sky = (hexes, pow, more) => { const c = hexes.map(rgb), s = pixels(480, HORIZON + 10, (x, y) => ramp(c, Math.pow(y / (HORIZON + 10), pow) * (c.length - 1), x, y)); if (more) more(s.getContext('2d')); return s; };
  const ball = (g, cx, cy, r, a, b, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) { const l = (x * 0.6 - y * 0.6) / r; box(g, l > 0.25 ? a : l > -0.25 ? b : c, cx + x, cy + y, 1, 1); } };
  const glow = (g, x, y, r, c, a) => {
    g.globalCompositeOperation = 'lighter'; g.fillStyle = c;
    for (let i = 4; i > 0; i--) { g.globalAlpha = a / i; const q = r * i / 4; for (let k = -q; k < q; k++) { const w = Math.sqrt(q * q - k * k); g.fillRect(Math.round(x - w), Math.round(y + k), Math.round(w * 2), 1); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };
  const back = (ctx, s, VW) => ctx.drawImage(s, Math.round(-(480 - VW) / 2), 0);
  const slide = (ctx, l, cam, k) => ctx.drawImage(l, Math.round(-cam * k - 20), 0);
  const off = (cam, VW, k) => Math.round((VW - LW) / 2 + ((W - VW) / 2 - cam) * k);      // left edge of a landmark layer, whose middle is the arena's middle
  const specks = (n, seed) => { const r = rng(seed); return Array.from({ length: n }, () => [r(), r(), r(), r()]); };
  const wrap = (v, n) => ((v % n) + n) % n;
  const line = (g, x0, y0, x1, y1, c, z = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) box(g, c, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, z, z); };
  // a shaded egg: lit from the top left, dark rim at the bottom right. C = 4 tones, light to dark
  const ell = (g, cx, cy, rx, ry, C, rim = 1) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const u = x / rx, v = y / ry, d = u * u + v * v; if (d > 1) continue;
      const X = Math.round(cx + x), Y = Math.round(cy + y);
      box(g, rim && d > 0.8 && u + v > 0.2 ? C[3] : ramp(C, (u * 0.6 + v) * 1.1 + 1.3 + d * 0.4, X, Y), X, Y, 1, 1);
    }
  };
  // rows narrowing from w0 at the top to w1 at the bottom, light on the left. C = [lit, mid, dark, outline]
  const trap = (g, cx, y, h, w0, w1, C) => {
    for (let i = 0; i < h; i++) { const w = w0 + (w1 - w0) * i / Math.max(1, h - 1), x = cx - w / 2; box(g, C[3] || C[2], x - 1, y + i, w + 2, 1); box(g, C[1], x, y + i, w, 1); box(g, C[0], x, y + i, w * 0.3, 1); box(g, C[2], x + w * 0.72, y + i, w * 0.28, 1); }
  };
  const gradient = (w, h, hexes, pow = 1) => { const c = hexes.map(rgb); return pixels(w, h, (x, y) => ramp(c, Math.pow(y / Math.max(1, h - 1), pow) * (c.length - 1), x, y)); };
  const water = (w, h, hexes, seed, hi, lo) => {
    const l = gradient(w, h, hexes), g = l.getContext('2d'), r = rng(seed);
    for (let i = 0; i < w * h / 50; i++) { const y = Math.floor(r() * h), len = 2 + r() * (3 + y * 0.5); box(g, r() > 0.5 ? hi : lo, r() * w, y, len, 1); }
    return l;
  };
  // a puffy cloud, lit on top: C = [light, mid, shade, dark]
  const cloud = (w, h, C, seed) => layer(w, h, g => {
    const r = rng(seed), base = h - 1, n = Math.max(4, Math.round(w / 9)), puffs = [];
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, R = Math.max(3, h * (0.22 + 0.5 * Math.sin(Math.PI * t) * (0.6 + r() * 0.5))); puffs.push([w * (0.08 + t * 0.84), base - R * 0.55, R]); }
    for (const [cx, cy, R] of puffs) for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      if (x * x + y * y > R * R) continue; const X = Math.round(cx + x), Y = Math.round(cy + y); if (Y > base || Y < 0) continue;
      const v = Y / base * 2.4 + (x * x + y * y > R * R * 0.7 && y < 0 && x < 0 ? -0.6 : 0) + (x / R) * 0.3;
      box(g, ramp(C, v, X, Y), X, Y, 1, 1);
    }
  });
  // drifting glints on water; sp from specks(), the layer's left edge at lo
  const shimmer = (ctx, sp, lo, y0, y1, col, frame, VW, w = LW) => {
    ctx.fillStyle = col;
    for (const [a, b, c, d] of sp) {
      if (Math.sin(frame * (0.03 + c * 0.03) + d * 40) < 0.1) continue;
      const t = b, y = Math.round(y0 + t * (y1 - y0)), x = Math.round(lo + wrap(a * w + Math.sin(frame * 0.02 + d * 9) * 4, w));
      if (x < -10 || x > VW + 10) continue; ctx.fillRect(x, y, 2 + Math.round(c * (3 + t * 6)), 1);
    }
  };
  const gulls = (ctx, n, lo, frame, VW, seed = 1) => {
    for (let k = 0; k < n; k++) {
      const x = Math.round(wrap(lo * 0.5 + k * 151 + seed * 37 + frame * (0.25 + k * 0.06), VW + 60) - 30), y = Math.round(30 + ((k * 29 + seed * 13) % 46) + Math.sin(frame * 0.02 + k * 2) * 5), up = ((frame >> 3) + k) & 1;
      ctx.fillStyle = '#3a4050'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillStyle = '#f4f6f8';
      if (up) { ctx.fillRect(x - 4, y - 2, 1, 1); ctx.fillRect(x - 3, y - 1, 2, 1); ctx.fillRect(x + 2, y - 1, 2, 1); ctx.fillRect(x + 4, y - 2, 1, 1); }
      else { ctx.fillRect(x - 4, y + 1, 1, 1); ctx.fillRect(x - 3, y, 2, 1); ctx.fillRect(x + 2, y, 2, 1); ctx.fillRect(x + 4, y + 1, 1, 1); }
    }
  };
  const rain = (ctx, sp, cam, VW, frame, col) => {
    ctx.fillStyle = col; ctx.globalAlpha = 0.55;
    for (const [a, b, c] of sp) { const x = Math.round(wrap(a * VW - cam * 0.9 - frame * (1.4 + c), VW)), y = Math.round(wrap(b * H + frame * (5 + c * 3), H)), n = 4 + Math.round(c * 5); for (let i = 0; i < n; i++) ctx.fillRect(x + (i >> 2), y - i, 1, 1); }
    ctx.globalAlpha = 1;
  };
  const snowfall = (ctx, sp, cam, VW, frame) => {
    for (const [a, b, c, d] of sp) { const k = 0.6 + c, z = c > 0.85 ? 2 : 1; ctx.fillStyle = c > 0.6 ? '#ffffff' : '#b9cde4'; ctx.fillRect(Math.round(wrap(a * VW - cam - frame * 0.3 * k + Math.sin(frame * 0.02 + d * 9) * 8, VW)), Math.round(wrap(b * H + frame * 0.55 * k, H)), z, z); }
  };
  // a row of big hand-placed peaks: list of [x, top, half width]; C = rock [lit, shade, strata, rim], N = snow [lit, shade]
  const peaks = (w, list, base, C, N) => layer(w, H, g => {
    for (const [cx, top, hw] of list) for (let x = Math.floor(cx - hw); x <= cx + hw; x++) {
      const u = (x - cx) / hw, j = ((x * 7) ^ (x >> 1)) % 3, y = Math.round(top + Math.abs(u) * (base - top) + (Math.abs(u) > 0.04 ? j * 0.8 : 0)), lit = u < 0;
      const sl = top + (base - top) * (0.3 + 0.1 * Math.sin(x * 0.37) + 0.05 * j) * (lit ? 1.1 : 0.9);
      box(g, C[3], x, y - 1, 1, 1);
      for (let yy = y; yy < base + 12; yy++) box(g, yy < sl ? N[lit ? 0 : 1] : (yy + Math.round(u * 46)) % 11 === 0 && (x & 3) ? C[2] : C[lit ? 0 : 1], x, yy, 1, 1);
      box(g, C[1], x, base + 12, 1, H - base - 12);
    }
  });
  const add = (id, name, build, short) => Stage.arenas.push({ id, name, short, build });      // short: fits a 12-letter plate

  // ------------------------------------------------------------------ the campus: two old halls, a clock tower, a portico, lamps, benches and trees
  const bricks = (g, x, y, w, h, C, mortar, r) => {
    box(g, mortar, x, y, w, h);
    for (let yy = 0, row = 0; yy < h; yy += 4, row++) for (let xx = -(row & 1) * 4; xx < w; xx += 8) {
      const x0 = Math.max(0, xx), x1 = Math.min(w, xx + 7); if (x1 <= x0) continue;
      const u = (x0 + x1) / 2 / w, i = (u > 0.86 ? 2 : u > 0.6 ? 1 : 0) + (r() > 0.88 ? 1 : 0);
      box(g, C[Math.min(3, i)], x + x0, y + yy, x1 - x0, Math.min(3, h - yy));
    }
  };
  const wall = (g, x, y, w, h, P, r) => { if (P.brick) bricks(g, x, y, w, h, P.wall, P.mortar, r); else blocks(g, x, y, w, h, r, 0, P.wall); box(g, P.wall[3], x, y, 1, h); box(g, P.wall[3], x + w - 1, y, 1, h); };
  const cornice = (g, x, y, w, T, P) => { box(g, T[1], x, y, w, 5); box(g, T[0], x, y, w, 1); box(g, T[2], x, y + 4, w, 1); box(g, P.wall[3], x + 2, y + 5, w - 4, 1); };
  function win(g, x, y, P, lit, arch, h = 15) {
    const T = P.trim, ins = i => !arch || i > 2 ? 0 : arch === 'point' ? [4, 3, 2, 1][i + 1] : [3, 1, 0, 0][i + 1];
    for (let i = -1; i <= h; i++) {
      const k = ins(i); box(g, T[2], x - 1 + k, y + i, 11 - k * 2, 1);
      if (i >= 0 && i < h) box(g, lit ? (i < h * 0.45 ? '#ffeaa8' : '#f2b45c') : P.glass[i < 4 ? 1 : 0], x + k, y + i, 9 - k * 2, 1);
    }
    if (!lit) { box(g, P.glass[2], x + 1, y + 4, 1, 3); box(g, P.glass[2], x + 6, y + 9, 1, 2); }
    box(g, T[1], x + 4, y + 1, 1, h - 1); box(g, T[1], x, y + 6, 9, 1);
    box(g, T[0], x - 2, y + h, 13, 1); box(g, T[2], x - 2, y + h + 1, 13, 1);
  }
  function door(g, cx, P) {
    const T = P.trim;
    for (let i = -2; i < 26; i++) { const k = i < 4 ? [6, 3, 2, 1, 0, 0][i + 2] : 0; box(g, T[i < 0 ? 0 : 1], cx - 9 + k, 115 + i, 18 - k * 2, 1); if (i >= 1) box(g, i < 4 ? '#2a1a18' : '#5a3424', cx - 7 + k, 115 + i, 14 - k * 2, 1); }
    box(g, '#3a2018', cx, 119, 1, 21); for (let x = cx - 6; x < cx + 7; x += 3) box(g, '#4a2a1e', x, 121, 1, 19); box(g, '#e0b84a', cx - 2, 130, 1, 2); box(g, '#e0b84a', cx + 2, 130, 1, 2);
    for (let s = 0; s < 3; s++) { box(g, T[1], cx - 12 - s * 3, 140 + s * 3, 24 + s * 6, 3); box(g, T[0], cx - 12 - s * 3, 140 + s * 3, 24 + s * 6, 1); }
  }
  function roof(g, x, w, y, h, P, r) {      // a hipped roof with copper seams and dormers, seen from the front
    const R = P.roof;
    for (let i = 0; i < h; i++) {
      const k = i * 1.15, x0 = x + k, x1 = x + w - k, yy = y - i - 1;
      for (let xx = Math.floor(x0); xx < x1; xx++) { const u = (xx - x0) / (x1 - x0); box(g, xx - Math.floor(x0) < 1 || xx >= x1 - 1 ? R[3] : (xx & 3) === 0 || i % 7 === 6 ? R[2] : u < 0.3 ? R[0] : R[1], xx, yy, 1, 1); }
    }
    box(g, R[3], x + h * 1.15, y - h - 1, w - h * 2.3, 1);
    for (let dx = x + 18; dx < x + w - 22; dx += 30) {      // dormers
      const dy = y - 4; for (let i = 0; i < 6; i++) box(g, i ? R[1] : R[3], dx - 1 + i, dy - 13 + (5 - i), 14 - i * 2, 1);
      box(g, P.trim[2], dx, dy - 8, 12, 8); box(g, P.trim[1], dx + 1, dy - 8, 10, 7); box(g, P.glass[1], dx + 3, dy - 6, 6, 5); box(g, P.lit && r() < P.lit ? '#ffd884' : P.glass[0], dx + 3, dy - 4, 6, 3); box(g, P.trim[1], dx + 5, dy - 6, 1, 5);
    }
  }
  function hall(g, x, w, top, P, r, o) {
    if (o.roof === 'pitch') roof(g, x - 4, w + 8, top - 4, 22, P, r);
    wall(g, x, top, w, BASE - top, P, r); cornice(g, x - 2, top - 4, w + 4, P.trim, P);
    if (o.roof === 'flat') for (let i = x - 2; i < x + w; i += 8) { box(g, P.trim[2], i - 1, top - 10, 7, 6); box(g, P.trim[1], i, top - 9, 5, 5); box(g, P.trim[0], i, top - 9, 5, 1); }
    box(g, P.trim[1], x, top + 30, w, 2); box(g, P.trim[0], x, top + 30, w, 1);
    const n = Math.floor((w - 8) / 16), x0 = x + (w - n * 16) / 2 + 3, mid = (n - 1) / 2;
    for (let y = top + 8; y + 16 < 138; y += 32) for (let i = 0; i < n; i++) { if (o.door && Math.abs(i - mid) < 1 && y + 16 > 112) continue; win(g, Math.round(x0 + i * 16), y, P, r() < (P.lit || 0), o.arch); }
    box(g, P.trim[1], x, 140, w, 10); box(g, P.trim[0], x, 140, w, 1); box(g, P.trim[2], x, 143, w, 1);
    if (o.door) door(g, Math.round(x0 + mid * 16 + 4), P);
  }
  function tower(g, cx, w, top, P, r) {
    const x = cx - w / 2, R = P.roof, st = top - 26, sh = 30;
    for (let i = 0; i < sh; i++) { const q = (w - 4) / 2 * (1 - i / sh) + 0.5, yy = st - 5 - i; box(g, R[3], cx - q - 1, yy, q * 2 + 2, 1); box(g, R[1], cx - q, yy, q * 2, 1); box(g, R[0], cx - q, yy, q * 0.6, 1); box(g, R[2], cx + q * 0.4, yy, q * 0.6, 1); if (i % 6 === 5) box(g, R[2], cx - q, yy, q * 2, 1); }
    box(g, P.trim[2], cx, st - sh - 12, 1, 8); ball(g, cx, st - sh - 6, 2, '#fff0a0', '#e0b040', '#8a6020');
    for (const d of [-1, 1]) { const px = cx + d * (w / 2 - 2); for (let i = 0; i < 12; i++) box(g, i < 2 ? R[3] : R[i < 6 ? 0 : 1], px - (i >> 2) - 1, st - 5 - 12 + i, (i >> 2) * 2 + 2, 1); }      // little pinnacles
    wall(g, x + 2, st, w - 4, 26, P, r); cornice(g, x, st - 5, w, P.trim, P);
    ball(g, cx, st + 13, 8, P.trim[2], P.trim[2], P.trim[2]); ball(g, cx, st + 13, 7, '#fbf6e6', '#ece2c8', '#c8bc9e');      // the clock face; its hands move
    for (let k = 0; k < 12; k++) { const a = k / 6 * Math.PI; box(g, '#4a4040', cx + Math.cos(a) * 6 - 0.5, st + 13 + Math.sin(a) * 6 - 0.5, 1, 1); }
    wall(g, x, top, w, BASE - top, P, r); cornice(g, x - 2, top - 4, w + 4, P.trim, P);
    for (let y = top + 8; y < 120; y += 30) win(g, Math.round(cx - 4), y, P, r() < (P.lit || 0) * 0.6, 'round', 18);
    box(g, P.trim[1], x, 140, w, 10); box(g, P.trim[0], x, 140, w, 1);
  }
  function portico(g, cx, n, top, P) {
    const T = P.trim, sp = 15, span = (n - 1) * sp, pw = span + 22;
    box(g, P.wall[3], cx - span / 2 - 6, top, span + 12, 140 - top);
    door(g, cx, P); for (const d of [-1, 1]) win(g, cx + d * 15 - 4, top + 12, { ...P, trim: [T[1], T[2], P.wall[3]] }, 0, 'round');
    for (let k = 0; k < n; k++) {
      const X = Math.round(cx - span / 2 + k * sp - 3);
      for (let c = 0; c < 7; c++) box(g, [T[2], T[0], T[0], T[1], T[1], T[2], T[2]][c], X + c, top + 3, 1, 134 - top);
      box(g, T[0], X - 2, top, 11, 2); box(g, T[2], X - 2, top + 2, 11, 1); box(g, T[1], X - 1, 134, 9, 5); box(g, T[0], X - 1, 134, 9, 1);
    }
    box(g, T[1], cx - pw / 2, top - 8, pw, 8); box(g, T[0], cx - pw / 2, top - 8, pw, 1); box(g, T[2], cx - pw / 2, top - 1, pw, 1); box(g, T[2], cx - pw / 2 + 2, top - 5, pw - 4, 1);
    for (let i = 0; i < 16; i++) { const q = pw / 2 * (1 - i / 16); box(g, T[2], cx - q - 1, top - 9 - i, q * 2 + 2, 1); box(g, T[1], cx - q, top - 9 - i, q * 2, 1); box(g, T[0], cx - q, top - 9 - i, 2, 1); if (q > 8 && i > 1) box(g, P.wall[2], cx - q + 6, top - 9 - i, q * 2 - 12, 1); }
    ball(g, cx, top - 16, 3, '#fff0a0', '#e0b040', '#8a6020');
  }
  const IRON = '#1e1e28', IRON2 = '#44445a';
  function lamp(g, x, side, P) {
    box(g, IRON, x - 1, 96, 3, 54); box(g, IRON2, x - 1, 96, 1, 54);
    box(g, IRON, x - 3, 140, 7, 10); box(g, IRON2, x - 3, 140, 7, 1); box(g, IRON, x - 2, 134, 5, 6);
    box(g, IRON, x - 5, 83, 11, 2); box(g, IRON, x - 3, 81, 7, 2); box(g, IRON, x, 78, 1, 3);
    box(g, P.night ? '#ffe7a0' : '#cfdfe4', x - 4, 85, 9, 9); box(g, P.night ? '#fffbe0' : '#f4fbff', x - 3, 86, 2, 6); box(g, IRON, x, 85, 1, 9); box(g, IRON, x - 4, 93, 9, 1);
    box(g, IRON, x - 2, 94, 5, 2);
    box(g, IRON, side > 0 ? x + 1 : x - 13, 101, 13, 2); box(g, IRON, side > 0 ? x + 12 : x - 13, 99, 2, 2);
  }
  function bench(g, x) {
    const A = '#a8764a', B = '#7a4e32', C = '#4a2e22';
    for (const d of [-13, 11]) { box(g, IRON, x + d, 130, 2, 20); box(g, IRON, x + d - 1, 147, 4, 3); }
    box(g, A, x - 16, 130, 32, 2); box(g, C, x - 16, 132, 32, 1); box(g, A, x - 16, 134, 32, 2); box(g, C, x - 16, 136, 32, 1);
    box(g, A, x - 17, 140, 34, 2); box(g, B, x - 17, 142, 34, 1); box(g, C, x - 17, 143, 34, 1);
  }
  function balustrade(g, x0, x1, P) {
    const T = P.trim;
    box(g, T[2], x0, 146, x1 - x0, 4); box(g, T[1], x0, 146, x1 - x0, 1);
    for (let x = x0 + 3; x < x1 - 3; x += 5) { box(g, T[2], x, 136, 3, 10); box(g, T[1], x, 136, 2, 10); box(g, T[0], x, 137, 1, 2); box(g, T[2], x + 1, 140, 1, 2); box(g, T[0], x, 143, 1, 2); }
    box(g, T[1], x0, 132, x1 - x0, 4); box(g, T[0], x0, 132, x1 - x0, 1); box(g, T[2], x0, 135, x1 - x0, 1);
    for (let x = x0; x <= x1 - 8; x += 56) { box(g, T[2], x, 128, 9, 22); box(g, T[1], x, 128, 8, 22); box(g, T[0], x, 128, 2, 22); box(g, T[0], x - 1, 126, 11, 2); box(g, T[2], x - 1, 128, 11, 1); }
  }
  function leafy(g, x, y, R, C, r, trunk = ['#7a5a40', '#4e3628', '#2e2020']) {
    const th = R * 1.5, cy = y - th - R * 0.55;
    for (let i = 0; i < th + R * 0.4; i++) { const w = 3 + Math.max(0, i - th + 8) * 0.3 + (i > th - 3 ? 2 : 0); box(g, trunk[2], x - w / 2 - 1, y - i, w + 2, 1); box(g, trunk[1], x - w / 2, y - i, w, 1); box(g, trunk[0], x - w / 2, y - i, 1, 1); }
    for (const d of [-1, 1]) line(g, x, cy + R * 0.6, x + d * R * 0.6, cy - R * 0.1, trunk[1], 2);
    const cl = []; for (let i = 0; i < 40; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * R, X = x + Math.cos(a) * q * 1.15, Y = cy + Math.sin(a) * q * 0.85; cl.push([X, Y, 5 + r() * 7, (Y - cy) / R * 1.3 + (X - x) / R * 0.6 + 1.3]); }
    for (const [X, Y, z] of cl) box(g, C[3], X - z / 2 - 1, Y - z / 3 - 1, z + 2, z * 0.66 + 2);
    cl.sort((a, b) => b[3] - a[3]);
    for (const [X, Y, z, v] of cl) { const l = Math.max(0, Math.min(3, Math.round(v))); box(g, C[l], X - z / 2, Y - z / 3, z, z * 0.66); box(g, C[Math.max(0, l - 1)], X - z / 2 + 1, Y - z / 3, z * 0.6, 1); }
    if (C[4]) for (let i = 0; i < 10; i++) box(g, C[4], x + (r() - 0.5) * R * 2, cy + (r() - 0.5) * R * 1.4, 2, 2);      // blossoms or berries
  }
  function pine(g, x, y, h, C, snow) {      // C = [lit, mid, dark, trunk]
    box(g, C[3], x - 1, y - 6, 3, 7);
    for (let i = 0; i < h; i++) { const w = 1 + (i % 10) * 0.85 + i * 0.2, yy = y - h + i - 5; box(g, C[2], x - w - 1, yy, w * 2 + 2, 1); box(g, C[1], x - w, yy, w * 1.4, 1); if (i % 10 < 3) box(g, snow || C[0], x - w * 0.9, yy, w * (snow ? 1.4 : 0.7), 1); }
  }
  // snow on everything that faces the sky
  const snowCap = (c, a = [236, 242, 252], b = [180, 198, 224]) => {
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width;
    for (let x = 0; x < w; x++) for (let y = 1; y < c.height - 3; y++) {
      const i = (y * w + x) * 4; if (!d[i + 3] || d[i - w * 4 + 3]) continue;
      for (let k = 0; k < 3; k++) { const j = i + k * w * 4; if (!d[j + 3]) break; const s = k < 2 ? a : (x * 7 + y) & 2 ? b : null; if (s) { d[j] = s[0]; d[j + 1] = s[1]; d[j + 2] = s[2]; } }
    }
    g.putImageData(im, 0, 0);
  };
  // a banner, 10 x 24, from a function of (u, v) giving a colour; the tail is cut into a swallowtail
  const banner = fn => pixels(10, 24, (u, v) => v > 19 && Math.abs(u - 4.5) < (v - 19) * 1.1 ? null : rgb(u === 0 || v === 0 ? shade(fn(u, v)) : fn(u, v)));
  const shade = h => '#' + rgb(h).map(v => Math.round(v * 0.7).toString(16).padStart(2, '0')).join('');
  const HALO = layer(56, 56, g => glow(g, 28, 28, 26, '#b87a30', 0.55));
  const LAMPS = [[194, 1], [406, -1]];
  function campus(P) {
    const r = rng(P.seed || 11);
    let base = layer(W, H, g => {
      hall(g, -6, 134, 70, P, r, { roof: 'pitch', arch: P.arch || 'point', door: true });
      tower(g, 121, 30, 58, P, r);
      hall(g, 468, 140, 78, P, r, { roof: P.roofR || 'flat', arch: 'round' });
      portico(g, 524, 4, 94, P);
    });
    if (P.flip) { const b = base; base = layer(W, H, g => { g.translate(W, 0); g.scale(-1, 1); g.drawImage(b, 0, 0); }); }
    const main = layer(W, H, g => {
      g.drawImage(base, 0, 0);
      balustrade(g, 128, 472, P);
      for (const [x, s] of [[158, 1], [442, -1]]) { if (P.tree === 'pine') { pine(g, x, BASE - 8, 74, P.leaf, P.snow ? '#e4eefa' : null); pine(g, x + s * 16, BASE - 8, 46, P.leaf, P.snow ? '#e4eefa' : null); } else leafy(g, x, 150, 22, P.leaf, r); }
      for (const [x, s] of LAMPS) lamp(g, x, s, P);
      bench(g, 240); bench(g, 360);
      if (P.extra) P.extra(g, r);
    });
    if (P.snow) snowCap(main);
    main.clock = P.flip ? W - 121 : 121; main.art = banner(P.banner); main.P = P;
    return main;
  }
  // per frame: banners sway, the clock keeps real time, lamps glow at night. Call after ground().
  function campusFX(ctx, main, cam, VW, frame) {
    const P = main.P, ox = Math.round(-cam);
    for (const [x, s] of LAMPS) {
      const bx = (s > 0 ? x + 2 : x - 12) + ox; if (bx < -16 || bx > VW + 4) continue;
      for (let j = 0; j < 24; j++) ctx.drawImage(main.art, 0, j, 10, 1, bx + Math.round(Math.sin(frame * 0.05 + j * 0.22 + x) * j / 23 * 1.6), 103 + j, 10, 1);
    }
    const cx = main.clock + ox, cy = 45;
    if (cx > -10 && cx < VW + 10) {
      const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
      ctx.fillStyle = '#2a2024';
      for (const [t, n] of [[h / 12, 3], [m / 60, 5]]) { const a = t * 6.2832 - 1.5708; for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(cx + Math.cos(a) * i), Math.round(cy + Math.sin(a) * i), 1, 1); }
    }
    if (P.night) {
      ctx.globalCompositeOperation = 'lighter';
      for (const [x] of LAMPS) { const X = x + ox; ctx.globalAlpha = 0.75 + 0.06 * Math.sin(frame * 0.1 + x); ctx.drawImage(HALO, X - 28, 61); ctx.globalAlpha = 0.45; ctx.drawImage(HALO, X - 36, 151, 72, 16); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }
  Stage.uni = { peaks, LW, BASE, rgb, dith, pixels, ramp, sky, ball, glow, back, slide, off, specks, wrap, line, ell, trap, gradient, water, cloud, shimmer, gulls, rain, snowfall, add, campus, campusFX, leafy, pine, bricks, win };

  // province colours
  const BLUE = '#2a4aa8', GOLD = '#f2c23a', WHITE = '#f4f4f0', RED = '#d8343a', GREEN = '#2e8a4a';

  // ------------------------------------------------------------------ British Columbia: the suspension bridge over the inlet, North Shore peaks, sunset and rain
  add('bc', 'BRITISH COLUMBIA UNIVERSITY', () => {
    const s = sky(['#2a2452', '#43306a', '#6c3c74', '#a24c6e', '#d2665e', '#ee8e5a', '#f8bc78'], 1.1, g => {
      glow(g, 140, 98, 40, '#a8502a', 0.3); ball(g, 140, 98, 12, '#fff4c0', '#ffd884', '#f6b068');
      const r = rng(3); for (let i = 0; i < 13; i++) { const x = r() * 480, y = 16 + r() * 86, l = 40 + r() * 100; box(g, '#4e2e62', x, y, l, 2); box(g, '#f09a72', x + 6, y + 2, l * 0.7, 1); box(g, '#94466a', x + 3, y - 1, l * 0.6, 1); }
    });
    const far = ridge(31, 600, 130, 66, '#4a3462', '#6a4678', '#f2b8b0', 56), mid = ridge(44, 680, 134, 28, '#1e2440', '#2a3050', null, 24);
    { const g = mid.getContext('2d'), r = rng(5); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 110; i++) box(g, r() > 0.5 ? '#ffd47a' : '#f4a860', r() * 680, 114 + r() * 24, 1, 1); }
    const T1 = 270, T2 = 410, TOP = 52, DECK = 106, A = 150, B = 556, TW = ['#86c49c', '#4a8a6a', '#2c5e48', '#142a24'];
    const cab = x => x < T1 ? DECK - 2 + (TOP - DECK + 2) * Math.pow((x - A) / (T1 - A), 1.25) : x > T2 ? DECK - 2 + (TOP - DECK + 2) * Math.pow((B - x) / (B - T2), 1.25) : DECK - 3 - (DECK - 3 - TOP) * Math.pow((x - (T1 + T2) / 2) / ((T2 - T1) / 2), 2);
    const land = layer(LW, H, g => {
      const r = rng(12);
      g.drawImage(water(LW, 34, ['#f2a86c', '#c86a6c', '#80426e', '#4a3060', '#2c2648'], 6, '#f8c08a', '#3a2a52'), 0, 122);
      for (let y = 0; y < 30; y += 2) box(g, y < 12 ? '#ffe2a0' : '#f2a06a', 172 - y * 0.6 + ((y * 7) % 5), 123 + y, 10 + y * 0.8 - ((y * 3) % 4), 1);      // the sun on the water
      for (let x = 556; x < LW; x++) { const t = 120 - (x - 556) * 0.06 - Math.sin(x * 0.2) * 1.5 - ((x * 5) & 3); box(g, '#16202e', x, t, 1, 130 - t); }      // north shore
      const leg = x => { box(g, TW[3], x - 1, TOP - 1, 7, 128 - TOP); box(g, TW[1], x, TOP, 5, 128 - TOP); box(g, TW[0], x, TOP, 1, 128 - TOP); box(g, TW[2], x + 4, TOP, 1, 128 - TOP); };
      for (let x = A; x <= B; x += 5) { const y = cab(x); box(g, '#4e6a68', x, y, 1, DECK - y); }
      for (const T of [T1, T2]) {
        leg(T - 9); leg(T + 4);
        for (const y of [TOP - 2, TOP + 16, TOP + 34]) { box(g, TW[3], T - 9, y - 1, 18, 6); box(g, TW[1], T - 8, y, 16, 4); box(g, TW[0], T - 8, y, 16, 1); for (let i = 0; i < 16; i += 4) box(g, TW[2], T - 7 + i, y + 2, 2, 1); }
        box(g, TW[3], T - 11, TOP - 6, 22, 4); box(g, TW[0], T - 10, TOP - 6, 20, 1);
        box(g, '#3a2a3a', T - 13, 122, 26, 8); box(g, '#9a7a7a', T - 13, 122, 26, 2); box(g, '#5a4250', T - 13, 125, 26, 1);
      }
      for (let x = A; x <= B; x++) { const y = Math.round(cab(x)); box(g, TW[3], x, y - 1, 1, 3); box(g, '#d8f0e0', x, y - 1, 1, 1); }
      for (let x = A - 30; x < LW; x++) { const y = Math.round(x > B ? DECK + (x - B) * 0.12 : DECK); box(g, TW[3], x, y - 1, 1, 7); box(g, '#9ac0a8', x, y - 1, 1, 1); box(g, TW[2], x, y, 1, 2); box(g, ((x >> 1) & 3) === 0 ? TW[3] : TW[2], x, y + 2, 1, 3); if (x > B && x % 22 === 0) box(g, '#2a2236', x, y + 5, 3, 128 - y); }
      for (let x = A; x < LW; x += 9) box(g, '#ffe08a', x, (x > B ? DECK + (x - B) * 0.12 : DECK) - 3, 1, 2);
      for (let x = 0; x < A + 14; x++) {      // the park forest the bridge leaves from
        const t = 100 + Math.pow(x / (A + 14), 2.2) * 26 + ((x % 7) < 3 ? -(x % 7) * 1.5 : 0) - ((x * 13) % 5);
        box(g, '#121e26', x, t, 1, 132 - t); if ((x % 7) === 1) box(g, '#24383c', x, t + 1, 1, 6); if (r() > 0.9) box(g, '#ffd47a', x, t + 10 + r() * 12, 1, 1);
      }
    });
    const P = { wall: ['#aaa69c', '#86827c', '#66646c', '#3e3e4a'], trim: ['#e4dccc', '#b6ae9e', '#787064'], roof: ['#8ad4b6', '#58a88e', '#3a7a6c', '#20484a'], glass: ['#2a2c4e', '#5a4a72', '#e0a0a0'], lit: 0.3, night: true, tree: 'pine', leaf: ['#4e7a5a', '#2e5a44', '#1a3630', '#4a3428'], seed: 3,
      banner: (u, v) => v < 9 ? (Math.abs(u - 4.5) < 2.6 && v > 4 ? GOLD : BLUE) : v < 12 ? GOLD : ((v + (u >> 1)) % 4 < 2 ? BLUE : WHITE) };
    const main = campus(P), floor = tiles(['#6a6470', '#625c6a', '#726c76', '#5a5462'], '#aaa0b0', '#3a3444', ['#7a7486', '#8a7e8e'], '#2a2448');
    const drops = specks(110, 8), glints = specks(46, 4), splash = specks(12, 9);
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW); slide(ctx, far, cam, 0.1); slide(ctx, mid, cam, 0.22);
      const lo = off(cam, VW, 0.4); ctx.drawImage(land, lo, 0);
      shimmer(ctx, glints, lo, 126, 150, '#ffcf96', frame, VW);
      for (let k = 0; k < 10; k++) { const d = k & 1 ? 1 : -1, x = Math.round(lo + A + wrap(k * 53 + frame * 0.45 * d, B - A)); ctx.fillStyle = d > 0 ? '#fff4d0' : '#ff5a4a'; ctx.fillRect(x, DECK - 2, 2, 1); }
      if ((frame >> 5) & 1) { ctx.fillStyle = '#ff4a3a'; for (const T of [T1, T2]) ctx.fillRect(lo + T - 1, TOP - 8, 2, 2); }
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
      ctx.fillStyle = '#c8c4e0';
      for (const [a, b, c] of splash) { const t = (frame * 0.03 + c * 7) % 1, x = Math.round(wrap(a * 1000 - cam * (1 + b * 0.4), VW)), y = Math.round(158 + b * 54), w = Math.round(2 + t * 8); if (t < 0.7) { ctx.fillRect(x - w, y, 2, 1); ctx.fillRect(x + w, y, 2, 1); } }
      rain(ctx, drops, cam, VW, frame, '#b4bce0');
    };
  }, 'B.C. U.');

  // ------------------------------------------------------------------ Alberta: Rocky Mountain peaks, a turquoise glacial lake, a torch tower on the skyline, wild roses
  add('ab', 'ALBERTA UNIVERSITY', () => {
    const s = sky(['#2454a6', '#326eba', '#4a8ac8', '#70a6d6', '#9ec4e2', '#d0e4ee'], 0.9);
    const clouds = [[60, 30, 70, 18], [250, 18, 90, 22], [420, 46, 60, 16]].map(([x, y, w, h], k) => ({ x, y, c: cloud(w, h, ['#ffffff', '#e8f0f6', '#bccce0', '#8aa2c4'], k + 3) }));
    const far = ridge(5, 600, 120, 70, '#7a8cb0', '#9aaccc', '#eef4fc', 44);
    const pk = peaks(LW, [[96, 54, 96], [214, 34, 110], [600, 46, 100], [470, 36, 104], [338, 14, 128]], 134, ['#8494b4', '#566689', '#46557a', '#2e3852'], ['#ffffff', '#c4d2e8']);
    const TX = 430, ROCK = ['#9a9488', '#6e6a66', '#4a4850', '#2e2e38'];
    const land = layer(LW, H, g => {
      const r = rng(21);
      for (let i = 0; i < 80; i++) { const x = r() * LW, h = 10 + r() * 14; pine(g, x, 128, h, ['#3e6a52', '#24483c', '#16302c', '#2a2020']); }
      box(g, '#16302c', 0, 122, LW, 6);
      const lake = water(LW, 46, ['#8ee2d8', '#48c0c0', '#2298a8', '#186e82'], 4, '#c8fff4', '#1a8a96'); g.drawImage(lake, 0, 126);
      for (let i = 0; i < 40; i++) { const x = 140 + r() * 400, y = 130 + r() * 14; box(g, '#e8fff8', x, y, 2 + r() * 8, 1); }      // the peaks in the lake
      for (let i = 0; i < 200; i++) box(g, '#1e6e70', r() * LW, 126 + r() * 4, 1 + r() * 3, 1);      // the forest in the water
      for (const [x, w, h] of [[388, 12, 14], [400, 10, 24], [411, 14, 18], [438, 12, 28], [451, 14, 20], [466, 10, 14], [476, 12, 10]]) {      // the skyline
        const y = 126 - h; box(g, '#2a3a52', x - 1, y - 1, w + 2, h + 1); box(g, '#6a8aa8', x, y, w, h); box(g, '#9ab8d0', x, y, 2, h); box(g, '#46607e', x + w - 3, y, 3, h);
        for (let yy = y + 3; yy < 124; yy += 4) for (let xx = x + 3; xx < x + w - 3; xx += 3) box(g, r() > 0.3 ? '#3e5878' : '#cfe4f0', xx, yy, 1, 2);
      }
      const C = ['#f0ece4', '#cac4ba', '#8a8478', '#3e3a3a'];
      trap(g, TX, 64, 62, 4, 8, C); box(g, '#3e3a3a', TX - 6, 124, 13, 3);
      for (let i = 0; i < 12; i++) { const w = i < 3 ? 16 + i * 2 : i < 9 ? 22 : 22 - (i - 8) * 3; box(g, C[3], TX - w / 2 - 1, 52 + i, w + 2, 1); box(g, i < 3 ? '#c8402a' : i < 5 ? '#e8e4dc' : i < 8 ? '#2a3448' : '#b8b2a8', TX - w / 2, 52 + i, w, 1); if (i >= 5 && i < 8) for (let k = 0; k < w; k += 3) box(g, '#ffd27a', TX - w / 2 + k + 1, 52 + i, 1, 1); }
      box(g, '#3e3a3a', TX - 4, 47, 9, 5); box(g, '#c8402a', TX - 3, 47, 7, 4); box(g, '#f07a3a', TX - 3, 47, 2, 4);
    });
    const P = { wall: ['#e2c89a', '#c4a676', '#9a7c58', '#5e4a3a'], trim: ['#f4ead4', '#cdbb98', '#8a7458'], roof: ['#d8765a', '#ac543e', '#7c3830', '#4a2226'], glass: ['#2a4a7a', '#4a76a8', '#cfe8f6'], lit: 0, tree: 'leaf', leaf: ['#b6dc74', '#7cb44c', '#4e8a3a', '#2a5a2e'], seed: 7,
      banner: (u, v) => (v === 3 || v === 17) ? GOLD : Math.abs(u - 4.5) + Math.abs(v - 10) < 4 ? (Math.abs(u - 4.5) + Math.abs(v - 10) < 2 ? '#f6e08a' : GOLD) : '#1e48b0',
      extra: (g, r) => { for (const x0 of [196, 352]) for (let i = 0; i < 9; i++) { const x = x0 + i * 6 + r() * 4, y = 140 + r() * 5; for (let k = 0; k < 6; k++) box(g, ['#3a7a3a', '#2a5a2e', '#4e9a44'][k % 3], x - 4 + r() * 8, y - 3 + r() * 6, 3, 2); if (r() > 0.35) { box(g, '#f490b4', x - 1, y - 2, 3, 3); box(g, '#ffd0e0', x - 1, y - 2, 1, 1); box(g, '#ffe060', x, y - 1, 1, 1); } } } };
    const main = campus(P), floor = tiles(['#a8a49c', '#9e9a92', '#b2aea6', '#94908a'], '#d4d0c8', '#6a6662', ['#8a867e', '#bcb8b0'], '#7ab0c0');
    const glints = specks(40, 6);
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      for (const q of clouds) ctx.drawImage(q.c, Math.round(wrap(q.x + frame * 0.04 - (480 - VW) / 2, VW + 140) - 100), q.y);
      slide(ctx, far, cam, 0.08); ctx.drawImage(pk, off(cam, VW, 0.2), -8);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -16); ctx.drawImage(land, lo, 0);
      fire(ctx, [[TX, 47, 4]], lo, VW, frame);
      shimmer(ctx, glints, lo, 128, 166, '#e0fff8', frame, VW); ctx.restore();
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'ALBERTA U.');

  // ------------------------------------------------------------------ Saskatchewan: an endless wheat field, a red grain elevator, a huge prairie sky
  add('sk', 'SASKATCHEWAN UNIVERSITY', () => {
    const CL = ['#fffaf0', '#f8e2c4', '#d8bcae', '#a294b0'];
    const s = sky(['#3062aa', '#467ec0', '#6c9ecf', '#9cbcd8', '#cad4d2', '#f0daac', '#f6c47e'], 0.75, g => {
      for (const [x, y, w, h, k] of [[150, 40, 170, 46, 1], [190, 4, 90, 40, 2], [20, 70, 100, 22, 3], [360, 64, 110, 26, 4], [300, 96, 70, 12, 5], [-10, 108, 60, 10, 6]]) g.drawImage(cloud(w, h, CL, k), x, y);
    });
    const EX = 330, ER = ['#e0624a', '#bc402e', '#8a2c26', '#4a1a1e'];
    const land = layer(LW, H, g => {
      const r = rng(9);
      for (let x = 0; x < LW; x++) { const h = 2 + Math.sin(x * 0.05) * 1.5 + ((x * 7) % 3); box(g, '#5a7a4a', x, 122 - h, 1, h + 2); }      // far shelterbelts
      for (const [x, w] of [[90, 8], [560, 10], [630, 6]]) { box(g, '#7a3a30', x, 116, w, 6); box(g, '#8a8070', x - 1, 115, w + 2, 1); }
      g.drawImage(gradient(LW, 52, ['#f6dc8a', '#ecc062', '#d8a040', '#b07a2a']), 0, 122);
      for (let y = 122; y < 174; y++) { const d = Math.min(1, (y - 120) / 36); for (let i = 0; i < 20 + d * 120; i++) box(g, r() > 0.5 ? '#fff0b0' : '#a87028', r() * LW, y, 1, 1 + (d > 0.5 && r() > 0.6 ? 1 : 0)); }
      for (let x = 0; x < LW; x++) { box(g, '#4a3a2a', x, 130, 1, 1); if (x % 4 === 0) box(g, '#6a5038', x, 131, 2, 1); }      // the rail line
      box(g, '#9a8a70', 0, 129, LW, 1);
      for (let i = 0; i < 9; i++) { const x = 380 + i * i * 4 + i * 10, h = 22 - i * 1.6; box(g, '#4a3428', x, 129 - h, 1, h); box(g, '#4a3428', x - 2, 129 - h + 1, 5, 1); }      // telephone poles
      line(g, 380, 108, 680, 118, '#3a3030');
      // the elevator: annex, main house, head house
      for (let y = 100; y < 130; y++) { box(g, ER[3], EX - 35, y, 20, 1); box(g, y % 9 ? ER[1] : ER[2], EX - 34, y, 18, 1); box(g, ER[0], EX - 34, y, 4, 1); }
      for (let y = 92; y < 100; y++) box(g, '#5a5a62', EX - 34 + (100 - y) * 2 - 2, y, 18 - (100 - y) * 2 + 2, 1);
      for (let y = 60; y < 130; y++) for (let x = 0; x < 34; x++) box(g, x === 0 || x === 33 ? ER[3] : x % 3 === 0 ? ER[2] : x < 10 ? ER[0] : x > 25 ? ER[2] : ER[1], EX - 17 + x, y, 1, 1);
      for (let i = 0; i < 10; i++) { box(g, '#2e2e36', EX - 18 + i * 1.6, 59 - i, 36 - i * 3.2, 1); box(g, '#6a6a76', EX - 18 + i * 1.6, 59 - i, 4, 1); }
      for (let y = 30; y < 52; y++) for (let x = 0; x < 18; x++) box(g, x === 0 || x === 17 ? ER[3] : x % 3 === 0 ? ER[2] : x < 6 ? ER[0] : ER[1], EX - 9 + x, y, 1, 1);
      for (let i = 0; i < 9; i++) { box(g, '#2e2e36', EX - 10 + i, 30 - i, 20 - i * 2, 1); box(g, '#6a6a76', EX - 10 + i, 30 - i, 2, 1); }
      box(g, '#f2ecdc', EX - 17, 66, 34, 9); box(g, ER[3], EX - 17, 75, 34, 1); Stage.text(g, 'GRAIN', EX, 67, '#8a2c26', { align: 'center', ink: null });
      box(g, '#f2ecdc', EX - 9, 36, 18, 2); box(g, '#2a1a1a', EX - 3, 40, 6, 6); box(g, '#f2ecdc', EX - 3, 40, 6, 1);
      box(g, '#2a1a1a', EX - 6, 114, 12, 16); box(g, '#3e2420', EX - 5, 115, 10, 15); for (let y = 80; y < 128; y += 3) box(g, '#f2ecdc', EX + 12, y, 3, 1);
      line(g, EX + 9, 44, EX + 30, 112, '#3a2a2a', 2); for (let y = 112; y < 130; y++) box(g, '#7a6a5a', EX + 22, y, 18, 1);      // the spout and a little office
      box(g, '#bc402e', EX + 20, 112, 22, 4); box(g, '#f2ecdc', EX + 26, 120, 4, 4); box(g, '#3e2420', EX + 34, 120, 4, 9);
    });
    const train = layer(170, 12, g => {
      box(g, '#1e2a4a', 0, 2, 22, 8); box(g, '#3a5486', 1, 2, 20, 2); box(g, GOLD, 0, 6, 22, 1); box(g, '#a8d0f0', 3, 3, 4, 2); box(g, '#0e1424', 2, 10, 18, 2); box(g, '#fff0a0', 0, 7, 1, 1);
      for (let k = 0; k < 9; k++) { const x = 24 + k * 16; box(g, k & 1 ? '#7a5a42' : '#6a4a3a', x, 2, 14, 8); box(g, '#9a7454', x, 2, 14, 1); box(g, '#3a2620', x, 9, 14, 1); for (let i = 2; i < 14; i += 3) box(g, '#4e3428', x + i, 3, 1, 6); box(g, '#1a1418', x + 1, 10, 4, 2); box(g, '#1a1418', x + 9, 10, 4, 2); }
    });
    const P = { wall: ['#cec8b4', '#a8a290', '#7e7a6a', '#4e4c44'], trim: ['#f0ead8', '#c8c0aa', '#86806e'], roof: ['#9aa6b4', '#768494', '#525e6e', '#2e3644'], glass: ['#2a4a6a', '#4a7aa0', '#f0e0c0'], lit: 0.05, tree: 'leaf', leaf: ['#8ab85a', '#5a9444', '#3a6c38', '#22462a'], seed: 13, flip: 1,
      banner: (u, v) => v < 11 ? (u > 6 && v > 2 && v < 7 ? RED : '#1e7a3c') : v === 11 ? '#f4f0d0' : GOLD };
    const main = campus(P), floor = tiles(['#b4a48a', '#aa9a80', '#beae94', '#a09078'], '#ddd0b4', '#76664e', ['#958670', '#c8b89c'], '#e8c070');
    const gusts = specks(60, 12);
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      const lo = off(cam, VW, 0.35); ctx.save(); ctx.translate(0, -14); ctx.drawImage(land, lo, 0);
      ctx.drawImage(train, Math.round(lo + wrap(LW - 200 - frame * 0.3, LW + 170) - 170), 120);
      for (const [a, b, c, d] of gusts) {      // wind running through the wheat
        const y = Math.round(133 + b * 24), x = Math.round(lo + wrap(a * LW - frame * (0.3 + b * 0.5), LW)), l = Math.round(3 + b * 8); if (x < -12 || x > VW) continue;
        ctx.fillStyle = '#fff2b8'; ctx.fillRect(x, y, l, 1); ctx.fillStyle = '#b07a2a'; ctx.fillRect(x + 1, y + 1, l, 1);
      }
      ctx.restore();
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'SASK. U.');

  // ------------------------------------------------------------------ Manitoba: the legislative dome with its golden statue, a cable-stayed footbridge, a bison
  add('mb', 'MANITOBA UNIVERSITY', () => {
    const s = sky(['#1c2656', '#323e78', '#585890', '#8a6898', '#c27c8c', '#e8a080', '#f6c88e'], 1.2, g => { const r = rng(4); for (let i = 0; i < 40; i++) box(g, r() > 0.7 ? '#ffffff' : '#9aa0d0', r() * 480, r() * 40, 1, 1); });
    const LS = ['#f2e6ca', '#d6c6a4', '#a8967a', '#5e5244'], CU = ['#a8e0c0', '#6eb296', '#468a76', '#24504a'], GD = ['#fff6b0', '#f4c44a', '#b4802a'], LX = 330;
    const land = layer(LW, H, g => {
      const r = rng(33);
      for (let x = 0; x < LW; x++) { const h = ((x * 13) % 17) < 9 ? 6 + ((x * 7) % 11) : 3; box(g, '#2c2c50', x, 126 - h, 1, h); if (r() > 0.93) box(g, '#ffd27a', x, 126 - h + 2 + r() * (h - 3), 1, 1); }      // the city behind
      g.drawImage(water(LW, 44, ['#eaa684', '#b06e82', '#5e4a7a', '#2c2c50', '#24244a'], 8, '#ffd0a0', '#24244a'), 0, 128);
      for (let i = 0; i < 26; i++) { const x = r() * LW; if (Math.abs(x - LX) < 100) continue; ell(g, x, 122 + r() * 4, 7 + r() * 6, 5 + r() * 3, ['#4a6a4a', '#34503c', '#243a30', '#162420']); }
      box(g, '#3a5a3c', 230, 124, 200, 4);
      // the legislature
      const block = (x, y, w, h) => { box(g, LS[3], x - 1, y - 1, w + 2, h + 1); box(g, LS[1], x, y, w, h); box(g, LS[0], x, y, w, 1); box(g, LS[2], x + w - 3, y, 3, h); for (let yy = y + 6; yy < y + h; yy += 6) box(g, LS[2], x, yy, w, 1); for (let yy = y + 3; yy < y + h - 4; yy += 11) for (let xx = x + 4; xx < x + w - 5; xx += 7) { box(g, LS[3], xx, yy, 4, 6); box(g, r() > 0.4 ? '#ffd88a' : '#4a4a6a', xx + 1, yy + 1, 2, 5); } };
      block(LX - 80, 100, 54, 26); block(LX + 26, 100, 54, 26); block(LX - 30, 94, 60, 32);
      box(g, LS[3], LX - 84, 98, 168, 3); box(g, LS[0], LX - 84, 98, 168, 1); box(g, LS[3], LX - 32, 92, 64, 3);
      for (let k = 0; k < 6; k++) { const x = LX - 22 + k * 9; box(g, LS[3], x - 1, 104, 6, 22); box(g, LS[0], x, 104, 2, 22); box(g, LS[1], x + 2, 104, 2, 22); }
      box(g, '#3a3248', LX - 24, 108, 48, 2);
      for (let i = 0; i < 12; i++) { const q = 30 * (1 - i / 12); box(g, LS[3], LX - q - 1, 101 - i, q * 2 + 2, 1); box(g, LS[1], LX - q, 101 - i, q * 2, 1); box(g, LS[0], LX - q, 101 - i, 2, 1); if (q > 6) box(g, LS[2], LX - q + 4, 101 - i, q * 2 - 8, 1); }
      for (let y = 68; y < 90; y++) { box(g, LS[3], LX - 17, y, 34, 1); box(g, y % 6 < 4 ? LS[1] : LS[2], LX - 16, y, 32, 1); for (let x = LX - 14; x < LX + 14; x += 5) box(g, y > 72 && y < 86 ? (r() > 0.5 ? '#ffe0a0' : LS[3]) : LS[0], x, y, 2, 1); }
      box(g, LS[0], LX - 19, 66, 38, 2); box(g, LS[3], LX - 19, 68, 38, 1); box(g, LS[0], LX - 19, 89, 38, 2);
      for (let y = 0; y < 20; y++) { const q = 17 * Math.sqrt(1 - Math.pow(y / 20, 2)); for (let x = -q; x < q; x++) { const u = x / q; box(g, Math.abs(Math.round(x)) % 5 === 0 ? CU[2] : ramp(CU, (u + 1) * 1.3 + (1 - y / 20) * 0.2, LX + x, 66 - y), LX + x, 65 - y, 1, 1); } box(g, CU[3], LX - q - 1, 65 - y, 1, 1); box(g, CU[3], LX + q, 65 - y, 1, 1); }
      box(g, LS[3], LX - 4, 40, 8, 6); box(g, LS[0], LX - 3, 40, 6, 5); box(g, CU[1], LX - 4, 38, 8, 2);
      // the golden statue: torch held high, a sheaf of wheat
      box(g, GD[2], LX - 1, 28, 3, 10); box(g, GD[0], LX - 1, 28, 1, 10); box(g, GD[1], LX - 1, 25, 3, 3); box(g, GD[1], LX + 2, 20, 1, 8); box(g, '#fff8d0', LX + 1, 17, 3, 3); box(g, GD[1], LX - 3, 29, 2, 5); box(g, GD[2], LX - 3, 34, 2, 1); box(g, GD[2], LX - 1, 38, 1, 2); box(g, GD[2], LX + 1, 38, 1, 2);
      box(g, '#c8b8a0', LX - 60, 126, 120, 2);
      // the footbridge: one tall pylon, a fan of cables, a little pavilion at its foot
      const PX = 466, PT = 54, DY = 118, C = ['#f4f0ea', '#cfc8c0', '#8a8490', '#3a3446'];
      for (let i = 0; i < 12; i++) { const y = PT + 6 + i * 2.6; line(g, PX, y, PX - 18 - i * 7, DY, '#b8b0c0'); line(g, PX + 2, y, PX + 20 + i * 7, DY, '#b8b0c0'); }
      trap(g, PX + 1, PT, 128 - PT, 3, 7, C); box(g, '#ff4a3a', PX, PT - 2, 2, 2);
      for (let x = 384; x < LW; x++) { box(g, C[3], x, DY - 1, 1, 5); box(g, C[0], x, DY - 1, 1, 1); box(g, C[2], x, DY + 1, 1, 2); if (x % 30 === 0) box(g, '#3a3446', x, DY + 4, 2, 128 - DY); if (x % 6 === 0) box(g, '#ffe08a', x, DY - 2, 1, 1); }
      box(g, C[3], PX - 11, DY - 10, 24, 10); box(g, C[1], PX - 10, DY - 9, 22, 9); box(g, '#ffd27a', PX - 8, DY - 7, 18, 4); box(g, C[3], PX - 12, DY - 11, 26, 2);
    });
    const BS = ['#7a5a3e', '#5a3e2a', '#3e2a1e', '#22160e'];
    const P = { brick: 1, wall: ['#b06a4a', '#94523a', '#743e30', '#44221e'], mortar: '#c8a48a', trim: ['#efe2c6', '#cbb894', '#8a7656'], roof: ['#8acaa8', '#5ea086', '#3e786a', '#244a46'], glass: ['#2a2a50', '#5a4a78', '#e8a890'], lit: 0.35, night: true, tree: 'leaf', leaf: ['#7a9a4e', '#527a3e', '#365a34', '#1e3626'], seed: 17,
      banner: (u, v) => u < 4 && v < 9 ? '#1e3a9a' : (Math.abs(u - 6) < 2 && Math.abs(v - 13) < 2) ? GOLD : RED,
      extra: g => {      // a bison grazing by the bench, facing left
        const x = 286, y = 150;
        for (const [dx, h] of [[6, 8], [11, 9], [24, 8], [29, 7]]) { box(g, BS[3], x + dx, y - h, 3, h); box(g, BS[2], x + dx, y - h, 1, h - 1); }
        ell(g, x + 27, y - 15, 9, 7, BS); ell(g, x + 14, y - 18, 13, 10, BS);
        ell(g, x + 9, y - 21, 9, 8, ['#9a7450', '#7a5a3e', '#5a3e2a', '#3e2a1e']);
        ell(g, x + 2, y - 12, 5, 6, ['#5a3e2a', '#3e2a1e', '#2a1c14', '#160e0a'], 0); box(g, BS[3], x - 2, y - 8, 5, 4); box(g, '#2a1c14', x + 1, y - 6, 4, 5);
        box(g, '#e8dcc0', x - 1, y - 18, 1, 2); box(g, '#e8dcc0', x - 2, y - 19, 2, 1); box(g, '#e8dcc0', x + 5, y - 18, 1, 2); box(g, '#f4eee0', x, y - 13, 1, 1);
      } };
    const main = campus(P), floor = tiles(['#8a5a4a', '#80503e', '#946452', '#764838'], '#b48470', '#4a2a24', ['#6a3e32', '#a07060'], '#3a2a4a');
    const glints = specks(40, 3), bugs = specks(26, 14);
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -10); ctx.drawImage(land, lo, 0);
      shimmer(ctx, glints, lo, 130, 166, '#ffd0a0', frame, VW);
      const t = frame % 240; if (t < 24) { const x = lo + LX + 2, y = 18, q = t < 12 ? t >> 2 : (24 - t) >> 2; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - q, y, q * 2 + 1, 1); ctx.fillRect(x, y - q, 1, q * 2 + 1); }
      ctx.restore();
      ctx.drawImage(main, Math.round(-cam), 0);
      const tx = Math.round(286 + 36 - cam), sw = Math.round(Math.sin(frame * 0.08) * 2); ctx.fillStyle = '#2a1c14'; ctx.fillRect(tx, 132, 1, 6); ctx.fillRect(tx + (sw > 0 ? 1 : 0) + sw, 137, 2, 3);
      ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
      for (const [a, b, c, d] of bugs) { const l = Math.sin(frame * (0.03 + c * 0.04) + d * 20); if (l < 0) continue; const x = Math.round(wrap(a * VW - cam * 0.6 + Math.sin(frame * 0.011 + d * 12) * 26, VW)), y = Math.round(100 + b * 100 + Math.sin(frame * 0.017 + c * 12) * 10); ctx.fillStyle = l > 0.5 ? '#fff6a0' : '#c8b84a'; ctx.fillRect(x, y, 1, 1); }
    };
  }, 'MANITOBA U.');

  // ------------------------------------------------------------------ Ontario: the tall needle tower and its skyline across the lake, at night
  add('on', 'ONTARIO UNIVERSITY', () => {
    const s = sky(['#04061a', '#080e2c', '#10184a', '#1c2060', '#30286c', '#4a3070'], 1.3, g => {
      const r = rng(8); for (let i = 0; i < 70; i++) box(g, r() > 0.8 ? '#ffffff' : '#7a7ab8', r() * 480, r() * 90, 1, 1);
      ball(g, 110, 30, 9, '#fff8e0', '#e4dcc4', '#a8a0a0'); ball(g, 114, 27, 8, '#080e2c', '#080e2c', '#080e2c');
    });
    const TX = 340, wins = [];
    const land = layer(LW, H, g => {
      const r = rng(41);
      g.drawImage(water(LW, 44, ['#262a5a', '#181c44', '#10143a', '#0a0e2a'], 2, '#30346a', '#060818'), 0, 128);
      const tower = (x, w, h, k) => {
        const y = 128 - h; box(g, '#0a0e1e', x - 1, y - 1, w + 2, h + 1); box(g, k ? '#1c2440' : '#161c36', x, y, w, h); box(g, '#2c3858', x, y, 1, h);
        for (let yy = y + 3; yy < 125; yy += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3) { const v = r(); if (v < 0.35) { const c = v < 0.2 ? '#ffd88a' : v < 0.3 ? '#f4f0d0' : '#9ad0ff'; box(g, c, xx, yy, 1, 2); if (yy > 108) box(g, c, xx, 128 + (128 - yy) * 0.4 + 2, 1, 1); } else if (v > 0.97) wins.push([xx, yy]); }
        if (h > 50 && r() > 0.4) { box(g, '#3a4060', x + w / 2, y - 8, 1, 8); }
      };
      for (let i = 0; i < 40; i++) { const x = 120 + r() * 440, d = Math.abs(x - TX); if (d < 12) continue; tower(Math.round(x), 8 + Math.round(r() * 16), Math.round(16 + r() * 30 + Math.max(0, 70 - d * 0.5) * r()), i & 1); }
      for (let x = 0; x < LW; x++) { const h = 2 + ((x * 7) % 5); box(g, '#0c1020', x, 128 - h, 1, h); }
      for (let i = 0; i < 26; i++) { const x = 380 + i, h = Math.sqrt(1 - Math.pow((i - 13) / 13, 2)) * 10; box(g, '#4a4a64', x, 118 - h, 1, h); box(g, '#7a7a96', x, 118 - h, 1, 1); } box(g, '#ffe8b0', 380, 117, 26, 1);
      // the tower: three-legged base, tall shaft, the pod, the sky deck and the antenna
      const C = ['#9a9ab4', '#6a6a86', '#40405a', '#14142a'];
      trap(g, TX, 60, 68, 5, 9, C); trap(g, TX, 114, 14, 9, 16, C);
      for (let i = 0; i < 12; i++) { const w = i < 3 ? 12 + i * 4 : i < 8 ? 24 : 24 - (i - 7) * 3; box(g, C[3], TX - w / 2 - 1, 48 + i, w + 2, 1); box(g, i === 4 || i === 5 ? '#ffe8a8' : i < 3 ? C[1] : i > 8 ? C[2] : C[0], TX - w / 2, 48 + i, w, 1); }
      trap(g, TX, 36, 6, 5, 7, C); box(g, '#ffe8a8', TX - 3, 38, 6, 1);
      box(g, C[3], TX - 2, 12, 4, 24); box(g, C[1], TX - 1, 12, 2, 24); box(g, C[3], TX - 1, 2, 2, 10); box(g, C[0], TX - 1, 2, 1, 10);
    });
    const P = { brick: 1, wall: ['#9a4e40', '#7e3e34', '#60302c', '#381c1c'], mortar: '#6a5048', trim: ['#c8bca4', '#9a8e78', '#5e5648'], roof: ['#5e6680', '#464c64', '#32364a', '#1c1e2a'], glass: ['#141834', '#2a2e54', '#6a6aa0'], lit: 0.5, night: true, tree: 'leaf', leaf: ['#e8963a', '#c45e28', '#943a26', '#4a1c1e'], seed: 23, flip: 1,
      banner: (u, v) => v < 3 || v > 18 ? '#f4f4ec' : v < 14 ? RED : (u + v) % 3 ? GREEN : GOLD };
    const main = campus(P), floor = tiles(['#5a3c40', '#523438', '#62444a', '#4a2e34'], '#86646a', '#2a1a22', ['#44282e', '#6e4e54'], '#141834');
    const glints = specks(70, 5), LED = ['#ff3a4a', '#ffffff', '#3ad06a', '#ffffff'];
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      const px = Math.round(wrap(frame * 0.2, VW + 80) - 40); if ((frame >> 4) & 1) { ctx.fillStyle = '#ff6a5a'; ctx.fillRect(px, 22, 1, 1); } ctx.fillStyle = '#ffffff'; ctx.fillRect(px + 3, 22, 1, 1);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -14); ctx.drawImage(land, lo, 0);
      ctx.fillStyle = '#ffe2a0'; for (let i = 0; i < wins.length; i++) if (((frame >> 6) + i * 7) % 5 < 2) ctx.fillRect(lo + wins[i][0], wins[i][1], 1, 2);
      const c = LED[(frame >> 7) % 4], h = (frame * 0.6) % 70, x = lo + TX; ctx.fillStyle = c;      // the light show running up the shaft
      ctx.fillRect(x - 3, 60, 1, 68); ctx.fillRect(x + 3, 60, 1, 68); ctx.fillRect(x - 12, 53, 24, 1); ctx.globalAlpha = 0.6; ctx.fillRect(x - 4, Math.round(126 - h), 9, 3); ctx.fillRect(x - 3, 131 + Math.round(h * 0.25), 7, 1); ctx.globalAlpha = 1;
      if ((frame >> 5) & 1) { ctx.fillStyle = '#ff3a3a'; ctx.fillRect(x - 1, 1, 2, 2); }
      shimmer(ctx, glints, lo, 130, 166, '#ffd88a', frame, VW); ctx.restore();
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'ONTARIO U.');
})();
