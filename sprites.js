// Draws the fighters as shaded pixel art from a small skeleton, so a new class needs
// an outfit and a few poses rather than hundreds of hand-drawn frames.
(function () {
  'use strict';
  const BW = 220, BH = 160, OX = 110, OY = 142;       // sprite buffer; OX,OY = feet
  const rad = d => d * Math.PI / 180;
  const C = h => { const n = parseInt(h.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
  const R = (...h) => h.map(C);                        // ramp: light, mid, dark, deepest

  const canvas = document.createElement('canvas'); canvas.width = BW; canvas.height = BH;
  const g = canvas.getContext('2d');
  const img = g.createImageData(BW, BH), px = new Uint32Array(img.data.buffer), tmp = new Uint32Array(BW * BH);

  // --- tiny rasteriser -------------------------------------------------------
  const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < BW && y < BH) px[y * BW + x] = c; };
  function cap(a, ra, b, rb, ramp) {                   // tapered, rounded limb lit from the upper front
    const r = Math.max(ra, rb) + 1, dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)), x1 = Math.min(BW - 1, Math.ceil(Math.max(a[0], b[0]) + r));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)), y1 = Math.min(BH - 1, Math.ceil(Math.max(a[1], b[1]) + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L));
      const nx = x - a[0] - dx * t, ny = y - a[1] - dy * t, rr = ra + (rb - ra) * t, d = Math.hypot(nx, ny);
      if (d > rr) continue;
      const l = (nx * 0.55 - ny * 0.8) / rr;
      px[y * BW + x] = ramp[l > 0.5 ? 0 : l > -0.05 ? 1 : l > -0.6 ? 2 : 3];
    }
  }
  function poly(pts, ramp, folds) {                    // cloth and plate: light runs across each row
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(BH - 1, Math.floor(y1)); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const l = xs[k], r = xs[k + 1], w = r - l || 1;
        for (let x = Math.max(0, Math.round(l)); x <= Math.min(BW - 1, Math.round(r)); x++) {
          const u = (x - l) / w;
          let i = u > 0.86 ? 1 : u > 0.6 ? 0 : u > 0.32 ? 1 : u > 0.12 ? 2 : 3;
          if (folds) { const f = (u * folds + (y - y0) * 0.012) % 1; if (f < 0.16) i = Math.min(3, i + 1); else if (f > 0.84 && i) i--; }
          px[y * BW + x] = ramp[i];
        }
      }
    }
  }
  function line(a, b, c, w) {
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) || 1;
    for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; put(x, y, c); if (w > 1) put(x, y + 1, c); if (w > 2) put(x + 1, y, c); }
  }

  // --- poses -----------------------------------------------------------------
  // Feet are measured from the ground point, hands from the shoulder; x is forward, y is down.
  const BASE = { hx: 0, hy: -37, lean: 5, hd: 0, ax: 14, ay: 13, bx: 11, by: 13, wa: -62, f1x: 13, f1y: 0, f2x: -13, f2y: 0, rot: 0, dy: 0 };
  const mk = (o, b) => Object.assign({}, b || BASE, o);
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
  function seq(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0] || 1)); }
    return keys[keys.length - 1][1];
  }
  const STYLE = {
    janitor: { idle: mk({}), up: -98, carry: -50 },
    science: { staff: 1, idle: mk({ lean: 3, ax: 15, ay: 14, bx: 5, by: 18, wa: -84, f1x: 10, f2x: -10 }), up: -90, carry: -70 },
    grad: { idle: mk({ hy: -33, lean: 15, ax: 17, ay: 9, bx: 13, by: 14, wa: -28, f1x: 16, f2x: -15 }), up: -70, carry: -20 },
    dean: { staff: 1, idle: mk({ lean: 4, ax: 12, ay: 14, bx: 14, by: 10, wa: -64, f1x: 13, f2x: -13 }), up: -80, carry: -40 },
    arts: { idle: mk({ lean: 6, ax: 13, ay: 14, bx: 7, by: 17, wa: -58 }), up: -95, carry: -45 },
    librarian: { idle: mk({ lean: 9, ax: 14, ay: 12, bx: 9, by: 16, wa: -74, f1x: 11, f2x: -11 }), up: -88, carry: -60 },
    engineer: { idle: mk({ lean: 1, ax: 12, ay: 16, bx: 15, by: 3, wa: -30, f1x: 11, f2x: -12 }), up: -80, carry: -30 },
    paul: { idle: mk({ lean: 3, ax: 14, ay: 14, bx: 9, by: 15, wa: -52, f1x: 11, f2x: -11 }), up: -85, carry: -40 }
  };

  function poseOf(f, frame, smooth) {
    const St = STYLE[f.cls], id = St.idle, science = !!St.staff;
    const q = n => smooth ? f.t : Math.floor(f.t / n) * n;
    const crouch = mk({ hx: -3, hy: -21, lean: 20, ax: 14, ay: 9, wa: St.carry, f1x: 15, f2x: -13 }, id);
    const guard = { hx: -4, lean: -5, ax: 15, ay: -1, bx: 13, by: 3, wa: St.up };
    switch (f.st) {
      case 'walk': {
        const a = q(5) * (f.dir === f.face ? 0.17 : -0.15);
        return mk({ hy: -37 - Math.abs(Math.sin(a)) * 2, lean: f.dir === f.face ? 9 : 0, f1x: Math.cos(a) * 14, f1y: Math.min(0, Math.sin(a)) * 6, f2x: -Math.cos(a) * 14, f2y: Math.min(0, -Math.sin(a)) * 6, ay: id.ay + Math.sin(a * 2) }, id);
      }
      case 'crouch': return f.t < 4 ? mix(id, crouch, 0.6) : crouch;
      case 'block': return mk(guard, f.cr ? crouch : id);
      case 'jump': return f.vy > 30 ? mk({ hy: -40, lean: 10, f1x: 8, f1y: -8, f2x: -8, f2y: 2, ax: 12, ay: 6, bx: -8, by: 8 }, id) : f.vy > -40 ? mk({ hy: -40, lean: 14, f1x: 11, f1y: -17, f2x: -7, f2y: -14 }, id) : mk({ hy: -40, lean: 4, f1x: 9, f1y: -4, f2x: -9, f2y: -10, bx: -8, by: -2 }, id);
      case 'roll': return mk({ hy: -34, lean: 62, f1x: 11, f1y: -22, f2x: 3, f2y: -18, ax: 8, ay: 10, bx: 6, by: 12, wa: 40, rot: Math.min(360, q(2) * 17) * (f.dir === f.face ? 1 : -1), dy: 20 }, id);
      case 'hit': case 'pull': return mk({ hx: f.st === 'pull' ? 5 : -6, hy: -34, lean: f.st === 'pull' ? 24 : -20, hd: -2, ax: 8, ay: 18, bx: -5, by: 17, wa: 25, f1x: 12, f2x: -15 }, id);
      case 'launch': { const k = Math.max(0, Math.min(1, (90 - f.vy) / 130)); return mk({ lean: -14, rot: -30 - 58 * k, ax: 6, ay: -18, bx: -8, by: -16, wa: -30, f1x: 12, f1y: -5, f2x: 2, f2y: -2, dy: 8 }, id); }
      case 'sleep': { const a = Math.sin(frame * 0.06); return mk({ hx: 1, hy: -32 + a, lean: 20 + a * 2, hd: 5, ax: 4, ay: 25, bx: -1, by: 25, wa: 78, f1x: 9, f2x: -10 }, id); }
      case 'daze': { const a = frame * 0.07; return mk({ hx: Math.sin(a) * 4, hy: -34 + Math.cos(a * 2), lean: 10 + Math.sin(a) * 13, hd: Math.sin(a + 1) * 3, ax: 5, ay: 24, bx: -2, by: 24, wa: 76, f1x: 10, f2x: -11 }, id); }
      case 'held': { const a = Math.sin(frame * 0.5) * 2; return mk({ hy: -40, lean: -13, hd: -3, ax: 16, ay: -13 + a, bx: -17, by: -12 - a, wa: 60, f1x: 5, f1y: 2, f2x: -6, f2y: 3 + a }, id); }
      case 'kneel': return mk({ hx: 2, hy: -20, lean: 26, ax: 18, ay: 12, bx: -18, by: 4, wa: 20, f1x: 18, f2x: -20 }, id);
      case 'down': return mk({ lean: -4, rot: -90, dy: 31, ax: 10, ay: 16, bx: -3, by: 22, wa: 92, f1x: 4, f1y: 0, f2x: -3, f2y: -1 }, id);
      case 'getup': return seq(q(3), [[0, mk({ hx: -6, hy: -16, lean: 46, ax: 12, ay: 18, bx: 12, by: 20, wa: -20, f1x: 14, f2x: -20 }, id)], [17, id]]);
      case 'win': { const k = Math.min(1, f.t / 14), s = Math.floor(frame / 14) % 2; return mix(id, mk({ hy: -39, lean: -3, ax: 8, ay: -23 + s, bx: 9, by: 16, wa: -84, f1x: 9, f2x: -10 }, id), k); }
      case 'attack': return attackPose(f, St, id, crouch, q(2), science);
    }
    const b = Math.floor(frame / 11) % 4, br = [0, 1, 1, 0][b];
    return mk({ hy: id.hy + br * 0.6, ay: id.ay + br, by: id.by + [0, 0, 1, 1][b] }, id);
  }

  function attackPose(f, St, id, crouch, t, science) {
    const m = Sim.moveOf(f), s = m.start, a = s + m.active, e = a + m.rec;
    const strike = (wind, hit, hold) => seq(t, [[0, id], [Math.max(1, s - 4), wind], [s, hit], [a + 2, hold || hit], [e, id]]);
    switch (f.mv) {
      case 'light': return science
        ? strike(mk({ hx: -2, lean: -2, ax: 6, ay: 8, wa: -30 }, id), mk({ hx: 5, hy: -35, lean: 15, ax: 24, ay: 8, bx: -6, by: 14, wa: -4, f1x: 18, f2x: -15 }, id))
        : strike(mk({ hx: -2, lean: -6, ax: -3, ay: -12, wa: -140 }, id), mk({ hx: 5, hy: -35, lean: 17, ax: 24, ay: 4, bx: -7, by: 12, wa: 8, f1x: 19, f2x: -15 }, id), mk({ hx: 5, hy: -35, lean: 18, ax: 20, ay: 14, bx: -7, by: 12, wa: 40, f1x: 19, f2x: -15 }, id));
      case 'light2': return strike(mk({ hx: 3, hy: -34, lean: 20, ax: 14, ay: 19, wa: 60, f1x: 18, f2x: -15 }, id), mk({ hx: 6, hy: -36, lean: 9, ax: 25, ay: -4, bx: -8, by: 8, wa: -22, f1x: 20, f2x: -15 }, id), mk({ hx: 5, hy: -37, lean: 2, ax: 15, ay: -20, bx: -8, by: 8, wa: -75, f1x: 20, f2x: -15 }, id));
      case 'heavy': return science
        ? strike(mk({ hx: -5, hy: -37, lean: -10, ax: 4, ay: -10, bx: 12, by: -2, wa: -60, f2x: -16 }, id), mk({ hx: 4, hy: -35, lean: 8, ax: 24, ay: 0, bx: 17, by: 6, wa: 0, f1x: 18, f2x: -18 }, id))
        : strike(mk({ hx: -6, hy: -39, lean: -15, ax: -6, ay: -22, bx: 3, by: -20, wa: -165, f1x: 10, f2x: -16 }, id), mk({ hx: 9, hy: -31, lean: 30, ax: 24, ay: 8, bx: 19, by: 12, wa: 22, f1x: 24, f2x: -18 }, id), mk({ hx: 9, hy: -30, lean: 34, ax: 19, ay: 18, bx: 14, by: 20, wa: 52, f1x: 24, f2x: -18 }, id));
      case 'low': return seq(t, [[0, crouch], [s - 3, mk({ hx: -6, f1x: 8, f1y: -6 }, crouch)], [s, mk({ hx: -8, hy: -20, lean: -6, f1x: 29, f1y: -5, f2x: -12, bx: -8, by: 16 }, crouch)], [a + 2, mk({ hx: -8, hy: -20, lean: -6, f1x: 28, f1y: -4, f2x: -12, bx: -8, by: 16 }, crouch)], [e, crouch]]);
      case 'upper': return seq(t, [[0, crouch], [s - 4, mk({ hx: -2, hy: -19, lean: 28, ax: 6, ay: 22, wa: 100 }, crouch)], [s, mk({ hx: 6, hy: -37, lean: 8, ax: 24, ay: -6, bx: -8, by: 12, wa: -20, f1x: 17, f2x: -13 }, id)], [a, mk({ hx: 5, hy: -42, lean: -8, ax: 11, ay: -25, bx: -8, by: 14, wa: -86, f1x: 12, f2x: -8, f2y: -2 }, id)], [a + 8, mk({ hx: 4, hy: -41, lean: -8, ax: 9, ay: -25, bx: -8, by: 14, wa: -95, f1x: 12, f2x: -9 }, id)], [e, id]]);
      case 'air': return seq(t, [[0, mk({ hy: -40, lean: 2, ax: 0, ay: -20, wa: -140, f1x: 10, f1y: -16, f2x: -8, f2y: -12 }, id)], [s, mk({ hy: -40, lean: 26, ax: 20, ay: 15, bx: -10, by: 0, wa: 42, f1x: 8, f1y: -18, f2x: -14, f2y: -10 }, id)]]);
      case 'chain': return seq(t, [[0, id], [s - 4, mk({ hx: -5, lean: -12, bx: -14, by: -4, ax: -4, ay: 18, wa: 130 }, id)], [s, mk({ hx: 6, hy: -35, lean: 14, bx: 26, by: 1, ax: -8, ay: 16, wa: 140, f1x: 20, f2x: -16 }, id)], [a, mk({ hx: 4, hy: -35, lean: 10, bx: 26, by: 1, ax: -8, ay: 16, wa: 140, f1x: 20, f2x: -16 }, id)], [a + 8, mk({ hx: -5, lean: -10, bx: 4, by: 8, ax: -8, ay: 16, wa: 140, f1x: 16, f2x: -16 }, id)], [e, id]]);
      case 'breath': { const pump = t >= s && t < a ? (t >> 2) & 1 : 0; return seq(t, [[0, id], [s - 3, mk({ hx: -3, hy: -37, lean: -6, ax: 2, ay: 18, bx: 10, by: 4, wa: 100 }, id)], [s, mk({ hx: 4, hy: -35, lean: 12, ax: 2, ay: 19, bx: 25, by: -3 + pump, wa: 104, f1x: 18, f2x: -16 }, id)], [a, mk({ hx: 4, hy: -35, lean: 12, ax: 2, ay: 19, bx: 25, by: -3 + pump, wa: 104, f1x: 18, f2x: -16 }, id)], [e, id]]); }
      case 'bloom': { const st = t >= s ? (t >> 2) & 1 : 0, g = mk({ hx: 1, hy: -36, lean: 4, hd: 1, ax: 9, ay: 17 - st * 3, bx: 20, by: -2, wa: 60, f1x: 12, f2x: -12 }, id); return seq(t, [[0, id], [Math.max(1, s - 8), g], [e - 3, g], [e, id]]); }
      case 'scales': case 'starfall': case 'cloak': case 'mend': case 'ward': case 'dawn': case 'hawk': case 'bear': case 'colossus': case 'abyss': case 'roots': case 'bones': case 'rune': {
        const down = f.mv === 'rune' || f.mv === 'roots' || f.mv === 'bones';
        const c = down ? mk({ hx: 2, hy: -28, lean: 22, ax: 16, ay: 16, bx: 12, by: 22, wa: -80, f1x: 17, f2x: -14 }, id) : mk({ hy: -39, lean: -6, ax: 13, ay: -22, bx: -14, by: -18, wa: -88, f1x: 12, f2x: -12 }, id);
        return seq(t, [[0, id], [s - 5, mix(id, c, 0.5)], [s, c], [a + (m.ult ? 18 : 6), c], [e, id]]);
      }
      case 'chalk': return seq(t, [[0, id], [s - 5, mk({ hx: -6, hy: -37, lean: -14, bx: -14, by: -17, ax: 12, ay: 4, wa: -60, f2x: -16 }, id)], [s, mk({ hx: 6, hy: -34, lean: 18, bx: 25, by: -7, ax: -4, ay: 14, wa: 120, f1x: 20, f2x: -16 }, id)], [a + 8, mk({ hx: 6, hy: -34, lean: 20, bx: 22, by: 8, ax: -4, ay: 14, wa: 120, f1x: 20, f2x: -16 }, id)], [e, id]]);
      case 'write': return mk({ hy: -38, lean: 2, hd: -2, ax: 16 + (t & 1) * 5, ay: -19 + (t & 1) * 4, bx: 3, by: 23, wa: -50, f1x: 9, f2x: -8 }, id);
      case 'coffee': { const sip = mk({ hx: -2, lean: -9, hd: -1, bx: 14, by: -9, ax: -3, ay: 22, wa: 84, f1x: 9, f2x: -9 }, id); return seq(t, [[0, id], [9, sip], [a + 6, sip], [e, id]]); }
      case 'book': return strike(mk({ hx: -6, hy: -39, lean: -14, ax: -2, ay: -25, bx: 4, by: -24, wa: -120, f1x: 10, f2x: -16 }, id), mk({ hx: 9, hy: -30, lean: 30, ax: 23, ay: 9, bx: 23, by: 11, wa: 30, f1x: 24, f2x: -18 }, id), mk({ hx: 9, hy: -29, lean: 34, ax: 20, ay: 17, bx: 20, by: 19, wa: 50, f1x: 24, f2x: -18 }, id));
      case 'cow': {
        const up = j => mk({ hy: -37 + j, lean: -2, ax: 10, ay: -25, bx: -8, by: -25, wa: 90, f1x: 14, f2x: -14 }, id), w = (t >> 2) & 1;
        return seq(t, [[0, id], [7, mk({ hx: -2, hy: -20, lean: 30, ax: 14, ay: 18, bx: 8, by: 18, wa: 90, f1x: 15, f2x: -15 }, crouch)], [18, up(w)], [s - 6, mk({ hx: -6, lean: -14 }, up(w))], [s, mk({ hx: 8, hy: -32, lean: 26, ax: 24, ay: -8, bx: 22, by: -10, wa: 20, f1x: 22, f2x: -18 }, id)], [a + 12, mk({ hx: 8, hy: -32, lean: 28, ax: 22, ay: 6, bx: 20, by: 4, wa: 30, f1x: 22, f2x: -18 }, id)], [e, id]]);
      }
      case 'skull': case 'sleep': case 'glyphs': case 'siphon': case 'frost': return seq(t, [[0, id], [s - 4, mk({ hx: -5, lean: -10, bx: -12, by: -6, ax: 10, ay: -2, wa: -100 }, id)], [s, mk({ hx: 6, hy: -35, lean: 15, bx: 26, by: 2, ax: -2, ay: 12, wa: -70, f1x: 19, f2x: -16 }, id)], [a + 8, mk({ hx: 5, hy: -35, lean: 13, bx: 25, by: 3, ax: -2, ay: 12, wa: -70, f1x: 19, f2x: -16 }, id)], [e, id]]);
      case 'javelin': return seq(t, [[0, id], [s - 5, mk({ hx: -6, hy: -38, lean: -16, ax: -13, ay: -14, bx: 16, by: -2, wa: -8, f2x: -17 }, id)], [s, mk({ hx: 8, hy: -33, lean: 24, ax: 25, ay: 2, bx: -8, by: 12, wa: 4, f1x: 22, f2x: -18 }, id)], [a + 8, mk({ hx: 8, hy: -33, lean: 24, ax: 18, ay: 14, bx: -8, by: 12, wa: 30, f1x: 22, f2x: -18 }, id)], [e, id]]);
      case 'jabs': {
        if (t < s) return mix(id, mk({ hx: -2, ax: -6, ay: 6, wa: -5 }, id), Math.min(1, t / 7));
        if (t >= a) return seq(t, [[a, mk({ hx: 6, lean: 14, ax: 22, ay: 6, wa: 0, f1x: 19, f2x: -16 }, id)], [e, id]]);
        const k = (t - s) % 7, n = Math.floor((t - s) / 7), out = k < 4;
        return mk({ hx: 6, hy: -34, lean: 15, ax: out ? 26 : 2, ay: [4, -4, 10, 2][n % 4], bx: 4, by: 10, wa: [2, -10, 12, 0][n % 4], f1x: 20, f2x: -16 }, id);
      }
      case 'reaper': {
        if (t < s) return mix(id, mk({ hx: -4, hy: -26, lean: 30, ax: -8, ay: 12, bx: -10, by: 10, wa: 170, f1x: 18, f2x: -18 }, id), Math.min(1, t / 8));
        if (t >= a) return seq(t, [[a, mk({ hx: 4, hy: -30, lean: 24, ax: 22, ay: 12, bx: -18, by: 2, wa: 30, f1x: 20, f2x: -18 }, id)], [e, id]]);
        const n = Math.floor((t - s) / 6) % 2;
        return mk({ hx: 4, hy: -32, lean: 24, ax: n ? 25 : 2, ay: n ? -8 : 18, bx: n ? 0 : 25, by: n ? 18 : -6, wa: n ? -35 : 60, f1x: n ? 20 : 12, f2x: n ? -18 : -10 }, id);
      }
      case 'ambush': return seq(t, [[0, id], [5, mk({ hy: -20, lean: 34, ax: -4, ay: 14, bx: -8, by: 12, wa: 150 }, crouch)], [12, mk({ hx: -4, hy: -38, lean: -8, ax: -4, ay: -20, bx: 0, by: -18, wa: -130 }, id)], [s + 1, mk({ hx: 6, hy: -32, lean: 26, ax: 24, ay: 8, bx: 22, by: 12, wa: 30, f1x: 20, f2x: -16 }, id)], [a + 3, mk({ hx: 6, hy: -31, lean: 28, ax: 20, ay: 16, bx: 17, by: 18, wa: 55, f1x: 20, f2x: -16 }, id)], [e, id]]);
      case 'scythe': return seq(t, [[0, id], [s - 4, mk({ hx: -7, hy: -33, lean: -12, ax: -20, ay: 6, bx: -12, by: 6, wa: 175, f1x: 12, f2x: -19 }, id)], [s + 1, mk({ hx: 2, hy: -31, lean: 14, ax: 14, ay: 18, bx: 10, by: 16, wa: 70, f1x: 20, f2x: -18 }, id)], [a, mk({ hx: 7, hy: -32, lean: 20, ax: 26, ay: 2, bx: 20, by: 6, wa: -5, f1x: 22, f2x: -18 }, id)], [a + 6, mk({ hx: 6, hy: -34, lean: 8, ax: 18, ay: -14, bx: 12, by: -8, wa: -60, f1x: 22, f2x: -18 }, id)], [e, id]]);
      case 'beam': { const j = t >= s && t < a ? (t >> 1) % 2 : 0; return seq(t, [[0, id], [s - 5, mk({ hx: -5, lean: -10, ax: -2, ay: 4, bx: 2, by: 2, wa: -90 }, id)], [s, mk({ hx: 5, hy: -35, lean: 10, ax: 22, ay: 6 + j, bx: 26, by: 5 + j, wa: -80, f1x: 20, f2x: -18 }, id)], [a, mk({ hx: 4, hy: -35, lean: 8, ax: 22, ay: 6, bx: 26, by: 5, wa: -80, f1x: 20, f2x: -18 }, id)], [e, id]]); }
      case 'blink': return mk({ hy: -36, lean: f.dir === f.face ? 20 : -12, ax: 8, ay: 4, bx: -10, by: 2 }, id);
      case 'skyfall': return seq(t, [[0, id], [11, mk({ hy: -20, lean: 26, ax: -4, ay: 16, wa: 130 }, crouch)], [16, mk({ hy: -40, lean: -10, ax: 3, ay: -26, bx: 1, by: -24, wa: -110, f1x: 8, f1y: -14, f2x: -10, f2y: -4 }, id)], [34, mk({ hy: -40, lean: -10, ax: 3, ay: -26, bx: 1, by: -24, wa: -130, f1x: 10, f1y: -20, f2x: -8, f2y: -14 }, id)], [41, mk({ hy: -34, lean: 30, ax: 18, ay: 14, bx: 14, by: 16, wa: 70, f1x: 12, f2x: -12, f2y: -6 }, id)], [44, mk({ hx: 2, hy: -20, lean: 40, ax: 18, ay: 14, bx: 15, by: 16, wa: 62, f1x: 18, f2x: -18 }, id)], [58, mk({ hx: 2, hy: -20, lean: 38, ax: 18, ay: 14, bx: 15, by: 16, wa: 62, f1x: 18, f2x: -18 }, id)], [e, id]]);
    }
    return id;
  }

  // --- skeleton --------------------------------------------------------------
  const DIM = { janitor: { th: 20, sh: 19, to: 26, ua: 14, fa: 15, blade: 42 }, science: { th: 20, sh: 19, to: 24, ua: 14, fa: 14, blade: 33 },
    grad: { th: 19, sh: 18, to: 24, ua: 14, fa: 14, blade: 22 }, dean: { th: 20, sh: 19, to: 26, ua: 14, fa: 15, blade: 44 }, arts: { th: 20, sh: 19, to: 26, ua: 15, fa: 15, blade: 34 },
    librarian: { th: 20, sh: 19, to: 24, ua: 14, fa: 14, blade: 42 }, engineer: { th: 20, sh: 19, to: 25, ua: 14, fa: 14, blade: 34 }, paul: { th: 20, sh: 20, to: 25, ua: 14, fa: 14, blade: 24 } };
  function ik(a, b, l1, l2, bend) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(4, Math.min(l1 + l2 - 0.1, Math.hypot(dx, dy))), an = Math.atan2(dy, dx);
    const k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    return { mid: [a[0] + Math.cos(an + bend * k) * l1, a[1] + Math.sin(an + bend * k) * l1], end: [a[0] + Math.cos(an) * d, a[1] + Math.sin(an) * d] };
  }
  function skeleton(cls, p) {
    const D = DIM[cls], L = rad(p.lean), H = [p.hx, p.hy], dir = [Math.sin(L), -Math.cos(L)];
    const S = [H[0] + dir[0] * D.to, H[1] + dir[1] * D.to], Sb = [S[0] - 3, S[1]];
    const head = [S[0] + dir[0] * 12 + 2 + p.hd, S[1] + dir[1] * 12];
    const A = ik(S, [S[0] + p.ax, S[1] + p.ay], D.ua, D.fa, 1), B = ik(Sb, [Sb[0] + p.bx, Sb[1] + p.by], D.ua, D.fa, 1);
    const F1 = ik(H, [p.f1x, p.f1y - 4], D.th, D.sh, -1), F2 = ik(H, [p.f2x, p.f2y - 4], D.th, D.sh, -1);
    const w = rad(p.wa), wd = [Math.cos(w), Math.sin(w)];
    const ro = rad(p.rot), co = Math.cos(ro), si = Math.sin(ro);
    const T = q => { const x = q[0] - H[0], y = q[1] - H[1]; return [OX + H[0] + x * co - y * si, OY + H[1] + p.dy + x * si + y * co]; };
    return { H, S, Sb, dir, head, A, B, F1, F2, wd, T, D, tip: [A.end[0] + wd[0] * D.blade, A.end[1] + wd[1] * D.blade] };
  }

  // --- outfits ---------------------------------------------------------------
  const IRON = R('#d8cfc0', '#8d8580', '#544d55', '#2f2a36'), EMBER = R('#ff9d4d', '#d24a1e', '#8c2419', '#4c1220'), GOLD = R('#ffe9a0', '#e0a03c', '#95602a', '#54321f');
  const BONE = R('#f6ecd2', '#cdb894', '#8b7460', '#54443f'), CAPE = R('#a8323a', '#7a1f2d', '#4d1426', '#2c0d1d'), HOT = R('#fff6c8', '#ffc861', '#ee7a2a', '#a83a1c'), DARK = R('#4b4450', '#332d3a', '#221d2a', '#17131f');
  const ROBE = R('#86b4ee', '#3d6dc4', '#26438e', '#162659'), PALE = R('#ffffff', '#cfdcec', '#8c9dbb', '#566489'), ICE = R('#ffffff', '#b4f4ff', '#52c5ea', '#2373b5'), WOOD = R('#c79a68', '#8a5f3e', '#573a2c', '#352320'), SKIN = R('#f0c09a', '#cc8d68', '#8f5848', '#5a3436'), NIGHT = R('#24305c', '#18204a', '#111736', '#0b0f26');

  const at = (k, f, s) => [k[0] + f, k[1] + s];
  const along = (a, d, n, o = 0) => [a[0] + d[0] * n - d[1] * o, a[1] + d[1] * n + d[0] * o];   // o>0 = forward side

  function leg(K, F, foot, thigh, shin, boot) {
    const { T, H } = K;
    cap(T(H), 6.5, T(F.mid), 5, thigh); cap(T(F.mid), 5, T(F.end), 3.8, shin);
    cap(T(F.end), 3.6, T(at(F.end, 7, 1)), 2.6, boot);
  }
  const torsoPts = (K, w0, w1) => [along(K.H, K.dir, -2, -w0), along(K.H, K.dir, K.D.to * 0.6, -w1), along(K.H, K.dir, K.D.to + 4, -w1 + 3), along(K.H, K.dir, K.D.to + 4, w1 - 3), along(K.H, K.dir, K.D.to * 0.6, w1), along(K.H, K.dir, -2, w0)].map(K.T);

  // Shared palettes and parts
  const LEATHER = R('#7d7a94', '#4f4b66', '#312e45', '#1d1b2c'), BLOOD = R('#ff7a6b', '#d42a3c', '#8c1730', '#4d0f26'), BLADE = R('#ffffff', '#ccd4e4', '#8088a4', '#4a4d6b');
  const PLATE = R('#ffffff', '#eae0cc', '#b0a49c', '#6e6378'), SUN = R('#fffbe0', '#ffdf7e', '#e6a338', '#95602a'), IVORY = R('#fff4dc', '#e6d0ac', '#ae9480', '#6e5a5c');
  const LEAF = R('#b6d96a', '#5f9a3f', '#33663a', '#1c3f30'), BARK = R('#b98a5c', '#80583c', '#54382e', '#33242a'), FUR = R('#e0c8a2', '#a8845f', '#735445', '#463435');
  const SHROUD = R('#6f5c86', '#473a5f', '#2c2442', '#1a152b'), SOUL = R('#f7e6ff', '#d08bff', '#8a43d6', '#4a2186');
  const TEAL = R('#7fe0cf', '#2b9c96', '#1b6069', '#123a4b'), BRASS = R('#fff0b0', '#d8b04e', '#8f6a30', '#503a2c'), GLOW = R('#f4fff0', '#a8ff9e', '#3fd68a', '#168a6c');
  // skin tones, varied across the cast
  const SK = { tan: R('#f4c69c', '#cc9068', '#905c48', '#5a3634'), deep: R('#b47c5a', '#82523a', '#583628', '#38211c'), olive: R('#f4d2aa', '#cfa078', '#946a50', '#5c3e38'),
    brown: R('#dea67c', '#aa724e', '#764a36', '#4a2c28'), fair: R('#ffe4ce', '#f2b69a', '#ba7a6c', '#74464a'), rosy: R('#ffdac6', '#eaaa94', '#b07068', '#6e4246'), umber: R('#a46c4c', '#76462e', '#50301f', '#321d16') };
  const STEEL = R('#ffffff', '#d2dae6', '#8c96ac', '#50566c'), WHITE1 = R('#ffffff', '#ffffff', '#e4e8f0', '#aab2c4'), INKD = C('#1a1420');
  const flat = c => [c, c, c, c];
  const HP = K => (a, u) => K.T(along(K.head, K.dir, u, a));
  const fdir = (A, D) => [(A.end[0] - A.mid[0]) / D.fa, (A.end[1] - A.mid[1]) / D.fa];
  const arm = (K, A, from, up, low, hand, r = 4.8) => { const { T } = K; cap(T(from), r + 0.4, T(A.mid), r, up); cap(T(A.mid), r, T(A.end), r - 1, low); cap(T(A.end), r - 1.2, T(A.end), r - 1.2, hand); };
  function robe(K, sway, ramp, trim, lift = 0) {
    const { T, H, F1, F2, dir } = K, hem = Math.max(F1.end[1], F2.end[1]) + 3 - lift, fx = Math.max(F1.end[0], F2.end[0]), bx = Math.min(F1.end[0], F2.end[0]);
    const kf = Math.max(F1.mid[0], F2.mid[0], H[0] + 7), kb = Math.min(F1.mid[0], F2.mid[0], H[0] - 7), low = [];
    for (let i = 0; i <= 6; i++) low.push([bx - 8 - sway * 2 + (fx - bx + 11 + sway) * i / 6, hem]);
    poly([along(H, dir, 3, -7), [kb - 4 - sway, (H[1] + hem) / 2], ...low, [kf + 3, (H[1] + hem) / 2], along(H, dir, 3, 7)].map(T), ramp, 5);
    if (trim) line(T([bx - 7 - sway * 2, hem - 2]), T([fx + 2 - sway, hem - 2]), trim[1], 2);
    return { hem, fx, bx };
  }
  // neck, face, nose and chin, the way Paul's are built
  function face(K, sk, nose = 1) {
    const { T, S, dir } = K, hp = HP(K);
    cap(T(along(S, dir, 3, 1)), 3.6, hp(1, -4), 3.6, sk);
    cap(hp(2, -1), 6.6, hp(3, 0), 6.6, sk); cap(hp(8, -2), 1.8 * nose, hp(9, -2), 1.6 * nose, sk); cap(hp(3, -6), 3.4, hp(5, -6), 2.8, sk);
  }
  const ear = (K, sk) => { const hp = HP(K); cap(hp(-2, -1), 1.9, hp(-2, -2), 1.7, sk); put(...hp(-2, -1.4), sk[2]); };
  // two eyes that blink now and then; o.tired adds lids and bags, o.brow is the brow colour
  function eyes(K, frame, o = {}) {
    const hp = HP(K), shut = (frame + (o.seed || 0)) % 230 < 5, u = o.u === undefined ? 0.6 : o.u;
    for (const [x, near] of [[4.8, 1], [8.8, 0]]) {
      if (shut || o.tired && frame % 300 < 40) { line(hp(x - 1, u), hp(x + 0.6, u), INKD, 1); continue; }
      if (near) put(...hp(x - 1, u + 0.4), C('#ffffff'));
      put(...hp(x, u + 0.4), INKD); put(...hp(x, u - 0.6), INKD);
      if (o.tired) { put(...hp(x - 1, u - 1.8), C('#8a6a9a')); put(...hp(x, u - 1.8), C('#8a6a9a')); put(...hp(x - 1, u + 1.4), o.lid || INKD); put(...hp(x, u + 1.4), o.lid || INKD); }
    }
    if (o.brow) { line(hp(3.4, u + 2.4), hp(6, u + 2.6), o.brow, 1); put(...hp(8.4, u + 2.4), o.brow); put(...hp(9.4, u + 2.4), o.brow); }
  }
  const mouth = (K, c, smile) => { const hp = HP(K); line(hp(6.4, -4.2), hp(8.4, smile ? -3.6 : -4.2), c, 1); if (smile) put(...hp(6, -3.8), c); };
  // a round dome over the top of the head (caps, hard hats, mortarboards)
  const dome = (hp, ramp, r, lo, ht = 8.4) => poly([[-r, lo], [-r - 0.2, lo + ht * 0.43], [-r * 0.66, lo + ht * 0.83], [0, lo + ht], [r * 0.66, lo + ht * 0.88], [r * 1.05, lo + ht * 0.52], [r * 1.12, lo + 1]].map(p => hp(p[0], p[1])), ramp);

  // --- JANITOR: grey-blue coveralls, ball cap, key ring, moustache, a long string mop
  const COVER = R('#b4c6d6', '#7b93ab', '#52667f', '#323f55'), CAPN = R('#6a8ad0', '#34529c', '#22386e', '#142246'), BOOT = R('#a67a52', '#6e4a30', '#4a3020', '#2c1c16');
  const STACHE = R('#9a8a80', '#6a5a52', '#463a36', '#2c2422'), GREY = R('#e6e2de', '#b0aaa8', '#7a7480', '#4c4852'), MOPS = R('#ffffff', '#ece6d4', '#bdb29c', '#80765f'), POLE = R('#f0d49a', '#c8a060', '#8e6a3c', '#5a4228');
  const PAIL = R('#fff6a0', '#ffd23c', '#c89614', '#7a5a0e'), SUDSR = R('#ffffff', '#d8f2ff', '#8ccaf0', '#4a8ac8'), RAG = R('#ff9a8a', '#e04646', '#9a2632', '#5e1620');
  function janitor(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.tan, mv = f.st === 'attack' ? f.mv : '';
    const roll = (A, r) => { const fd = fdir(A, D); cap(T(along(A.mid, fd, -1.5)), r + 0.8, T(along(A.mid, fd, 2.4)), r + 0.6, COVER); line(T(along(A.mid, fd, 2.6, -r - 0.6)), T(along(A.mid, fd, 2.6, r + 0.6)), COVER[3], 1); };
    // back arm, sleeve rolled to the elbow
    arm(K, B, Sb, COVER, sk, sk, 4.6); roll(B, 3.8);
    if (mv === 'breath') {                                // the spray bottle
      const q = (x, y) => T([B.end[0] + x, B.end[1] + y]);
      poly([q(-3.4, 1), q(3.4, 1), q(4.4, 13), q(-4.4, 13)], R('#e8fbff', '#a8e4ff', '#5aaee0', '#2e6aa0')); poly([q(-3, 6), q(3.6, 6), q(4.2, 12), q(-4, 12)], R('#c8ffe8', '#62e0b4', '#28a080', '#146050'));
      put(...q(2, 3), C('#ffffff')); put(...q(2, 4), C('#ffffff'));
      poly([q(-3, -5), q(4, -5), q(5, -1), q(-3, 1)], WHITE1); line(q(4, -4), q(9, -4), DARK[2], 2); line(q(2, 0), q(3.4, 4), CAPN[1], 2);
      cap(T(B.end), 3, T(B.end), 3, sk);
    }
    // legs in coverall trousers and work boots
    for (const F of [F2, F1]) { leg(K, F, 0, COVER, COVER, BOOT); cap(T(at(F.end, 0, -2.5)), 4.2, T(at(F.end, 0, -2)), 4.2, COVER); line(T(at(F.end, -4, -0.6)), T(at(F.end, 4, -0.6)), COVER[3], 1); }
    cap(T(F1.mid), 3, T(F1.mid), 3, [COVER[2], COVER[2], COVER[3], COVER[3]]); cap(T(F1.mid), 2.2, T(F1.mid), 2.2, COVER);       // knee patch
    // a red rag hanging from the back pocket
    const rg = along(H, dir, 1, -8); poly([T(rg), T([rg[0] - 3, rg[1]]), T([rg[0] - 5 - sway, rg[1] + 9]), T([rg[0] - 1 - sway, rg[1] + 8])], RAG, 2);
    // body: coveralls with a little paunch, collar, zip, chest pocket and pens
    poly(torsoPts(K, 8, 11), COVER, 2);
    cap(T(along(H, dir, 8, 5)), 6.6, T(along(H, dir, 13, 4)), 6, COVER);
    poly([along(H, dir, D.to + 4, -2), along(H, dir, D.to + 4, 7), along(H, dir, D.to - 3, 4)].map(T), [COVER[0], COVER[0], COVER[1], COVER[2]]);
    line(T(along(H, dir, D.to + 1, 4)), T(along(H, dir, 2, 6)), COVER[3], 1); put(...T(along(H, dir, D.to - 2, 5)), STEEL[0]); put(...T(along(H, dir, D.to - 3, 5)), STEEL[2]);
    poly([along(H, dir, 19, -4), along(H, dir, 19, 2), along(H, dir, 14, 2), along(H, dir, 14, -4)].map(T), [COVER[1], COVER[1], COVER[2], COVER[2]]); line(T(along(H, dir, 19, -4)), T(along(H, dir, 19, 2)), COVER[3], 1);
    line(T(along(H, dir, 19, -3)), T(along(H, dir, 22, -3)), C('#e04646'), 1); line(T(along(H, dir, 19, -1)), T(along(H, dir, 21, -1)), C('#3a6ae0'), 1);
    cap(T(along(H, dir, 20, 7)), 1.4, T(along(H, dir, 20, 9)), 1.2, WHITE1); put(...T(along(H, dir, 20, 8)), C('#d42a3c'));      // name patch
    // belt, buckle and a jangling key ring
    cap(T(along(H, dir, 1, -8)), 2.2, T(along(H, dir, 1, 9)), 2.2, BOOT); put(...T(along(H, dir, 1, 6)), STEEL[0]); put(...T(along(H, dir, 1, 7)), STEEL[1]);
    const kr = along(H, dir, -1, -4), j = Math.sin(frame * 0.2) * 0.8 - sway * 0.3;
    for (let a = 0; a < 6.28; a += 0.8) put(...T([kr[0] + Math.cos(a) * 2.2, kr[1] + 2 + Math.sin(a) * 2.2]), GOLD[a < 3 ? 0 : 1]);
    for (const [dx, c] of [[-1.5, GOLD[1]], [0.5, STEEL[1]], [2, GOLD[0]]]) line(T([kr[0] + dx, kr[1] + 4]), T([kr[0] + dx * 1.4 + j, kr[1] + 8]), c, 1);
    // head: grey hair under a ball cap, big nose, walrus moustache
    cap(hp(-3, 1), 6, hp(-2, -1), 5.6, GREY);
    face(K, sk, 1.25); ear(K, sk);
    cap(hp(-0.5, 1.4), 1.4, hp(0.4, -2.4), 1.2, GREY);
    eyes(K, frame, { brow: STACHE[2], u: 0.4 });
    cap(hp(6.6, -2.8), 1.9, hp(10.2, -3.2), 1.5, STACHE); cap(hp(6.6, -3), 1.5, hp(5.4, -5), 0.9, STACHE); cap(hp(10, -3.2), 1.2, hp(10.6, -4.6), 0.7, STACHE);
    dome(hp, CAPN, 7.6, 2.2, 7.4); line(hp(-7.4, 2.6), hp(8.4, 2.8), CAPN[3], 1); put(...hp(0, 9.6), CAPN[0]);
    poly([hp(6, 3.6), hp(14.6, 2.6), hp(14.8, 1.2), hp(7, 1.8)], CAPN); line(hp(7, 1.6), hp(14.6, 1), CAPN[3], 1);
    put(...hp(2.4, 6), C('#ffffff')); put(...hp(3.4, 6), C('#ffffff')); put(...hp(2.9, 5), C('#ffffff'));
    // the mop bucket, carried over the head for the big leap, slammed down after
    if (mv === 'skyfall' && f.t >= 11) {
      const c = [(A.end[0] + B.end[0]) / 2, (A.end[1] + B.end[1]) / 2], up = f.t < 41 ? -1 : 1, q = (x, y) => T([c[0] + x, c[1] + y * up]);
      poly([q(-9, -1), q(9, -1), q(7, -13), q(-7, -13)], PAIL, 2); line(q(-9, -1), q(9, -1), PAIL[0], 1); line(q(-8, -6), q(8, -6), PAIL[2], 1);
      line(q(-7, -13), q(7, -13), PAIL[3], 1); if (up < 0) for (let x = -6; x <= 6; x += 2) put(...q(x, -1), SUDSR[(x + 8 + (frame >> 2)) % 3]);
      cap(q(-9, -1), 1, q(0, 4), 0.8, STEEL); cap(q(0, 4), 0.8, q(9, -1), 1, STEEL);
    }
    // the mop
    const h = A.end, w = (n, o) => T(along(h, wd, n, o)), L = D.blade;
    cap(w(-18, 0), 1.4, w(L - 5, 0), 1.5, POLE); cap(w(-20, 0), 1.8, w(-18, 0), 1.8, RAG); line(w(-14, 0.4), w(L - 8, 0.4), POLE[0], 1);
    cap(w(L - 6, -3.4), 1.9, w(L - 6, 3.4), 1.9, STEEL);
    for (let i = -4; i <= 4; i++) { const wob = Math.sin(frame * 0.12 + i * 1.3) * 1.1 - sway * 0.4; cap(w(L - 5, i * 0.9), 1.4, w(L + 8 + (i & 1) * 2 - Math.abs(i) * 0.7, i * 2.1 + wob), 1.1, i & 1 ? MOPS : [MOPS[1], MOPS[1], MOPS[2], MOPS[3]]); }
    // mop arm
    arm(K, A, S, COVER, sk, sk, 5); roll(A, 4.2);
    cap(T(along(S, dir, 1, -1)), 6.6, T(along(S, dir, -1, 1)), 6, COVER); line(T(along(S, dir, -5, -6)), T(along(S, dir, -6, 5)), COVER[2], 1);
  }

  // --- SCIENCE STUDENT: white lab coat, safety goggles, purple gloves, a glass rod with a bubbling flask on top
  const LAB = R('#ffffff', '#e8eef6', '#b8c4d4', '#7c88a0'), TEE = R('#c8a0ff', '#8f5ee0', '#5f38a8', '#3a206e'), JEAN = R('#88a8dc', '#5274b4', '#364f86', '#22325a');
  const GLOVE = R('#f0c8ff', '#b87ae8', '#7c46b4', '#4a2674'), CURL = R('#5c4854', '#3a2a36', '#261a24', '#160f16'), GLASS = R('#ffffff', '#d8f4ff', '#94cce4', '#5a8eac');
  const SNEAK = R('#ffffff', '#e4e4ee', '#a0a0b8', '#60607a'), GOG = R('#a8f4dc', '#2bb49a', '#1a7468', '#104444'), GOO = R('#f0ffd0', '#8cf060', '#3cb840', '#1e7032');
  function flask(K, c, k, frame) {                      // a small round flask of green goo, c = centre
    const { T } = K, q = (x, y) => T([c[0] + x * k, c[1] + y * k]);
    cap(q(0, -5), 1.4 * k, q(0, -2), 1.4 * k, GLASS); cap(q(0, -6), 1.6 * k, q(0, -6), 1.6 * k, flat(BOOT[1]));
    cap(q(0, 2), 4 * k, q(0, 2), 4 * k, GLASS); cap(q(0, 3), 2.8 * k, q(0.4, 3.4), 2.6 * k, GOO); put(...q(-2, 0), C('#ffffff'));
    put(...q(((frame >> 3) & 1) - 0.5, 1.5 - (frame >> 2) % 3), GOO[0]);
  }
  function science(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.umber, mv = f.st === 'attack' ? f.mv : '';
    const cuff = (A, r) => { const fd = fdir(A, D); cap(T(along(A.mid, fd, 9)), r + 0.6, T(along(A.mid, fd, 11)), r + 0.6, LAB); line(T(along(A.mid, fd, 11.5, -r)), T(along(A.mid, fd, 11.5, r)), LAB[3], 1); };
    arm(K, B, Sb, LAB, LAB, GLOVE, 4.6); cuff(B, 3.6);
    if (mv === 'frost' && f.t < Sim.moveOf(f).start) { flask(K, [B.end[0] + 1, B.end[1] - 5], 1, frame); cap(T(B.end), 2.8, T(B.end), 2.8, GLOVE); }
    // knee-length coat: back tail, legs, then the front panels
    const hem = H[1] + 18;
    poly([along(H, dir, 4, -7), [H[0] - 13 - sway * 1.5, hem - 1], [H[0] + 1 - sway, hem + 2], along(H, dir, 4, 5)].map(T), [LAB[2], LAB[2], LAB[3], LAB[3]], 3);
    for (const F of [F2, F1]) { leg(K, F, 0, JEAN, JEAN, SNEAK); line(T(at(F.end, 1, 1)), T(at(F.end, 9, 1.6)), C('#e04646'), 1); }
    poly([along(H, dir, 6, -8), [H[0] - 12 - sway * 1.4, hem], [H[0] + 2 - sway * 0.8, hem + 1], [H[0] + 4, H[1] + 2], along(H, dir, 6, 3)].map(T), LAB, 3);
    poly([along(H, dir, 6, 4), [H[0] + 5, H[1] + 2], [H[0] + 6 - sway * 0.6, hem], [H[0] + 11 - sway * 0.6, hem - 2], along(H, dir, 6, 9)].map(T), LAB, 1);
    line(T([H[0] + 6 - sway * 0.6, hem]), T([H[0] + 11 - sway * 0.6, hem - 2]), LAB[2], 1);
    // body: coat over a purple tee, lapel, pocket of pens, a splash of something green
    poly(torsoPts(K, 7, 9), LAB, 2);
    poly([along(H, dir, D.to + 4, 2), along(H, dir, D.to + 4, 8), along(H, dir, 8, 8), along(H, dir, 8, 5)].map(T), TEE);
    poly([along(H, dir, D.to + 4, 1), along(H, dir, D.to + 1, -2), along(H, dir, 13, 0), along(H, dir, 6, 5), along(H, dir, 10, 4), along(H, dir, D.to + 3, 3)].map(T), [LAB[0], LAB[0], LAB[1], LAB[2]]);
    line(T(along(H, dir, D.to + 1, -2)), T(along(H, dir, 6, 5)), LAB[3], 1);
    line(T(along(H, dir, 17, -6)), T(along(H, dir, 17, -2)), LAB[3], 1); line(T(along(H, dir, 17, -5)), T(along(H, dir, 20, -5)), C('#3a6ae0'), 1); line(T(along(H, dir, 17, -3)), T(along(H, dir, 19, -3)), C('#e04646'), 1);
    put(...T(along(H, dir, 4, -3)), GOO[1]); put(...T(along(H, dir, 3, -2)), GOO[2]); put(...T(along(H, dir, 5, -1)), GOO[1]);
    // head: big curly puff tied back, goggles that catch the light
    cap(hp(-6, 9), 6.4, hp(-8, 9), 6.2, CURL); for (const [x, u] of [[-11, 10], [-8, 13], [-4, 12], [-9, 7], [-6, 10], [-12, 7], [-3, 14]]) { put(...hp(x, u), CURL[0]); put(...hp(x + 1, u - 1), CURL[2]); }
    cap(hp(-1, 2), 7.4, hp(0, 3), 7, CURL); cap(hp(-5, 4), 1.6, hp(-6, 6), 1.6, flat(C('#ff8ad0')));
    face(K, sk); ear(K, sk); put(...hp(-2, -3), GOLD[0]);
    cap(hp(3, 5.6), 2.8, hp(7, 5), 2, CURL); put(...hp(5, 6.8), CURL[0]);
    mouth(K, sk[3], 1);
    const glint = frame % 170 < 8;
    line(hp(-6, 1.6), hp(3, 1.2), C('#e0602a'), 2);
    cap(hp(6.4, 0.8), 3.8, hp(7.4, 0.8), 3.6, GOG); cap(hp(6.8, 0.8), 2.5, hp(7.4, 0.8), 2.3, glint ? flat(C('#ffffff')) : GLASS);
    if (!glint) { put(...hp(7.4, 0.6), INKD); put(...hp(7.4, 1.4), INKD); put(...hp(5.8, 2), C('#ffffff')); }
    // the rod: a long glass burette, stopcock, flask of bubbling goo on top
    const h = A.end, w = (n, o) => T(along(h, wd, n, o)), L = D.blade;
    cap(w(-28, 0), 1.2, w(L - 7, 0), 1.3, GLASS); for (let n = -24; n < L - 9; n += 5) put(...w(n, 1), GLASS[3]);
    cap(w(L - 16, -2.8), 1.1, w(L - 16, 2.8), 1.1, STEEL); cap(w(L - 16, 0), 1.6, w(L - 16, 0), 1.6, STEEL);
    cap(w(L - 8, 0), 2.1, w(L - 6, 0), 2.1, BOOT); cap(w(L - 6, 0), 1.7, w(L - 1, 0), 1.6, GLASS);
    cap(w(L + 4, 0), 5.6, w(L + 4, 0), 5.6, GLASS); cap(w(L + 4.6, 0), 4, w(L + 5, 0), 3.8, GOO); put(...w(L + 6, -3), C('#ffffff')); put(...w(L + 5, -3.4), C('#ffffff'));
    for (let i = 0; i < 3; i++) { const u = (frame * 0.2 + i * 2) % 5, bp = w(L + 5, (i - 1) * 1.6); put(bp[0], bp[1] - u, GOO[0]); }
    arm(K, A, S, LAB, LAB, GLOVE, 4.8); cuff(A, 3.8);
    cap(T(along(S, dir, 1, -1)), 5.4, T(along(S, dir, -1, 1)), 4.8, LAB);
  }

  // --- GRAD STUDENT: rumpled hoodie, messy hair, eye bags, lanyard, a red pen in each hand
  const HOODIE = R('#b0b8c8', '#7c869e', '#545c74', '#353a4e'), DENIM = R('#6a7eaa', '#46567e', '#2e3a58', '#1c243a'), MESS = R('#7a5a44', '#523a2c', '#36261e', '#221814');
  const PEN = R('#ff9a9a', '#e0283a', '#9c1424', '#5c0c18'), KICKS = R('#eeeef2', '#a0a2b4', '#62647a', '#3c3e50');
  const pen = (K, h, d) => { const { T } = K, w = (n, o) => T(along(h, d, n, o)); cap(w(-6, 0), 1.7, w(13, 0), 1.6, WHITE1); cap(w(-7, 0), 1.9, w(-1, 0), 1.9, PEN); line(w(-6, 2), w(1, 2), PEN[2], 1); cap(w(8, 0), 1.9, w(13, 0), 1.8, PEN); poly([w(13, -1.5), w(19, 0), w(13, 1.5)], STEEL); put(...w(19, 0), PEN[1]); line(w(-4, -0.6), w(11, -0.6), PEN[1], 1); };
  function grad(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.olive;
    const bd = fdir(B, D), bk = [bd[0] * 0.94 + bd[1] * 0.34, bd[1] * 0.94 - bd[0] * 0.34];
    pen(K, B.end, bk); arm(K, B, Sb, HOODIE, HOODIE, sk, 4.6);
    for (const F of [F2, F1]) { leg(K, F, 0, DENIM, DENIM, KICKS); line(T(at(F.end, 0, 1.6)), T(at(F.end, 9, 2)), C('#ffffff'), 1); }
    line(T(F1.mid), T(at(F1.mid, 2, 3)), DENIM[0], 1);                                    // worn knee
    // baggy hoodie: hood bunched behind the neck, pocket, strings, lanyard and badge
    cap(T(along(S, dir, 0, -6)), 5.4, T(along(S, dir, -5, -8)), 4.4, HOODIE);
    poly(torsoPts(K, 8, 10), HOODIE, 3);
    cap(T(along(H, dir, 0, -8)), 2.6, T(along(H, dir, 0, 9)), 2.6, [HOODIE[1], HOODIE[1], HOODIE[2], HOODIE[3]]);
    poly([along(H, dir, 10, 1), along(H, dir, 10, 8), along(H, dir, 3, 9), along(H, dir, 3, 0)].map(T), [HOODIE[1], HOODIE[2], HOODIE[2], HOODIE[3]]); line(T(along(H, dir, 10, 1)), T(along(H, dir, 10, 8)), HOODIE[3], 1);
    for (const o of [3, 6]) line(T(along(S, dir, -1, o)), T(along(S, dir, -9 - (o & 1) * 2, o + 0.6)), PALE[1], 1);
    line(T(along(S, dir, 0, 1)), T(along(H, dir, 14, 5)), C('#2f6ad8'), 1); line(T(along(S, dir, 0, 3)), T(along(H, dir, 14, 6)), C('#2f6ad8'), 1);
    poly([along(H, dir, 15, 3), along(H, dir, 15, 8), along(H, dir, 9, 8), along(H, dir, 9, 3)].map(T), WHITE1); put(...T(along(H, dir, 13, 4.6)), C('#d42a3c')); line(T(along(H, dir, 11, 4)), T(along(H, dir, 11, 7)), PALE[2], 1);
    cap(T(along(S, dir, 2, -1)), 5, T(along(S, dir, 0, 3)), 4.4, HOODIE);
    // head: messy hair, tired eyes, stubble
    cap(hp(-1, 2), 7.4, hp(0, 3), 7, MESS);
    face(K, sk); ear(K, sk);
    for (const [x, u, dx, du] of [[-6, 6, -4, 4], [-3, 8, -2, 6], [1, 8, 1, 6], [4, 7, 4, 4], [-7, 2, -5, 1], [6, 5, 5, 1]]) cap(hp(x, u), 2.4, hp(x + dx + Math.sin(frame * 0.05 + x) * 0.4, u + du), 0.6, MESS);
    cap(hp(3, 5.4), 2.6, hp(8, 4.4), 1.4, MESS);
    eyes(K, frame, { tired: 1, lid: sk[2], brow: MESS[2], seed: 60 });
    for (const [x, u] of [[4, -6], [6, -6.6], [5, -7.4], [3, -7.2], [7, -5.6], [1, -5]]) put(...hp(x, u), sk[2]);
    line(hp(6.6, -4.4), hp(8.4, -4.6), sk[3], 1);
    pen(K, A.end, wd); arm(K, A, S, HOODIE, HOODIE, sk, 4.8);
  }

  // --- THE DEAN: navy academic robe with gold trim, velvet bars, chain of office, mortarboard; a gold ceremonial mace
  const GOWN = R('#6680cc', '#33489a', '#212f6c', '#131b44'), CAP2 = R('#464658', '#2c2c3a', '#1e1e2a', '#111118'), SILVER = R('#ffffff', '#dcdce6', '#a4a4b6', '#6a6a7c');
  const HOODC = R('#ff8a8a', '#c8283c', '#841a2c', '#4e1020'), VEL = R('#3e4a7a', '#262e54', '#181e3a', '#0e1226');
  function dean(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.deep;
    const sleeve = (A, from) => { const fd = fdir(A, D), c = along(A.mid, fd, 11); cap(T(from), 5.2, T(A.mid), 4.8, GOWN); cap(T(A.mid), 4.6, T(c), 6.6, GOWN); line(T(along(A.mid, fd, 12, -6)), T(along(A.mid, fd, 12, 6)), GOLD[1], 1);
      const ud = [(A.mid[0] - from[0]) / D.ua, (A.mid[1] - from[1]) / D.ua]; for (const n of [5, 8, 11]) line(T(along(from, ud, n, -4)), T(along(from, ud, n, 4)), n === 8 ? VEL[1] : GOLD[1], n === 8 ? 2 : 1); cap(T(A.end), 2.9, T(A.end), 2.9, sk); };
    // the academic hood hanging down the back, crimson lined in gold
    poly([along(S, dir, 3, -2), along(S, dir, -2, -10), [H[0] - 12 - sway * 1.6, H[1] - 4], [H[0] - 7 - sway, H[1] - 1], along(H, dir, 12, -4)].map(T), HOODC, 2);
    line(T(along(S, dir, -2, -10)), T([H[0] - 12 - sway * 1.6, H[1] - 4]), GOLD[1], 1);
    sleeve(B, Sb);
    for (const F of [F2, F1]) { cap(T(F.mid), 3.6, T(F.end), 3.2, DARK); cap(T(F.end), 3.2, T(at(F.end, 7, 1)), 2.4, flat(C('#2a2230'))); put(...T(at(F.end, 5, -1)), C('#8a8a9e')); }
    const r = robe(K, sway, GOWN, GOLD, 1);
    // body: gown, velvet facings piped in gold down the front, white bands, chain of office
    poly(torsoPts(K, 8, 10), GOWN, 2);
    poly([along(H, dir, D.to + 3, 3), along(H, dir, D.to + 3, 7.5), along(H, dir, 0, 8), [H[0] + 7 - sway * 0.4, r.hem - 2], [H[0] + 3 - sway * 0.4, r.hem - 2], along(H, dir, 0, 4)].map(T), VEL);
    line(T(along(H, dir, D.to + 3, 3)), T([H[0] + 3 - sway * 0.4, r.hem - 2]), GOLD[1], 1); line(T(along(H, dir, D.to + 3, 7.5)), T(along(H, dir, 0, 8)), GOLD[2], 1);
    poly([along(S, dir, 3, 4), along(S, dir, 3, 8), along(S, dir, -5, 6.5)].map(T), WHITE1);
    for (let i = 0; i <= 10; i++) { const k = i / 10, q = along(S, dir, -1 - Math.sin(k * Math.PI) * 10, -5 + k * 12); put(...T(q), GOLD[i & 1]); put(...T([q[0], q[1] + 1]), GOLD[2]); }
    const md = along(S, dir, -12.5, 1); cap(T(md), 3, T(md), 3, GOLD); put(...T(md), C('#d42a3c')); put(...T([md[0] - 1, md[1] - 1]), GOLD[0]);
    // head: silver bob, reading glasses, pearl earring
    cap(hp(-2, 1), 7.8, hp(-3, -3), 7, SILVER);
    face(K, sk); cap(hp(0, 2), 2.6, hp(-1, -4.6), 2.4, SILVER); put(...hp(-0.5, -6.4), C('#ffffff'));
    cap(hp(2, 4.6), 2.4, hp(6, 4.2), 1.4, SILVER);
    eyes(K, frame, { brow: SILVER[1], seed: 120 }); put(...hp(7.8, 1), C('#ffffff'));
    line(hp(3.4, -0.6), hp(10.4, -0.6), GOLD[1], 1); put(...hp(4.4, 0.2), GOLD[1]); put(...hp(9.6, 0.2), GOLD[1]); line(hp(3, -0.6), hp(-1, 0.4), GOLD[2], 1);
    line(hp(6.6, -4.2), hp(8.4, -4), C('#a8304a'), 1);
    // mortarboard and swinging tassel
    dome(hp, CAP2, 7, 4.4, 4.6);
    poly([hp(-11, 10), hp(11, 11.2), hp(12, 9.4), hp(-10, 8.2)], CAP2); line(hp(-11, 10), hp(11, 11.2), C('#6a6a80'), 1); put(...hp(0, 11.2), GOLD[0]);
    const sw = Math.sin(frame * 0.08) * 1.4 - sway * 0.6;
    line(hp(0, 10.6), hp(10, 10), GOLD[1], 1); cap(hp(10.4, 9.6), 0.8, hp(10.8 + sw, 4.6), 0.8, GOLD); cap(hp(10.8 + sw, 4.6), 1.4, hp(11 + sw * 1.2, 1.6), 1.6, GOLD);
    // ceremonial mace: banded gold shaft, crowned head with a ruby
    const h = A.end, w = (n, o) => T(along(h, wd, n, o)), L = D.blade;
    cap(w(-26, 0), 1.6, w(L - 8, 0), 1.7, GOLD); for (let n = -22; n < L - 9; n += 6) line(w(n, -1.6), w(n, 1.6), GOLD[3], 1); cap(w(-28, 0), 2.6, w(-26, 0), 2.6, GOLD);
    cap(w(L - 9, 0), 2.6, w(L - 7, 0), 2.6, GOLD);
    cap(w(L - 1, 0), 5.2, w(L, 0), 5.2, GOLD); for (const o of [-6, 6]) cap(w(L - 3, o * 0.7), 1.6, w(L + 1, o), 1.2, GOLD);
    for (const o of [-3, 0, 3]) cap(w(L + 4, o), 1.3, w(L + 8, o * 1.3), 0.7, GOLD); cap(w(L, 0), 1.6, w(L, 0), 1.6, BLOOD); put(...w(L - 2, -3), C('#ffffff'));
    sleeve(A, S);
    cap(T(along(S, dir, 1, -1)), 6, T(along(S, dir, -1, 1)), 5.4, GOWN); line(T(along(S, dir, -3, -6)), T(along(S, dir, -1, 5)), GOLD[1], 1);
  }

  // --- ARTS STUDENT: beret, striped shirt, paint-splattered overalls, scarf; a giant paintbrush
  const OVER = R('#a8c8f0', '#6a92d0', '#46699e', '#2c446c'), STRIPE = R('#ffffff', '#eef0f8', '#bcc2d6', '#80869e'), BERET = R('#ff7a90', '#c8345a', '#86203e', '#521428');
  const SCARF = R('#fff0a0', '#ffc23c', '#c0841e', '#7a4e18'), GINGER = R('#ffb478', '#e57a3c', '#aa5028', '#6c301c'), CANVAS = R('#ff9a8a', '#e04040', '#9a2430', '#5e1420'), BRISTLE = R('#fff4d0', '#e8c890', '#b08a58', '#6e5434');
  const SPLAT = ['#ff3a6a', '#ffd23c', '#3ac8ff', '#7aea4a', '#b45aff'].map(C), NAVYS = C('#2a3a78');
  const PAINTS = [R('#9ad8ff', '#2a8ae0', '#1a52a8', '#10306a'), R('#ffb0d0', '#ff3a8a', '#b01a58', '#6a1036'), R('#fff2a0', '#ffd23c', '#c89614', '#7a5a0e'), R('#c8ffa0', '#5ad83a', '#2a9a2a', '#16601e')];
  const GUITAR = R('#ffd08a', '#e09040', '#a05a24', '#603418');
  function arts(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.fair, mv = f.st === 'attack' ? f.mv : '', paint = PAINTS[Math.floor(frame / 300) % 4];
    const stripes = (A, from) => { const ud = [(A.mid[0] - from[0]) / D.ua, (A.mid[1] - from[1]) / D.ua]; for (const n of [4, 8]) line(T(along(from, ud, n, -4)), T(along(from, ud, n, 4)), NAVYS, 1); };
    // the long end of the scarf, blowing behind
    const wv = Math.sin(frame * 0.09) * 2.4; poly([along(S, dir, 1, 0), along(S, dir, -3, -3), [S[0] - 9 - sway * 1.5, S[1] + 8 + wv], [S[0] - 15 - sway * 2, S[1] + 14 + wv * 1.4], [S[0] - 11 - sway * 2, S[1] + 6 + wv]].map(T), SCARF, 2); for (const k of [0, 2]) put(...T([S[0] - 13 - sway * 2 + k, S[1] + 13 + wv * 1.4 - k]), SCARF[3]);
    arm(K, B, Sb, STRIPE, sk, sk, 4.4); stripes(B, Sb);
    for (const F of [F2, F1]) { leg(K, F, 0, OVER, OVER, CANVAS); cap(T(at(F.end, 0, -3)), 4.2, T(at(F.end, 0, -2.4)), 4.2, [OVER[0], OVER[1], OVER[1], OVER[2]]); line(T(at(F.end, 1, 1.8)), T(at(F.end, 9, 2.2)), C('#ffffff'), 1); }
    const sp = (p, i) => { put(...T(p), SPLAT[i % 5]); put(...T([p[0] + 1, p[1]]), SPLAT[i % 5]); };
    sp(at(F1.mid, 1, 3), 0); sp(at(F1.mid, -2, -4), 2); sp(at(F2.mid, 0, 4), 1); sp(at(F1.end, -1, -6), 3);
    // shirt with navy stripes, then the overalls over it
    poly(torsoPts(K, 7, 9), STRIPE, 0);
    for (let u = D.to + 2; u > 8; u -= 3) line(T(along(H, dir, u, -7)), T(along(H, dir, u, 7)), NAVYS, 1);
    poly([along(H, dir, -2, -8), along(H, dir, 8, -9), along(H, dir, 8, 9), along(H, dir, -2, 8)].map(T), OVER, 2);
    poly([along(H, dir, 6, 1), along(H, dir, 17, 1.6), along(H, dir, 17, 8.6), along(H, dir, 6, 9)].map(T), OVER);
    line(T(along(H, dir, 17, 2.4)), T(along(S, dir, 0, -3)), OVER[2], 2); line(T(along(H, dir, 17, 7.6)), T(along(S, dir, 0, 5)), OVER[1], 2);
    put(...T(along(H, dir, 16, 2.6)), GOLD[0]); put(...T(along(H, dir, 16, 7.6)), GOLD[0]);
    poly([along(H, dir, 14, 3), along(H, dir, 14, 7), along(H, dir, 10, 7), along(H, dir, 10, 3)].map(T), [OVER[1], OVER[2], OVER[2], OVER[3]]);
    [[12, 6], [4, -4], [2, 5], [9, -6], [15, 4]].forEach((q, i) => sp(along(H, dir, q[0], q[1]), i + 1));
    cap(T(along(S, dir, 2, -4)), 3.2, T(along(S, dir, 1, 6)), 3.2, SCARF);
    // head: ginger bob, freckles, beret
    cap(hp(-2, 0), 7.6, hp(-2, -3), 7, GINGER);
    face(K, sk); cap(hp(0, 1), 2.4, hp(-1, -5), 2.2, GINGER);
    cap(hp(3, 5.4), 3, hp(8, 4.2), 2, GINGER);
    eyes(K, frame, { brow: GINGER[2], seed: 30 });
    for (const [x, u] of [[6, -1.6], [7.6, -2], [9, -1.4], [5, -2.4]]) put(...hp(x, u), sk[2]);
    mouth(K, C('#c04a5a'), 1);
    cap(hp(-4, 8.4), 4.6, hp(5, 9.4), 4, BERET); put(...hp(0, 13.6), BERET[2]); put(...hp(0, 12.8), BERET[1]); line(hp(-7, 6.6), hp(7, 7.6), BERET[3], 1);
    const h = A.end, w = (n, o) => T(along(h, wd, n, o)), L = D.blade;
    if (mv === 'bloom' && f.t < Sim.moveOf(f).start + Sim.moveOf(f).active + Sim.moveOf(f).rec) {
      // a guitar for a bit of inspiration
      const c = along(H, dir, 9, 6), q = (x, y) => T([c[0] + x, c[1] + y]), nk = [B.end[0] + 2, B.end[1]];
      cap(T(c), 1.6, T(nk), 1.4, WOOD); cap(T(nk), 2, T([nk[0] + 3, nk[1] - 2]), 1.6, WOOD);
      cap(q(-3, 3), 6.4, q(-3, 3), 6.4, GUITAR); cap(q(2, -1), 4.6, q(2, -1), 4.6, GUITAR); cap(q(0, 1), 1.8, q(0, 1), 1.8, flat(INKD));
      line(q(-6, 5), T(nk), GUITAR[0], 1); cap(q(-5, 5), 1.4, q(-3, 7), 1.2, flat(WOOD[2]));
    } else {
      // the paintbrush: lacquered handle, steel ferrule, loaded bristles
      cap(w(-14, 0), 1.6, w(L - 12, 0), 1.9, CANVAS); cap(w(-15, 0), 1.4, w(-14, 0), 1.4, CANVAS); line(w(-10, 0.6), w(L - 14, 0.6), CANVAS[0], 1);
      cap(w(L - 12, 0), 2.7, w(L - 6, 0), 2.9, STEEL); line(w(L - 10, -2.6), w(L - 10, 2.6), STEEL[2], 1);
      poly([w(L - 6, -3.2), w(L + 2, -3.8), w(L + 9, 0), w(L + 2, 3.8), w(L - 6, 3.2)], BRISTLE, 3);
      poly([w(L + 1, -3.7), w(L + 9, 0), w(L + 1, 3.7), w(L + 3, 0)], paint); put(...w(L + 6, 2.6), paint[1]); put(...w(L + 4, 3.8), paint[2]);
    }
    arm(K, A, S, STRIPE, sk, sk, 4.8); stripes(A, S);
    cap(T(along(S, dir, 1, -1)), 5, T(along(S, dir, -1, 1)), 4.4, STRIPE); line(T(along(S, dir, -3, -4)), T(along(S, dir, -3, 4)), NAVYS, 1); line(T(along(S, dir, 1, 2)), T(along(S, dir, -4, 4)), OVER[1], 2);
  }

  // --- LIBRARIAN: grey cardigan, long skirt, silver bun with a pencil through it, glasses on a chain; a yardstick with a hook
  const CARD = R('#d4d0da', '#a29cab', '#726c7c', '#46424e'), SKIRT = R('#b27e92', '#84536a', '#583848', '#38222e'), BUN = R('#f4f0f4', '#cbc4ce', '#968ea0', '#5e5868');
  const RULER = R('#fff2a8', '#ecc864', '#b48c3c', '#705426'), PENCIL = R('#fff2a0', '#ffc83c', '#c88a1c', '#7a5212');
  function librarian(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.rosy;
    const rib = (A, r) => { const fd = fdir(A, D); line(T(along(A.mid, fd, 11, -r)), T(along(A.mid, fd, 11, r)), CARD[3], 2); };
    arm(K, B, Sb, CARD, CARD, sk, 4.4); rib(B, 3.4);
    for (const F of [F2, F1]) { cap(T(F.mid), 3.4, T(F.end), 3, flat(C('#6e5a62'))); cap(T(F.end), 3, T(at(F.end, 6, 1)), 2.2, R('#a0603a', '#7a4024', '#522a18', '#341a10')); }
    robe(K, sway, SKIRT, null, 7);
    // body: cardigan over a white blouse, buttons, pearls
    poly(torsoPts(K, 7, 9), CARD, 2);
    cap(T(along(H, dir, 0, -7)), 2.2, T(along(H, dir, 0, 8)), 2.2, CARD);
    poly([along(H, dir, D.to + 4, 2), along(H, dir, D.to + 4, 7), along(H, dir, 12, 6), along(H, dir, 14, 3)].map(T), WHITE1);
    line(T(along(H, dir, D.to + 3, 2)), T(along(H, dir, 13, 4.6)), CARD[3], 1);
    for (let u = 3; u <= 13; u += 3.4) put(...T(along(H, dir, u, 7)), C('#f4ecd8'));
    for (let i = 0; i <= 6; i++) put(...T(along(S, dir, -2 - Math.sin(i / 6 * Math.PI) * 4, 1.5 + i * 1.1)), i & 1 ? C('#ffffff') : C('#e8dcd0'));
    poly([along(H, dir, 8, -5), along(H, dir, 8, 0), along(H, dir, 4, 0), along(H, dir, 4, -5)].map(T), [CARD[1], CARD[2], CARD[2], CARD[3]]);
    // head: silver hair up in a bun, pencil through it, glasses on a beaded chain
    line(hp(-10, 3), hp(-4, 15), PENCIL[1], 2); put(...hp(-4, 15), C('#f0a0a0')); put(...hp(-10, 3), INKD); cap(hp(-6, 8), 4.4, hp(-6, 8.4), 4.2, BUN); line(hp(-8.4, 7.4), hp(-6.6, 11), PENCIL[1], 2); line(hp(-9, 7), hp(-4, 9), BUN[2], 1);
    cap(hp(-1, 2), 7.4, hp(0, 3), 7, BUN);
    face(K, sk); ear(K, sk);
    cap(hp(3, 5.6), 2.6, hp(8, 4.8), 1.6, BUN); line(hp(-4, 6), hp(1, 7.4), BUN[2], 1);
    eyes(K, frame, { brow: BUN[2], seed: 90 });
    const glint = frame % 160 < 7;
    for (const [x, r] of [[9.4, 2.4], [4.2, 3]]) { cap(hp(x, 0.4), r, hp(x, 0.4), r, flat(C('#6a2a4a'))); cap(hp(x, 0.4), r - 1, hp(x, 0.4), r - 1, glint ? flat(C('#ffffff')) : [C('#ffffff'), C('#e8f4ff'), C('#e8f4ff'), C('#e8f4ff')]); if (!glint) { put(...hp(x + 0.6, 0.6), INKD); put(...hp(x + 0.6, -0.4), INKD); } }
    for (let i = 0; i <= 8; i++) { const k = i / 8, a = hp(1, 0), b = T(along(S, dir, -2, -5)), m = hp(-3, -9); put(Math.round((1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * m[0] + k * k * b[0]), Math.round((1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * m[1] + k * k * b[1]), GOLD[i & 1]); }
    line(hp(6.6, -4.4), hp(8, -4.4), C('#b04a60'), 1); put(...hp(10, -0.6), sk[2]);
    // the yardstick: marked every inch, brass hook on the end
    const h = A.end, w = (n, o) => T(along(h, wd, n, o)), L = D.blade;
    cap(w(-30, 0), 1.6, w(L, 0), 1.6, RULER); for (let n = -28, k = 0; n < L - 1; n += 3, k++) line(w(n, k % 4 ? 0.6 : -0.4), w(n, 1.6), RULER[3], 1);
    cap(w(-31, 0), 1.9, w(-30, 0), 1.9, BRASS); cap(w(L - 1, 0), 2, w(L + 1, 0), 2, BRASS);
    cap(w(L + 1, 0), 1.2, w(L + 4, 2.6), 1.1, BRASS); cap(w(L + 4, 2.6), 1.1, w(L + 4, 6.4), 1, BRASS); cap(w(L + 4, 6.4), 1, w(L + 1.4, 8), 0.9, BRASS);
    arm(K, A, S, CARD, CARD, sk, 4.6); rib(A, 3.6);
    cap(T(along(S, dir, 1, -1)), 5, T(along(S, dir, -1, 1)), 4.6, CARD);
  }

  // --- ENGINEERING STUDENT: hi-vis vest, hard hat, tool belt, iron ring; a big wrench and a floating tablet
  const VEST = R('#ffc27a', '#ff8a1e', '#cc5c12', '#80360e'), REFL = R('#ffffff', '#f0f4f8', '#b8c2cc', '#7a8490'), WORK = R('#7a88a6', '#525e7a', '#363f56', '#232a3c');
  const KHAKI = R('#dccaa0', '#b0986c', '#7c6a4a', '#4e4232'), HAT = R('#fff8b0', '#ffd640', '#d4a012', '#8a640e'), WBOOT = R('#f0c070', '#c08634', '#7e5424', '#4c321a');
  const SCREEN = R('#e8fbff', '#7fd8ff', '#2a8ad8', '#164a8a'), BEARD = R('#4a3a36', '#2e2422', '#1e1716', '#120e0e');
  function engineer(K, sway, frame, f) {
    const { T, H, S, Sb, dir, A, B, F1, F2, wd, D } = K, hp = HP(K), sk = SK.brown;
    arm(K, B, Sb, WORK, WORK, sk, 4.4);
    for (const F of [F2, F1]) { leg(K, F, 0, KHAKI, KHAKI, WBOOT); line(T(at(F.end, 1, 1.6)), T(at(F.end, 9, 2)), WBOOT[3], 1); }
    const cp = [(H[0] + F1.mid[0]) / 2, (H[1] + F1.mid[1]) / 2]; poly([T(at(cp, -2, -2)), T(at(cp, 4, -2)), T(at(cp, 4, 4)), T(at(cp, -2, 4))], [KHAKI[1], KHAKI[2], KHAKI[2], KHAKI[3]]); line(T(at(cp, -2, -2)), T(at(cp, 4, -2)), KHAKI[3], 1);
    // body: work shirt, open hi-vis vest with reflective bands, tool belt
    poly(torsoPts(K, 8, 10), VEST, 2);
    poly([along(H, dir, D.to + 4, 2.6), along(H, dir, D.to + 4, 7.4), along(H, dir, 3, 8), along(H, dir, 3, 4)].map(T), WORK);
    for (const u of [8, 13]) line(T(along(H, dir, u, -9)), T(along(H, dir, u, 3.4)), REFL[u === 8 ? 1 : 0], 2);
    line(T(along(H, dir, 14, -2)), T(along(S, dir, 0, -2)), REFL[1], 2);
    line(T(along(H, dir, D.to + 3, 3)), T(along(H, dir, 3, 4)), VEST[3], 1);
    cap(T(along(H, dir, 1, -9)), 2.4, T(along(H, dir, 1, 9)), 2.4, BOOT); put(...T(along(H, dir, 1, 7)), STEEL[0]);
    poly([along(H, dir, 1, -9), along(H, dir, 1, -4), along(H, dir, -6, -4), along(H, dir, -6, -9)].map(T), BOOT); line(T(along(H, dir, 0, -8)), T(along(H, dir, 0, -5)), BOOT[0], 1);
    cap(T(along(H, dir, 1, -1)), 1, T(along(H, dir, -9, -2 - sway * 0.3)), 1, WOOD); cap(T(along(H, dir, -9, -5 - sway * 0.3)), 1.6, T(along(H, dir, -9, 1 - sway * 0.3)), 1.6, STEEL);
    poly([along(H, dir, 1, 3), along(H, dir, 1, 7), along(H, dir, -3, 7), along(H, dir, -3, 3)].map(T), HAT); put(...T(along(H, dir, -1, 5)), INKD);
    cap(T(along(S, dir, 2, -1)), 5.2, T(along(S, dir, 0, 3)), 4.6, VEST); line(T(along(S, dir, 1, -4)), T(along(S, dir, -2, 1)), REFL[1], 1);
    // head: short beard, hard hat
    face(K, sk); ear(K, sk);
    cap(hp(-1, -1.4), 1.6, hp(3, -6.4), 2, BEARD); cap(hp(3, -6.4), 2, hp(7.4, -6.6), 1.8, BEARD); cap(hp(6.8, -3.2), 0.9, hp(9.6, -3.4), 0.8, BEARD);
    line(hp(6.8, -4.6), hp(8.6, -4.6), sk[0], 1);
    eyes(K, frame, { brow: BEARD[1], seed: 150 });
    cap(hp(-1, 1.4), 1.4, hp(-1, 3.4), 1.4, BEARD);
    dome(hp, HAT, 8.2, 2, 7.8);
    poly([hp(-10.4, 3.2), hp(13, 3.4), hp(13, 1.8), hp(-10.4, 1.6)], HAT); line(hp(-10, 1.6), hp(13, 1.8), HAT[3], 1);
    line(hp(-4, 9.4), hp(5, 9.6), HAT[0], 1); put(...hp(2, 6), C('#3ad06a')); put(...hp(3, 6), C('#3ad06a')); put(...hp(2.5, 5), C('#3ad06a')); put(...hp(2.5, 7), C('#3ad06a'));
    // the tablet, floating above the off hand
    const bob = Math.sin(frame * 0.08) * 1.5, bk = [B.end[0] + 9, B.end[1] - 5 + bob], q = (x, y) => T([bk[0] + x, bk[1] + y]);
    poly([q(-8, -5), q(8, -6), q(8, 5), q(-8, 6)], flat(C('#2a2c3a'))); poly([q(-7, -4), q(7, -5), q(7, 4), q(-7, 5)], SCREEN);
    for (const y of [-2, 0, 2]) line(q(-5, y), q(1 + ((frame >> 4) + y) % 4, y - 0.4), SCREEN[3], 1);
    line(q(3, -3), q(6, -3), C('#ff8a1e'), 1); line(q(3, -1), q(6, 2), C('#ffffff'), 1); if (frame >> 4 & 1) put(...q(5, 3), C('#ffffff'));
    cap(T(B.end), 2.7, T(B.end), 2.7, sk);
    // the wrench
    const h = A.end, w = (n, o) => T(along(h, wd, n, o)), L = D.blade;
    cap(w(-7, 0), 3, w(-7, 0), 3, STEEL); put(...w(-7, 0), 0); put(...w(-7, 1), 0);
    poly([w(-5, -1.8), w(L - 6, -2.4), w(L - 6, 2.4), w(-5, 1.8)], STEEL); line(w(-2, -0.4), w(L - 8, -0.6), STEEL[0], 1);
    cap(w(L - 2, 0), 5.2, w(L - 1, 0), 5.2, STEEL);
    poly([w(L - 2, -1.8), w(L + 6, -2.8), w(L + 6, 2.8), w(L - 2, 1.8)], [0, 0, 0, 0]);
    arm(K, A, S, WORK, WORK, sk, 4.8);
    const fd = fdir(A, D); put(...T(along(A.end, fd, 1.6, 1.8)), STEEL[0]); put(...T(along(A.end, fd, 2.2, 1.8)), STEEL[2]);       // the iron ring
    cap(T(along(S, dir, 1, -1)), 5.8, T(along(S, dir, -1, 1)), 5.2, VEST); line(T(along(S, dir, -3, -5)), T(along(S, dir, -4, 4)), REFL[1], 1);
  }
  // summoned things
  const MOOSE = R('#d8a070', '#a8703e', '#74482a', '#4a2c1c'), ANTLER = R('#fff0cc', '#e0c48c', '#a88a58', '#6a5436'), PAPER = R('#fbf6e8', '#e8e0cc', '#c4b8a0', '#8c8270');
  const BALLOON = R('#ffb8e4', '#ff4aa8', '#c0207a', '#7a1450'), BUBBLE = R('#ffffff', '#f6f0ff', '#d8c8f4', '#a08ad0'), CLAY = R('#f4bc94', '#cc7c52', '#904e34', '#5a3022');
  const BOOKR = R('#ff8a7a', '#d23a3a', '#8e2028', '#561218'), BOOKG = R('#8ae0a0', '#2e9a5a', '#1c663e', '#103e28'), BOOKB = R('#8ab4ff', '#3a64d0', '#24408e', '#142656'), BOOKY = R('#fff0a0', '#e8b83a', '#a87a1e', '#684a12');
  const COAT = R('#c08a58', '#93613a', '#6b4329', '#442a1e'), SUEDE = R('#f2d6a2', '#d9b074', '#ab7f4c', '#755231'), SHIRT = R('#ffffff', '#e8edf5', '#b4bfd2', '#7c88a2'), SLACKS = R('#5b6480', '#3e4561', '#2a2f46', '#1b1e30'), HAIR = R('#a8764a', '#74492d', '#4c2e20', '#2e1c18');
  const TIE = R('#ff7a6b', '#d42a3c', '#8c1730', '#54102a'), ACID = R('#f6ffd0', '#c6ee3c', '#7fae1c', '#48690f'), MUG = R('#ffffff', '#f0e4d0', '#b7a896', '#746a68'), BOOK = R('#c8505a', '#962a3c', '#641a30', '#3a1022');
  function paul(K, sway, frame, f) {
    const { T, H, S, Sb, dir, head, A, B, F1, F2, wd, D } = K, hp = (a, u) => T(along(head, dir, u, a)), mv = f.st === 'attack' ? f.mv : '', start = mv ? Sim.moveOf(f).start : 0;
    // back arm, with whatever it is holding
    const inB = o => { const b = B.end; return (x, y) => T([b[0] + x, b[1] + y + (o || 0)]); };
    const cuff = (A, r) => { const fd = [(A.end[0] - A.mid[0]) / D.fa, (A.end[1] - A.mid[1]) / D.fa]; line(T(along(A.mid, fd, 11, -r)), T(along(A.mid, fd, 11, r)), SHIRT[0], 2); };
    // a suede patch on the outside of each elbow
    const patch = (A, from, r) => { const ex = A.mid[0] - (from[0] + A.end[0]) / 2, ey = A.mid[1] - (from[1] + A.end[1]) / 2, n = Math.hypot(ex, ey) || 1, c = [A.mid[0] + ex / n * 1.2, A.mid[1] + ey / n * 1.2], u = [(A.end[0] - from[0]) / 40, (A.end[1] - from[1]) / 40]; cap(T([c[0] - u[0] * 3, c[1] - u[1] * 3]), r + 1, T([c[0] + u[0] * 3, c[1] + u[1] * 3]), r + 1, [COAT[3], COAT[3], COAT[3], COAT[3]]); cap(T([c[0] - u[0] * 3, c[1] - u[1] * 3]), r, T([c[0] + u[0] * 3, c[1] + u[1] * 3]), r, SUEDE); };
    arm(K, B, Sb, COAT, COAT, SKIN, 4.6); patch(B, Sb, 2.6); cuff(B, 3);
    // legs, then a brown tweed sport coat down to the hip
    const hem = H[1] + 9;
    poly([along(H, dir, 4, -7), [H[0] - 11 - sway, hem - 1], [H[0] + 2 - sway, hem + 2], along(H, dir, 4, 5)].map(T), [COAT[2], COAT[2], COAT[3], COAT[3]], 3);
    leg(K, F2, 0, SLACKS, SLACKS, DARK); leg(K, F1, 0, SLACKS, SLACKS, DARK);
    poly([along(H, dir, 6, -8), [H[0] - 10 - sway, hem], [H[0] + 2 - sway * 0.5, hem + 1], [H[0] + 4, H[1] + 2], along(H, dir, 6, 3)].map(T), COAT, 2);
    poly([along(H, dir, 6, 4), [H[0] + 5, H[1] + 2], [H[0] + 6 - sway * 0.5, hem], [H[0] + 11 - sway * 0.5, hem - 2], along(H, dir, 6, 9)].map(T), COAT);
    // body: coat with lapels, white shirt, tie, pocket square
    poly(torsoPts(K, 7, 10), COAT, 2);
    poly([along(H, dir, D.to + 4, 1), along(H, dir, D.to + 4, 8), along(H, dir, 14, 8), along(H, dir, 2, 5), along(H, dir, 2, 3)].map(T), SHIRT);
    poly([along(H, dir, D.to + 2, 4), along(H, dir, D.to + 2, 7), along(H, dir, 10, 7), along(H, dir, 6, 5), along(H, dir, 10, 4)].map(T), TIE);
    line(T(along(H, dir, D.to + 3, 1)), T(along(H, dir, 10, 2)), COAT[3], 1);
    poly([along(H, dir, D.to + 4, 0), along(H, dir, D.to + 1, -3), along(H, dir, 15, -1), along(H, dir, 8, 4), along(H, dir, 12, 4), along(H, dir, D.to + 3, 3)].map(T), [COAT[0], COAT[0], COAT[1], COAT[2]]);      // lapel
    line(T(along(H, dir, D.to + 1, -3)), T(along(H, dir, 8, 4)), COAT[3], 1); put(...T(along(H, dir, 5, 4)), SUEDE[0]); put(...T(along(H, dir, 1, 4)), SUEDE[0]);
    line(T(along(H, dir, 16, -6)), T(along(H, dir, 16, -2)), SHIRT[0], 2); line(T(along(H, dir, 4, -6)), T(along(H, dir, 4, -1)), COAT[3], 1);
    // head: swept hair, big round glasses that catch the light
    cap(T(along(S, dir, 3, 1)), 3.6, hp(1, -4), 3.6, SKIN);
    cap(hp(-2, 1), 7.4, hp(-1, 2), 7.4, HAIR); cap(hp(2, -1), 6.6, hp(3, 0), 6.6, SKIN); cap(hp(8, -2), 1.8, hp(9, -2), 1.6, SKIN); cap(hp(3, -6), 3.4, hp(5, -6), 2.8, SKIN);
    cap(hp(-5, 6), 4, hp(4, 8), 3.6, HAIR); cap(hp(4, 8), 3, hp(8, 6), 1.8, HAIR); cap(hp(-7, 2), 3, hp(-6, -3), 2.2, HAIR); cap(hp(-3, 10), 2.4, hp(-8, 12), 1, HAIR); cap(hp(1, 10), 2.2, hp(-2, 14), 0.9, HAIR);
    cap(hp(-2, -1), 1.9, hp(-2, -2), 1.7, SKIN);
    const glint = frame % 150 < 8;
    const BLACK = [DARK[3], DARK[3], DARK[3], DARK[3]], LENS = glint ? [PALE[0], PALE[0], PALE[0], PALE[0]] : [PALE[0], ICE[1], ICE[1], ICE[1]];
    line(hp(1, 1.5), hp(-4, 2.5), DARK[3], 2); line(hp(5, -5), hp(8, -5), SKIN[3], 1);
    for (const [x, r] of [[9.5, 3.2], [3.6, 4]]) { cap(hp(x, 0.6), r, hp(x, 0.6), r, BLACK); cap(hp(x, 0.6), r - 1.3, hp(x, 0.6), r - 1.3, LENS); if (!glint) put(...hp(x + 0.8, 0.4), DARK[3]); }
    // in the off hand: the coffee
    if (mv === 'coffee' && f.t > 4) { const q = inB(-2); poly([q(-1, -5), q(7, -5), q(7, 4), q(-1, 4)], MUG); line(q(0, -5), q(6, -5), WOOD[3], 1); line(q(-3, -3), q(-3, 1), MUG[2], 1); put(...q(-2, -3), MUG[2]); put(...q(-2, 1), MUG[2]); for (let i = 0; i < 3; i++) { const u = (frame + i * 9) % 27; put(...q(1 + i * 2 + Math.sin(u * 0.4) * 1.5, -7 - u * 0.5), PALE[1]); } cap(q(0, 3), 2.6, q(1, 4), 2.6, SKIN); }
    const h = A.end, w = (n, o) => T(along(h, wd, n, o));
    if (mv === 'chalk' && f.t < start) { const c = T(B.end); cap([c[0] - 1, c[1] - 2], 1.8, [c[0] + 5, c[1] - 5], 1.6, PALE); cap(c, 3, c, 3, SKIN);
    }
    if (mv === 'write') { cap(w(0, 0), 1.6, w(8, 0), 1.4, PALE);           // chalk, for the blackboard
    } else if (mv !== 'cow') {                             // four hundred pages, hardbound
      const k = mv === 'book' ? 1.25 : 1, z = (n, o) => w(n * k, o * k);
      poly([z(-3, -9), z(21, -9), z(21, 8), z(-3, 8)], BOOK); poly([z(-1, 4), z(20, 4), z(20, 10), z(-1, 10)], PALE); for (const n of [6, 8]) line(z(0, n), z(19, n), PALE[2], 1);
      line(z(-3, 10), z(21, 10), BOOK[1], 2); line(z(4, -4), z(15, -4), GOLD[0], 1); line(z(6, -1), z(13, -1), GOLD[1], 1);
    }
    arm(K, A, S, COAT, COAT, SKIN, 4.9);
    patch(A, S, 3); cuff(A, 3.4);
  }
  const OUTFIT = { janitor, science, grad, dean, arts, librarian, engineer, paul };

  // Materials a finisher can turn a fighter into
  const MAT = { ice: ICE, char: R('#5a4a4c', '#332a33', '#211b26', '#141019'), bark: R('#9ad8ff', '#4a8ae0', '#3a4aa8', '#2a2470'), light: R('#ffffff', '#fffbe0', '#ffdf7e', '#e6a338'), soul: SOUL, shade: R('#8c1730', '#4d0f26', '#2a1226', '#171020') };
  // --- summoned things ---------------------------------------------------------
  const WISP = R('#f6fff0', '#a5f0b4', '#46ad85', '#1f6560'), o2 = (x, y) => [OX + x, OY + y];
  const HIDE = R('#ffffff', '#f2ece4', '#c3b8b4', '#867c86'), PATCH = R('#544c5c', '#332d3a', '#221d2a', '#17131f'), PINK = R('#ffd0c8', '#f0a09c', '#c06c74', '#84424e');
  const PROP = {
    sleep(t) { const a = t * 0.16, q = (x, y) => o2(x, y - 50); cap(q(0, 0), 11 + Math.sin(a * 2), q(0, 0), 11 + Math.sin(a * 2), [SOUL[1], SOUL[2], SOUL[3], NIGHT[1]]); cap(q(2, -2), 6, q(2, -2), 6, SOUL); for (let k = 0; k < 4; k++) cap(q(Math.cos(a + k * 1.57) * 15, Math.sin(a + k * 1.57) * 9), 1.8, q(Math.cos(a + k * 1.57 - 0.3) * 15, Math.sin(a + k * 1.57 - 0.3) * 9), 1, PALE); },
    chalk() { const q = (x, y) => o2(x, y - 50); cap(q(-6, 0), 2.6, q(6, 0), 2.4, PALE); line(q(-5, 1), q(5, 1), PALE[2], 1); },
    // t under 1000: in the air, legs flailing; 1000 up: lying in a daze; 2000 up: strolling
    cow(t) {
      const fly = t < 1000, sit = t >= 1000 && t < 2000, n = t % 1000, a = Math.sin(n * 0.5), b = Math.cos(n * 0.5), st = Math.sin(n * 0.2), low = sit ? 13 : 0;
      const Q = (x, y) => o2(x, Math.min(-1, y + low + (fly || sit ? 0 : Math.abs(st) * -1)));
      const L = (x, sw, far) => { const r = far ? [HIDE[1], HIDE[2], HIDE[3], HIDE[3]] : HIDE, kn = sit ? Q(x + 6, -14) : Q(x + sw * 0.5, -10), ft = sit ? Q(x + 14, -14) : Q(x + sw, -2); cap(Q(x, -18), 4, kn, 3, r); cap(kn, 2.8, ft, 2.4, r); cap(ft, 2.6, [ft[0] + 2, ft[1]], 2.6, PATCH); };
      const sw = k => fly ? [a, b, -a, -b][k] * 11 : st * [7, -7, -7, 7][k];
      // tail
      const t0 = Q(-25, -32), t1 = Q(-33, -30 + (fly ? a * 9 : 4)), t2 = Q(-36 - b * 2, -20 + (fly ? b * 14 : 4)); cap(t0, 1.6, t1, 1.3, HIDE); cap(t1, 1.3, t2, 1.2, HIDE); cap(t2, 2.6, [t2[0], t2[1] + 3], 1.6, PATCH);
      L(-14, sw(0), 1); L(17, sw(1), 1);
      cap(Q(-17, -27), 12, Q(15, -28), 11.5, HIDE); cap(Q(-8, -15), 4.6, Q(-4, -14), 4, PINK); for (const x of [-9, -5]) cap(Q(x, -11), 1.3, Q(x, -10), 1.2, PINK);
      for (const [x, y, r, x2] of [[-19, -33, 6.5, -13], [2, -35, 5, 8], [-4, -24, 4.5, 0], [16, -25, 4.2, 18]]) cap(Q(x, y), r, Q(x2, y + 1), r - 1.2, PATCH);
      L(-18, sw(2)); L(13, sw(3));
      // neck, head, horns, bell
      const hy = fly ? a * 2 : sit ? 3 : 0, E = (x, y) => Q(x, y + hy);
      cap(Q(16, -32), 8, E(26, -39), 6.5, HIDE); cap(E(20, -44), 2.6, E(14, -42), 1.6, PATCH); cap(E(25, -47), 1.5, E(23, -53), 0.8, BONE); cap(E(31, -48), 1.5, E(33, -54), 0.8, BONE);
      cap(E(28, -42), 6.6, E(34, -37), 5.2, HIDE); cap(E(26, -45), 4, E(29, -42), 3.6, PATCH); cap(E(36, -34), 4.6, E(40, -33), 4.2, PINK); put(...E(41, -35), PINK[3]); put(...E(38, -36), PINK[3]);
      if (fly) { cap(E(38, -29), 2.2, E(40, -28), 1.8, DARK); cap(E(31, -42), 2.9, E(31, -42), 2.9, [PALE[0], PALE[0], PALE[0], PALE[1]]); cap(E(32, -42), 1, E(32, -42), 1, DARK); }
      else if (sit) { line(E(29, -44), E(33, -40), DARK[3], 1); line(E(33, -44), E(29, -40), DARK[3], 1); }
      else { cap(E(32, -42), 1.5, E(32, -42), 1.5, DARK); put(...E(32, -43), PALE[0]); line(E(37, -30), E(41, -30), PINK[3], 1); }
      cap(E(22, -27), 2.6, E(22, -26), 3, GOLD); line(E(18, -33), E(24, -29), TIE[1], 2);
    },
    // t = growth, 0 to 100: an easel rises and the victim becomes an abstract painting
    tree(t) {
      const k = Math.min(1, t / 45), l = Math.max(0, Math.min(1, (t - 35) / 45)), top = -112 * k;
      cap(o2(0, 0), 2, o2(0, top + 6), 1.6, [WOOD[1], WOOD[2], WOOD[3], WOOD[3]]);
      if (k > 0.35) {
        const c = Math.min(1, (k - 0.35) / 0.5), y0 = -30, y1 = -30 - 76 * c, q = (x, y) => o2(x, y);
        poly([q(-32, y0 + 2), q(32, y0 + 2), q(32, y1 - 2), q(-32, y1 - 2)], WOOD); poly([q(-29, y0), q(29, y0), q(29, y1), q(-29, y1)], R('#ffffff', '#fbf6ec', '#e8dfcc', '#c8bca6'));
        if (l) {
          const s = l;
          cap(q(-12, -66), 13 * s, q(-12, -66), 13 * s, PAINTS[0]); poly([q(4, -38), q(26, -38), q(14, -38 - 34 * s)], PAINTS[1]);
          cap(q(-26, -88), 3 * s, q(24, -94), 3 * s, PAINTS[2]); cap(q(16, -60), 7 * s, q(18, -84), 5 * s, PAINTS[3]);
          for (let i = 0; i < 6; i++) put(...q(-20 + i * 8, -42 - (i & 1) * 5), SPLAT[i % 5]);
          if (l > 0.8) { for (const x of [-16, -7]) cap(q(x, -70), 2, q(x, -69), 2, flat(INKD)); cap(q(-12, -59), 2.6, q(-11, -59), 2.6, flat(INKD)); cap(q(-12, -59), 1.2, q(-11, -59), 1.2, PAINTS[1]); }
        }
        line(q(-29, y0 + 1), q(29, y0 + 1), WOOD[3], 1);
      }
      for (const s of [-1, 1]) cap(o2(s * 30, 1), 2.2, o2(s * 8, top), 1.6, WOOD);
      if (k > 0.3) cap(o2(-34, -28), 2, o2(34, -28), 2, WOOD);
      if (l > 0.8) for (let i = 0; i < 16; i++) { const a = i * 2.4, q = o2(Math.cos(a) * (12 + i * 2.4), -100 + Math.sin(a) * (6 + i * 1.2)); cap(q, 1.6, q, 1.6, PAINTS[i % 4]); }
    },
    // t = how far they have opened, 0 to 100: a fan of mops spreading behind the janitor
    wings(t) {
      const k = Math.min(1, t / 100), f = Math.sin(t * 0.35) * 3, root = o2(-4, -58);
      for (let i = 0; i < 5; i++) {
        const a = rad(-168 + i * 26 * k) + Math.sin(t * 0.2 + i) * 0.03, L = 14 + 46 * k, tip = [root[0] + Math.cos(a) * L, root[1] + Math.sin(a) * L], d = [Math.cos(a), Math.sin(a)];
        cap(root, 1.8, tip, 1.5, POLE); cap(along(tip, d, 0, -4), 2, along(tip, d, 0, 4), 2, STEEL);
        for (let j = -4; j <= 4; j++) cap(along(tip, d, 1, j * 1.1), 1.4, along(tip, d, 10 + (j & 1) * 2 - Math.abs(j) * 0.6, j * 2.2 + f * (j / 4)), 1.1, j & 1 ? MOPS : [MOPS[1], MOPS[1], MOPS[2], MOPS[3]]);
      }
      cap(root, 4, root, 4, STEEL);
    },
    // a giant papier-mache moose, galloping
    bear(t) {
      const g1 = Math.sin(t * 0.42), g2 = Math.cos(t * 0.42), b = Math.abs(g1) * 4, MD = [MOOSE[2], MOOSE[2], MOOSE[3], MOOSE[3]];
      const leg = (x, ph, r) => { const kn = o2(x + ph * 7, -17 - b * 0.5), ft = o2(x + ph * 13, -2); cap(o2(x, -30 - b), 5.4, kn, 3, r); cap(kn, 3, ft, 2.2, r); cap(ft, 2.6, [ft[0] + 2, ft[1]], 2.4, flat(INKD)); };
      leg(-20, g1, MD); leg(16, g2, MD);
      const ah = (dx, r) => { poly([o2(30 + dx, -54 - b), o2(22 + dx, -64 - b), o2(24 + dx, -74 - b), o2(32 + dx, -70 - b), o2(38 + dx, -78 - b), o2(44 + dx, -70 - b), o2(40 + dx, -56 - b)], r); for (const [x, y] of [[22, -74], [28, -78], [34, -80], [40, -80]]) cap(o2(x + dx + 2, y - b + 4), 1.6, o2(x + dx, y - b), 0.8, r); };
      ah(-6, [ANTLER[2], ANTLER[2], ANTLER[3], ANTLER[3]]);
      cap(o2(-24, -40 - b), 13, o2(12, -42 - b), 15, MOOSE); cap(o2(8, -52 - b), 9, o2(18, -50 - b), 8, MOOSE);
      cap(o2(-37, -46 - b), 2, o2(-40, -42 - b), 1.6, MOOSE);
      // newspaper showing through, and tape
      const sheet = (x0, y0, w, h) => { poly([o2(x0, y0 - b), o2(x0 + w, y0 - b - 1), o2(x0 + w, y0 + h - b), o2(x0, y0 + h - b + 1)], PAPER); for (let y = y0 + 2; y < y0 + h - 1; y += 2) for (let x = x0 + 1; x < x0 + w - 1; x++) if (hash(x, y) > 0.35) put(...o2(x, y - b), PAPER[3]); };
      sheet(-22, -48, 13, 10); sheet(4, -56, 9, 7); line(o2(-26, -36 - b), o2(-8, -46 - b), C('#f4e6a0'), 2);
      leg(-26, -g1, MOOSE); leg(12, -g2, MOOSE);
      cap(o2(18, -46 - b), 8, o2(30, -42 - b), 7, MOOSE); cap(o2(30, -44 - b), 7, o2(46, -38 - b), 5.4, MOOSE); cap(o2(46, -36 - b), 5.2, o2(50, -32 - b), 4.6, MOOSE);
      put(...o2(52, -33 - b), INKD); cap(o2(36, -33 - b), 2.4, o2(35, -26 - b), 1.6, MOOSE); line(o2(44, -31 - b), o2(49, -30 - b), MOOSE[3], 1);
      cap(o2(26, -50 - b), 2.6, o2(22, -55 - b), 1.4, MOOSE);
      cap(o2(38, -46 - b), 3.4, o2(38, -46 - b), 3.4, R('#ffffff', '#ffffff', '#e4e4ec', '#9a9aae')); cap(o2(39 + g1, -45 - b + g2 * 0.8), 1.4, o2(39 + g1, -45 - b + g2 * 0.8), 1.4, flat(INKD));
      ah(2, ANTLER);
    },
    // a paint balloon, wobbling as it flies; t = frames in the air
    hawk(t) {
      const s = Math.sin(t * 0.5) * 1.2;
      for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i * 6) % 18; cap(o2(-9 - u, -63 + i * 3 + u * 0.4), Math.max(0.6, 1.8 - u * 0.07), o2(-9 - u, -63 + i * 3 + u * 0.4), Math.max(0.6, 1.8 - u * 0.07), PAINTS[i + 1]); }
      cap(o2(-6, -66), 1, o2(-11, -64 + Math.sin(t * 0.6) * 2), 0.6, flat(C('#f0e8d8')));
      poly([o2(-6, -66), o2(-3, -69), o2(-3, -63)], BALLOON);
      cap(o2(3 - s, -66), 8 + s * 0.3, o2(5 + s, -66), 8 - s * 0.3, BALLOON);
      cap(o2(0, -70), 2.4, o2(1, -71), 2, PAINTS[2]); cap(o2(8, -62), 2, o2(9, -62), 1.6, PAINTS[0]); cap(o2(1, -61), 1.4, o2(1, -61), 1.4, PAINTS[3]);
      cap(o2(7, -70), 1.6, o2(8, -71), 1.2, flat(C('#ffffff')));
    },
    // a walking stack of books with a temper
    bones(t) {
      const up = Math.min(1, t / 26), y = (1 - up) * 60, g1 = Math.sin(t * 0.4) * (up === 1 ? 7 : 2), P2 = (x, yy) => o2(x, yy + y), clip = OY;
      for (const [x, s] of [[-5, 1], [7, -1]]) { cap(P2(x, -13), 1.6, P2(x + g1 * s * 0.5, -2), 1.4, flat(DARK[1])); cap(P2(x + g1 * s * 0.5, -2), 2, P2(x + g1 * s * 0.5 + 4, -1), 2, flat(INKD)); }
      let yy = -12;
      [[30, 7, BOOKR, -1], [26, 6, BOOKG, 2], [28, 7, BOOKB, 0], [22, 6, BOOKY, 3], [27, 7, BOOK, 1]].forEach(([w, h, r, dx], n) => {
        const x0 = dx - w / 2 + Math.sin(t * 0.4 + n) * (up === 1 ? 1 : 0), x1 = x0 + w;
        poly([P2(x0, yy), P2(x1, yy), P2(x1, yy - h), P2(x0, yy - h)], r);
        line(P2(x1 - 1, yy - 1), P2(x1 - 1, yy - h + 1), PALE[0], 1); for (let x = x0 + 4; x < x1 - 3; x += 3) put(...P2(x, yy - h + 1), PALE[1]);
        line(P2(x0 + 3, yy - 2), P2(x0 + 3, yy - h + 2), GOLD[1], 1);
        yy -= h;
      });
      for (const s of [-1, 1]) cap(P2(s * 14, -30), 1.4, P2(s * 20, -36 + g1 * 0.6 * s), 1.2, flat(DARK[1]));
      for (const x of [2, 9]) { cap(P2(x, -28), 2, P2(x, -28), 2, flat(C('#ffffff'))); put(...P2(x + 1, -28), INKD); } line(P2(0, -32), P2(4, -31), INKD, 1); line(P2(11, -32), P2(7, -31), INKD, 1);
      const op = Math.max(0, Math.sin(t * 0.3)) * 0.6, c = Math.cos(op), s = Math.sin(op), e = [-12 + 26 * c, yy - 26 * s], n = [-s * 4, -c * 4];
      if (op > 0.1) { poly([P2(-12, yy), P2(e[0], e[1]), P2(14, yy)], WHITE1); for (let i = 1; i < 4; i++) line(P2(-10, yy - 1), P2(-12 + 24 * c * i / 4 + 2, yy - 24 * s * i / 4), PALE[2], 1); }
      poly([P2(-12, yy), P2(e[0], e[1]), P2(e[0] + n[0], e[1] + n[1]), P2(-12 + n[0], yy + n[1])], BOOK); line(P2(-11, yy - 2), P2(e[0] - 1, e[1] - 2), GOLD[1], 1);
      for (let yy2 = clip + 1; yy2 < BH; yy2++) for (let x = 0; x < BW; x++) px[yy2 * BW + x] = 0;
    },
    // a "SHHH" speech bubble (the letters are written over it by the game, so they never mirror)
    skull(t) {
      const wob = Math.sin(t * 0.3);
      poly([o2(-6, -44), o2(-16, -36), o2(-2, -46)], BUBBLE);
      cap(o2(-6, -50 + wob), 9, o2(10, -50 - wob), 9, BUBBLE);
      for (const x of [-4, 0, 4, 8]) put(...o2(x, -58), C('#ffffff'));
    },
    // clay hands rising from the floor to grab
    roots(t) {
      const k = t < 26 ? 0.1 : t < 31 ? (t - 25) / 6 : t > 48 ? Math.max(0, (57 - t) / 9) : 1;
      [[-13, 48, 1], [13, 56, -1]].forEach(([x, h, s]) => {
        const w0 = o2(x, 3), wr = o2(x + s * 2 * k, -h * k * 0.62), pm = o2(x + s * 3 * k, -h * k * 0.82);
        cap(w0, 6.4, wr, 5, CLAY); cap(wr, 5, pm, 6, CLAY);
        if (k > 0.4) {
          for (let j = 0; j < 4; j++) { const b0 = [pm[0] + (j - 1.5) * 2.6, pm[1] - 4], b1 = [b0[0] - s * 3, b0[1] - 7 * k], b2 = [b1[0] - s * 5 * k, b1[1] + 2]; cap(b0, 1.8, b1, 1.6, CLAY); cap(b1, 1.6, b2, 1.3, CLAY); }
          cap([pm[0] - s * 5, pm[1] + 1], 1.8, [pm[0] - s * 9, pm[1] - 3], 1.5, CLAY);
          for (let a = 0; a < 6; a += 1.3) put(Math.round(pm[0] + Math.cos(a) * 2), Math.round(pm[1] + 2 + Math.sin(a) * 2), CLAY[2]);
        }
        for (const dx of [-8, 7]) cap(o2(x + dx, 1), 2.4, o2(x + dx + 1, 0), 2, CLAY);
      });
    },
    // a hydraulic piston arm with a claw, bursting up from the floor
    tentacle(t) {
      const k = t < 10 ? 0 : t < 15 ? (t - 9) / 6 : t > 34 ? Math.max(0, (47 - t) / 13) : 1; if (!k) return;
      const h = 104 * k, sw = Math.sin(t * 0.16) * 4 * k, p1 = o2(sw * 0.25, -8 - h * 0.38), p2 = o2(sw * 0.65, -8 - h * 0.7), p3 = o2(sw, -h);
      line(o2(-9, -4), [p1[0] - 7, p1[1] + 8], INKD, 2); line([p1[0] - 7, p1[1] + 8], [p2[0] - 5, p2[1] + 6], INKD, 2);
      cap(o2(0, -6), 7, p1, 6.4, [STEEL[1], STEEL[2], STEEL[3], STEEL[3]]); cap(p1, 4.8, p2, 4.4, STEEL); cap(p2, 3.4, p3, 3.2, STEEL);
      line([p1[0] - 2, p1[1] + 4], [p2[0] - 2, p2[1]], C('#ffffff'), 1);
      for (const [p, r] of [[p1, 7.6], [p2, 5.6]]) { cap([p[0] - r, p[1]], 1.8, [p[0] + r, p[1]], 1.8, HAT); }
      const op = 4 + Math.sin(t * 0.5) * 2;
      cap(p3, 4.6, p3, 4.6, flat(DARK[1])); cap(p3, 3, p3, 3, HAT);
      for (const s of [-1, 1]) { const a = [p3[0] + s * op, p3[1] - 6], b = [p3[0] + s * (op - 3), p3[1] - 13]; cap(p3, 2.2, a, 2, STEEL); cap(a, 2, b, 1.2, STEEL); }
      poly([o2(-13, 4), o2(13, 4), o2(11, -8), o2(-11, -8)], HAT); for (let x = -12; x < 12; x += 5) line(o2(x, 3), o2(x + 4, -7), INKD, 2);
      line(o2(-11, -8), o2(11, -8), HAT[3], 1);
    },
    // a giant bookcase golem; slams on 44, 66 and 88
    colossus(t) {
      const rise = Math.min(1, t / 24) * (t > 98 ? Math.max(0, (112 - t) / 14) : 1), y = (1 - rise) * 120, hit = [44, 66, 88].find(h => t <= h + 8) || 88, lead = hit - t;
      const fy = lead > 12 ? -112 : lead > 0 ? -112 + (12 - lead) * (12 - lead) * 0.7 : -11, Q = (x, yy) => o2(x - 30, Math.min(3, yy + y));
      for (const x of [-10, 12]) cap(Q(x, -12), 4, Q(x, 2), 3.6, WOOD);
      cap(Q(-18, -70), 4, Q(-26, -44), 3.6, WOOD); poly([Q(-31, -46), Q(-21, -46), Q(-21, -34), Q(-31, -34)], BOOKG);
      poly([Q(-20, -10), Q(24, -10), Q(24, -100), Q(-20, -100)], WOOD); poly([Q(-17, -14), Q(21, -14), Q(21, -96), Q(-17, -96)], flat(C('#3a2418')));
      [-14, -34, -54, -74].forEach((sy, r) => {
        let x = -16;
        for (let n = 0; x < 19; n++) { const w = 3 + Math.floor(hash(n, r) * 3), hh = 13 + Math.floor(hash(r, n + 9) * 5), ramp = [BOOKR, BOOKG, BOOKB, BOOKY, BOOK][Math.floor(hash(n + 3, r * 7) * 5)]; poly([Q(x, sy - 1), Q(x + w - 1, sy - 1), Q(x + w - 1, sy - hh), Q(x, sy - hh)], ramp); put(...Q(x + 1, sy - hh + 3), GOLD[0]); x += w; }
        cap(Q(-18, sy), 1.6, Q(22, sy), 1.6, WOOD);
      });
      poly([Q(-24, -100), Q(28, -100), Q(26, -108), Q(-22, -108)], WOOD); line(Q(-24, -101), Q(28, -101), WOOD[0], 1);
      poly([Q(-6, -86), Q(14, -86), Q(14, -94), Q(-6, -94)], flat(INKD)); for (const x of [-1, 9]) cap(Q(x, -90), 2.2, Q(x + 2, -90), 2, SOUL);
      const fist = o2(4, Math.min(-11, fy + y)), el = [OX + 18, (fist[1] + Q(0, -70)[1]) / 2 - 12];
      cap(Q(22, -70), 5, el, 4.4, WOOD); cap(el, 4.4, fist, 4.4, WOOD);
      poly([[fist[0] - 13, fist[1] - 9], [fist[0] + 13, fist[1] - 9], [fist[0] + 13, fist[1] + 9], [fist[0] - 13, fist[1] + 9]], BOOKR);
      line([fist[0] - 12, fist[1] + 7], [fist[0] + 12, fist[1] + 7], PALE[0], 2); line([fist[0] - 13, fist[1] - 3], [fist[0] + 13, fist[1] - 3], GOLD[1], 1); line([fist[0] - 13, fist[1] + 2], [fist[0] + 13, fist[1] + 2], GOLD[1], 1);
    }
  };

  // Draw one fighter; x,y = feet on screen. Returns weapon points for slash trails.
  const INK = C('#120d1c'), WHITE = C('#fff8ea');
  function draw(ctx, f, x, y, frame, o = {}) {
    const K = skeleton(f.cls, poseOf(f, frame));
    px.fill(0);
    const sway = Math.sin(frame * 0.06) * 1.5 + (f.vx ? Math.max(-5, Math.min(6, f.vx * f.face / 9)) : 0);
    OUTFIT[f.cls](K, sway, frame, f);
    blit(ctx, x, y, f.face, o);
  }
  // A summoned creature; x,y = the ground point below it.
  function prop(ctx, name, t, x, y, face, o = {}) { px.fill(0); PROP[name](t); blit(ctx, x, y, face, o); }
  const hash = (x, y) => { let h = Math.imul(x + 911, 374761393) ^ Math.imul(y + 577, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  // Finisher effects on the finished sprite: turn to a material, dissolve, split in two, break into pieces.
  function remake(o) {
    if (o.mat) { const m = MAT[o.mat], top = OY - (o.rise === undefined ? 200 : o.rise); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x, c = px[i]; if (c && y + hash(x >> 1, 7) * 7 > top) { const l = ((c & 255) * 2 + (c >> 8 & 255) * 5 + (c >> 16 & 255)) >> 3; px[i] = m[l > 165 ? 0 : l > 95 ? 1 : l > 45 ? 2 : 3]; } } }
    if (o.dissolve) for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x; if (px[i] && hash(x >> 1, y >> 1) * 0.35 + 0.65 * Math.max(0, 1 - (OY - y) / 92) < o.dissolve) px[i] = 0; }
    if (!o.split && !o.shards) return;
    tmp.set(px); px.fill(0);
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const c = tmp[y * BW + x]; if (!c) continue;
      if (o.split) { const up = y < OY - 46 + (x - OX) * 0.6; put(up ? x + o.split : x, up ? y + o.split * 0.6 : y, c); continue; }
      const row = Math.floor((y + hash(x >> 3, 3) * 5) / 9), col = Math.floor((x + (row & 1) * 5) / 10), a = hash(col, row), b = hash(row, col + 40), vy = 1 + a * 3.4, drop = Math.max(0, OY - 2 - b * 5 - (row * 9 + 4));
      const k = Math.min(o.shards, (vy + Math.sqrt(vy * vy + 0.6 * drop)) / 0.3);
      put(x + Math.round((b - 0.42) * 4.4 * k * 0.6), y + Math.round(-vy * k + 0.15 * k * k), c);
    }
  }
  function blit(ctx, x, y, face, o) {
    const rim = o.rim ? C(o.rim) : INK;
    if (o.mat || o.dissolve || o.split || o.shards) remake(o);
    tmp.set(px);
    for (let yy = 1; yy < BH - 1; yy++) for (let xx = 1; xx < BW - 1; xx++) {
      const i = yy * BW + xx;
      if (!tmp[i]) { if (tmp[i - 1] || tmp[i + 1] || tmp[i - BW] || tmp[i + BW]) px[i] = rim; }
      else if (o.white) px[i] = WHITE;
      else if (o.tint) { const c = tmp[i], t = o.tint; px[i] = (0xff000000 | ((c >> 16 & 255) * 5 + t[2] * 3 >> 3) << 16 | ((c >> 8 & 255) * 5 + t[1] * 3 >> 3) << 8 | ((c & 255) * 5 + t[0] * 3 >> 3)) >>> 0; }
    }
    g.putImageData(img, 0, 0);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (face < 0) ctx.scale(-1, 1);
    if (o.scale) ctx.scale(o.scale, o.scale);
    if (o.rot) { ctx.translate(0, -27); ctx.rotate(o.rot); ctx.translate(0, 27); }
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    ctx.drawImage(canvas, -OX, -OY);
    ctx.restore();
  }
  // Weapon hilt and tip relative to the feet (forward, up), without frame-stepping, for trails.
  function weapon(f, frame) {
    const K = skeleton(f.cls, poseOf(f, frame, true)), a = K.T(K.A.end), b = K.T(K.tip), c = K.T(K.B.end), h = K.T(K.head);
    const r = p => [p[0] - OX, OY - p[1]];
    return { hilt: r(a), tip: r(b), off: r(c), head: r(h) };
  }
  window.Sprites = { draw, prop, weapon };
})();
