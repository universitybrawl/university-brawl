// The ten province arenas, part two: Quebec, New Brunswick, Nova Scotia, Prince Edward Island and Newfoundland. The kit is in arenas.js.
(function () {
  'use strict';
  const { layer, rng, box, ridge, tiles, ground, W, H } = Stage.kit;
  const { LW, rgb, pixels, ramp, sky, ball, glow, back, slide, off, specks, wrap, line, ell, trap, gradient, water, cloud, shimmer, gulls, snowfall, add, campus, campusFX, pine } = Stage.uni;
  const BLUE = '#2a4aa8', GOLD = '#f2c23a', WHITE = '#f4f4f0', RED = '#d8343a', GREEN = '#2e8a4a';
  const snowTop = (c, col = [232, 240, 252]) => {      // snow on what faces the sky in a painted layer
    const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, w = c.width;
    for (let x = 0; x < w; x++) for (let y = 1; y < c.height - 2; y++) { const i = (y * w + x) * 4; if (!d[i + 3] || d[i - w * 4 + 3]) continue; for (let k = 0; k < 2; k++) { const j = i + k * w * 4; if (d[j + 3]) { d[j] = col[0]; d[j + 1] = col[1]; d[j + 2] = col[2]; } } }
    g.putImageData(im, 0, 0);
  };

  // ------------------------------------------------------------------ Quebec: a castle-like hotel on the cliff over the river, snow, fleur-de-lis banners
  add('qc', 'QUEBEC UNIVERSITY', () => {
    const s = sky(['#0a1230', '#142048', '#203266', '#304a82', '#4a6a9e', '#7c94b8'], 1.1, g => { const r = rng(6); for (let i = 0; i < 60; i++) box(g, r() > 0.8 ? '#ffffff' : '#8aa0d0', r() * 480, r() * 70, 1, 1); });
    const far = ridge(9, 600, 128, 24, '#26385a', '#34486a', '#c8d4e4', 40);
    const BR = ['#c87c5c', '#9e5c46', '#703e34', '#40242a'], CU = ['#7ac4aa', '#4e9a84', '#326e60', '#1c403c'], RK = ['#6e6878', '#524c5e', '#3a3448', '#221e2e'], CX = 340, LIT = ['#ffd27a', '#ffe8a8', '#2a2030'];
    const land = layer(LW, H, g => {
      const r = rng(5);
      for (let x = 112; x < 590; x += 9 + ((x * 7) % 5)) { const h = 6 + ((x * 13) % 7); box(g, '#2a2438', x, 130 - h, 8, h + 2); box(g, '#3a3450', x, 130 - h, 2, h); if (r() > 0.3) box(g, LIT[0], x + 2 + ((x >> 2) & 3), 132 - h, 2, 2); }      // the lower town
      for (let x = 150; x < 560; x++) {      // the cliff
        const top = x < 232 ? 104 + Math.pow((232 - x) / 82, 1.5) * 22 : x > 468 ? 104 + Math.pow((x - 468) / 92, 1.5) * 22 : 104 + Math.sin(x * 0.07) * 1.2;
        for (let y = Math.round(top); y < 124; y++) box(g, y - top < 2 ? RK[0] : ((x + y * 2) >> 3) % 3 === 0 ? RK[2] : ((x * 3 + y) % 13 === 0 ? RK[3] : RK[1]), x, y, 1, 1);
        if (r() > 0.9) box(g, '#c8d4e8', x, top + 5 + Math.floor(r() * 3) * 5, 2 + r() * 4, 1);
      }
      for (let i = 0; i < 14; i++) { const x = 160 + r() * 380; if (Math.abs(x - CX) < 90) continue; pine(g, x, 112 + r() * 10, 8 + r() * 6, ['#3e5a5a', '#24403e', '#16282a', '#2a2020'], '#d8e4f4'); }
      box(g, '#2a2236', 176, 101, 90, 3); for (let x = 178; x < 264; x += 6) { box(g, '#1a1424', x, 98, 1, 3); box(g, LIT[1], x, 97, 1, 1); }      // the terrace boardwalk
      for (const x of [196, 226]) { box(g, CU[2], x - 4, 94, 9, 3); box(g, CU[0], x - 3, 93, 7, 1); box(g, '#2a2236', x - 3, 97, 7, 4); }
      // the hotel: wings, turrets, steep copper roofs and the tall central tower
      const wing = (x, w, top) => { box(g, BR[3], x - 1, top - 1, w + 2, 106 - top); box(g, BR[1], x, top, w, 105 - top); box(g, BR[0], x, top, 2, 105 - top); box(g, BR[2], x + w - 2, top, 2, 105 - top); for (let yy = top + 3; yy < 102; yy += 6) for (let xx = x + 3; xx < x + w - 3; xx += 4) box(g, r() > 0.3 ? LIT[r() > 0.7 ? 1 : 0] : LIT[2], xx, yy, 2, 3); };
      const steep = (x, w, top, h) => { for (let i = 0; i < h; i++) { const k = i * (w / 2 - 2) / h, x0 = x + k, x1 = x + w - k; box(g, CU[3], x0 - 1, top - i - 1, x1 - x0 + 2, 1); box(g, CU[1], x0, top - i - 1, x1 - x0, 1); box(g, CU[0], x0, top - i - 1, (x1 - x0) * 0.3, 1); box(g, CU[2], x0 + (x1 - x0) * 0.75, top - i - 1, (x1 - x0) * 0.25, 1); } for (let dx = x + 6; dx < x + w - 8; dx += 9) { box(g, CU[3], dx - 1, top - 9, 6, 7); box(g, LIT[r() > 0.4 ? 0 : 2], dx, top - 7, 4, 4); } };
      const turret = (cx, w, top) => { box(g, BR[3], cx - w / 2 - 1, top, w + 2, 105 - top); box(g, BR[1], cx - w / 2, top, w, 105 - top); box(g, BR[0], cx - w / 2, top, 2, 105 - top); box(g, BR[2], cx + w / 2 - 2, top, 2, 105 - top); for (let y = top + 4; y < 100; y += 7) box(g, LIT[r() > 0.3 ? 0 : 2], cx - 1, y, 2, 3); const h = w * 1.7; for (let i = 0; i < h; i++) { const q = (w / 2 + 1) * (i / h); box(g, CU[3], cx - q - 1, top - h + i, q * 2 + 2, 1); box(g, CU[1], cx - q, top - h + i, q * 2, 1); box(g, CU[0], cx - q, top - h + i, q * 0.6, 1); } box(g, '#1a1424', cx, top - h - 4, 1, 4); };
      steep(266, 54, 86, 14); wing(268, 50, 86); steep(360, 58, 88, 14); wing(362, 54, 88);
      steep(316, 48, 72, 12); wing(318, 44, 72);
      turret(268, 12, 80); turret(414, 12, 82); turret(318, 9, 66); turret(362, 9, 66);
      wing(328, 24, 40); for (let i = 0; i < 28; i++) { const q = 14 * (1 - i / 28); box(g, CU[3], CX - q - 1, 40 - i - 1, q * 2 + 2, 1); box(g, CU[1], CX - q, 40 - i - 1, q * 2, 1); box(g, CU[0], CX - q, 40 - i - 1, q * 0.7, 1); box(g, CU[2], CX + q * 0.5, 40 - i - 1, q * 0.5, 1); if (i % 7 === 3) { box(g, CU[3], CX - 3, 40 - i - 1, 6, 4); box(g, LIT[0], CX - 2, 40 - i, 4, 2); } }
      box(g, '#1a1424', CX, 6, 1, 6);
      snowTop(g.canvas);
      g.globalCompositeOperation = 'destination-over';
      g.drawImage(water(LW, 44, ['#4a6894', '#2e4a74', '#1e3258', '#142040'], 3, '#7a9ac4', '#0e1a34'), 0, 130);
      g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 40; i++) { const x = r() * LW, y = 134 + r() * 30, w = 4 + r() * 10 * (1 + (y - 132) / 20); box(g, '#9ab0cc', x, y, w, 1); box(g, '#e8f0fa', x + 1, y - 1, w - 2, 1); }
    });
    const fleur = [[0, -2], [0, -1], [-1, -1], [1, -1], [0, 0], [-1, 1], [0, 1], [1, 1]];
    const P = { wall: ['#9ea4b0', '#7c8290', '#5c6272', '#383c4c'], trim: ['#d4d8e0', '#a4a8b4', '#686c7a'], roof: ['#7ac4aa', '#4e9a84', '#326e60', '#1c403c'], glass: ['#1a2040', '#2e3a60', '#8a9ac0'], lit: 0.5, night: true, snow: true, tree: 'pine', leaf: ['#4a7066', '#2e5048', '#1a3430', '#3a2a24'], seed: 29,
      banner: (u, v) => (u === 4 || u === 5 || v === 10 || v === 11) ? WHITE : fleur.some(([a, b]) => [[2, 5], [7, 5], [2, 16], [7, 16]].some(([x, y]) => u === x + a && v === y + b)) ? WHITE : '#1a46a8' };
    const main = campus(P), floor = tiles(['#aab6ca', '#a0acc0', '#b6c2d4', '#96a2b6'], '#e8f0fa', '#5e6a84', ['#c8d4e4', '#8c98ae'], '#dce6f4');
    const flakes = specks(120, 3), floes = specks(10, 8);
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW); slide(ctx, far, cam, 0.12);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -14); ctx.drawImage(land, lo, 0);
      for (const [a, b, c] of floes) { const y = Math.round(134 + b * 26), x = Math.round(lo + wrap(a * LW + frame * (0.1 + b * 0.15), LW)), w = Math.round(6 + c * 10 + b * 8); ctx.fillStyle = '#7a90b0'; ctx.fillRect(x, y + 1, w, 1); ctx.fillStyle = '#eef4fc'; ctx.fillRect(x + 1, y, w - 2, 1); }
      ctx.restore();
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
      snowfall(ctx, flakes, cam, VW, frame);
    };
  }, 'QUEBEC U.');

  // ------------------------------------------------------------------ New Brunswick: the flowerpot rocks at low tide, a red covered bridge
  add('nb', 'NEW BRUNSWICK UNIVERSITY', () => {
    const CL = ['#ffffff', '#eef2f4', '#c4d0dc', '#9aacc4'];
    const s = sky(['#3a78c2', '#5292d0', '#78aedc', '#a4c8e4', '#cfe0ea', '#eef0e8'], 0.9, g => { for (const [x, y, w, h, k] of [[30, 30, 80, 18, 1], [300, 20, 100, 22, 2], [190, 64, 60, 12, 3]]) g.drawImage(cloud(w, h, CL, k), x, y); });
    const far = ridge(3, 600, 116, 14, '#5e7e90', '#7292a2', null, 60);
    const RK = ['#d89a70', '#b07050', '#7e4c3c', '#4a2c28'], ALG = ['#4e4a34', '#36342a', '#24221e'], FO = ['#4e7a4a', '#34603c', '#22442e', '#2a2020'];
    const land = layer(LW, H, g => {
      const r = rng(7);
      g.drawImage(water(LW, 10, ['#8ab2ca', '#6a96b4', '#5a86a6'], 1, '#cfe4ee', '#4e7898'), 0, 110);
      g.drawImage(gradient(LW, 56, ['#b07460', '#965c4a', '#7a4a3e', '#5e3a32']), 0, 118);
      for (let i = 0; i < 260; i++) { const y = 118 + Math.pow(r(), 0.8) * 50, l = 3 + (y - 118) * 0.8 * r(); box(g, r() > 0.4 ? '#a8bccc' : '#cddce6', r() * LW, y, l, 1); }      // the sky in the wet mud
      for (let k = 0; k < 3; k++) { let x = 120 + k * 150 + r() * 40; for (let y = 120; y < 172; y++) { const w = 1 + (y - 118) * 0.12; box(g, '#c08c72', x, y, w + 1, 1); box(g, '#7a9ab4', x + 1, y, w, 1); x += Math.sin(y * 0.3 + k) * 2; } }
      const cliff = (x0, x1, topF) => { for (let x = x0; x < x1; x++) { const top = topF(x); for (let y = Math.round(top); y < 124; y++) { const t = (y - top) / (124 - top); box(g, t > 0.8 ? ALG[t > 0.92 ? 2 : 1] : y - top < 2 ? '#6a8a4a' : (y + ((x >> 3) & 1)) % 6 === 0 ? RK[2] : (x * 7 + y) % 17 === 0 ? RK[3] : RK[(x >> 2) % 5 === 0 ? 0 : 1], x, y, 1, 1); } } };
      cliff(0, 196, x => 74 + x * 0.06 + Math.sin(x * 0.11) * 3 + (x > 170 ? (x - 170) * 1.4 : 0));
      for (let i = 0; i < 26; i++) { const x = r() * 180; pine(g, x, 80 + x * 0.06, 10 + r() * 12, FO); }
      // the far bank on the right: forest, a creek and the covered bridge
      for (let x = 430; x < LW; x++) { const top = 88 + Math.sin(x * 0.09) * 3 + ((x * 7) % 5); box(g, FO[2], x, top, 1, 124 - top); }
      for (let i = 0; i < 40; i++) { const x = 430 + r() * 250; pine(g, x, 112 + r() * 8, 14 + r() * 14, FO); }
      cliff(430, LW, x => 112 + Math.sin(x * 0.13) * 2);
      box(g, '#4a7898', 428, 112, 66, 12); box(g, '#9ac0d8', 428, 113, 66, 1);
      for (const x of [420, 488]) { box(g, '#4a4a52', x, 110, 14, 14); box(g, '#8a8a90', x, 110, 14, 2); for (let y = 113; y < 124; y += 3) box(g, '#5e5e66', x + ((y >> 1) & 4), y, 6, 1); }
      const BX = 418, BW = 82, BY = 110, RD = ['#d4503e', '#aa3a32', '#7c2a2a', '#3e1a1e'];
      for (let x = 0; x < BW; x++) box(g, x % 4 === 0 ? RD[2] : x < 12 ? RD[0] : RD[1], BX + x, BY - 14, 1, 14);
      box(g, RD[3], BX, BY - 1, BW, 2); box(g, '#2a1a1a', BX + 14, BY - 10, BW - 18, 2);
      for (let i = 0; i < 6; i++) { box(g, '#3e3e48', BX - 3 + i * 0.3, BY - 15 - i, BW + 6 - i * 0.6, 1); box(g, '#7a7a86', BX - 3 + i * 0.3, BY - 15 - i, BW + 6 - i * 0.6, i ? 0 : 1); }
      box(g, '#6a6a76', BX - 3, BY - 21, BW + 4, 1);
      for (let i = 0; i < 9; i++) box(g, RD[i ? 0 : 3], BX - i * 0.9, BY - 14 - i, 2 + i * 1.8, 1);      // the gable over the portal
      box(g, '#1a1012', BX + 2, BY - 12, 10, 12); box(g, RD[3], BX + 1, BY - 13, 12, 1);
      // the flowerpot rocks, narrow at the foot where the tide has worn them, with fir trees on top
      for (const [cx, top, wT, wB] of [[200, 86, 20, 8], [246, 62, 34, 14], [310, 50, 42, 16], [368, 72, 28, 11]]) {
        const h = 124 - top;
        for (let i = 0; i < h; i++) {
          const t = i / h, w = wB + (wT - wB) * (1 - Math.pow(t, 2.4)), x = cx - w / 2, y = top + i;
          box(g, RK[3], x - 1, y, w + 2, 1);
          if (t > 0.74) { box(g, ALG[1], x, y, w, 1); box(g, ALG[0], x, y, w * 0.3, 1); box(g, ALG[2], x + w * 0.7, y, w * 0.3, 1); }
          else { const band = (y + Math.round(Math.sin(cx) * 3)) % 7 === 0; box(g, band ? RK[2] : RK[1], x, y, w, 1); box(g, band ? RK[1] : RK[0], x, y, w * 0.32, 1); box(g, RK[2], x + w * 0.7, y, w * 0.3, 1); if ((y * 5 + cx) % 11 === 0) box(g, RK[3], x + w * 0.4, y, 2, 1); }
        }
        for (let i = 0; i < 8; i++) box(g, i & 1 ? '#5a3a32' : '#6e4a3c', cx - wB / 2 - i, 124 + i, wB + i * 2, 1);      // its shadow in the mud
        for (let k = 0; k < wT / 6; k++) pine(g, cx - wT / 2 + 4 + k * 6 + r() * 2, top + 1, 5 + r() * 7, FO);
        for (let i = 0; i < wT; i += 2) box(g, i % 4 ? '#5e8a44' : '#3a6232', cx - wT / 2 + i, top - 1, 2, 3);
      }
    });
    const P = { brick: 1, wall: ['#b8543e', '#984234', '#74322c', '#46201e'], mortar: '#d6bea6', trim: ['#f6efe0', '#d2c6ae', '#8e826c'], roof: ['#7a8a98', '#5a6a7a', '#3e4c5c', '#262e3a'], glass: ['#2a4a6a', '#4a78a0', '#e0f0fa'], lit: 0, tree: 'leaf', leaf: ['#88c05a', '#5a9a44', '#3a7238', '#22482a'], seed: 31,
      banner: (u, v) => v < 9 ? (v > 2 && v < 7 && u > 1 && u < 8 && (u + v) % 3 ? GOLD : RED) : v > 14 && (v + (u >> 1)) % 3 === 0 ? BLUE : v > 10 && v < 14 && u > 1 && u < 8 ? '#3a2418' : GOLD };
    const main = campus(P), floor = tiles(['#a8604c', '#9c5644', '#b46a54', '#90503e'], '#d08a70', '#5a2e26', ['#843e30', '#c47a62'], '#d0a088');
    const glints = specks(40, 2), clouds = [cloud(70, 16, CL, 7), cloud(50, 12, CL, 8)];
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      clouds.forEach((c, k) => ctx.drawImage(c, Math.round(wrap(k * 260 + frame * 0.05, VW + 120) - 90), 46 + k * 30));
      slide(ctx, far, cam, 0.12);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -12); ctx.drawImage(land, lo, 0);
      shimmer(ctx, glints, lo, 120, 166, '#e4f0f8', frame, VW); ctx.restore();
      gulls(ctx, 4, lo, frame, VW, 2);
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'N.B. U.');

  // ------------------------------------------------------------------ Nova Scotia: a lighthouse on granite rocks, a schooner under sail, waves, dusk
  add('ns', 'NOVA SCOTIA UNIVERSITY', () => {
    const s = sky(['#18224a', '#283866', '#425488', '#6a82a8', '#a2aec0', '#dcc4a4', '#f0b88a'], 1.2, g => { const r = rng(2); for (let i = 0; i < 30; i++) box(g, '#c8d0f0', r() * 480, r() * 40, 1, 1); for (let i = 0; i < 8; i++) { const x = r() * 480, y = 70 + r() * 60, l = 40 + r() * 80; box(g, '#8a7a90', x, y, l, 2); box(g, '#f4c49a', x + 5, y + 2, l * 0.6, 1); } });
    const GR = ['#dcd8d0', '#aeaaa4', '#7e7c82', '#4a4856'], LX = 340, LY = 104;
    const sea = layer(LW, H, g => {
      const r = rng(4);
      for (let x = 540; x < LW; x++) { const t = 104 + (LW - x) * 0.04 + ((x * 7) % 3); box(g, '#2a3048', x, t, 1, 112 - t); }
      g.drawImage(water(LW, 60, ['#5a78a0', '#3e5c86', '#2c4670', '#1c3054'], 9, '#8aa4c8', '#162644'), 0, 110);
      for (let i = 0; i < 200; i++) { const y = 112 + Math.pow(r(), 0.7) * 54, l = 2 + (y - 110) * 0.3 * r(); box(g, '#dce8f4', r() * LW, y, l, 1); }
    });
    const rocks = layer(LW, H, g => {
      const r = rng(11), heap = [];
      for (let i = 0; i < 26; i++) { const cx = 262 + r() * 156, d = Math.min(1, Math.abs(cx - LX) / 80), R = 6 + (1 - d) * 11 + r() * 5; heap.push([cx, 138 - R * 0.5 - (1 - d) * 22 - r() * 5, R]); }
      heap.sort((a, b) => a[1] - b[1]);
      for (const [cx, cy, R] of heap) { ell(g, cx, cy, R * 1.4, R * 0.8, GR); if (R > 12) line(g, cx - R * 0.3, cy - R * 0.5, cx, cy + R * 0.2, GR[3]); }
      ell(g, LX, LY + 7, 22, 9, GR);
      trap(g, LX, 52, LY - 52 + 2, 11, 18, ['#ffffff', '#eceae4', '#b8b6be', '#4a4a58']);
      box(g, '#2a2a34', LX - 3, LY - 10, 6, 10); box(g, RED, LX - 4, LY - 11, 8, 1); box(g, '#2a2a34', LX - 1, 66, 3, 4); box(g, '#2a2a34', LX - 1, 82, 3, 4);
      box(g, '#24242e', LX - 10, 46, 20, 3); box(g, '#5a5a66', LX - 10, 46, 20, 1); for (let x = LX - 9; x < LX + 10; x += 3) box(g, '#24242e', x, 42, 1, 4); box(g, '#24242e', LX - 10, 42, 20, 1);
      box(g, '#24242e', LX - 6, 32, 12, 14); box(g, '#fff0b0', LX - 5, 34, 10, 10); box(g, '#ffd060', LX - 1, 36, 3, 6); for (const x of [LX - 2, LX + 2]) box(g, '#24242e', x, 34, 1, 10);
      for (let i = 0; i < 6; i++) { const q = 8 - i * 1.2; box(g, '#4a1418', LX - q - 1, 31 - i, q * 2 + 2, 1); box(g, i < 2 ? '#e04a3a' : '#c43430', LX - q, 31 - i, q * 2, 1); box(g, '#f4806a', LX - q, 31 - i, q * 0.5, 1); }
      ball(g, LX, 24, 2, '#e04a3a', '#c43430', '#7a2028'); box(g, '#24242e', LX, 17, 1, 6);
    });
    const ship = layer(64, 48, g => {
      const S = ['#f6eedc', '#e0d2b8', '#b8a88c'];
      for (let i = 0; i < 7; i++) { const k = i * 0.8; box(g, '#1a1a22', 6 + k + (i > 4 ? 2 : 0), 40 + i, 52 - k * 2 - (i > 4 ? 4 : 0), 1); } box(g, '#c43430', 9, 45, 46, 1); box(g, '#8a7a60', 6, 39, 52, 1);
      box(g, '#5a3a26', 22, 4, 1, 36); box(g, '#5a3a26', 40, 8, 1, 32); line(g, 41, 8, 62, 38, '#5a3a26');
      for (let y = 0; y < 32; y++) { const w = 4 + y * 0.45; box(g, y % 8 === 7 ? S[2] : S[0], 23, 6 + y, w, 1); box(g, S[1], 23 + w * 0.7, 6 + y, w * 0.3, 1); }
      for (let y = 0; y < 28; y++) { const w = 3 + y * 0.5; box(g, y % 8 === 7 ? S[2] : S[0], 41, 10 + y, w, 1); box(g, S[1], 41 + w * 0.7, 10 + y, w * 0.3, 1); }
      for (let y = 0; y < 26; y++) { const w = y * 0.6; box(g, S[0], 56 - w * 0.2 - 4, 12 + y, w * 0.5, 1); }
      box(g, '#f4f4f0', 22, 1, 4, 3); box(g, '#1a46a8', 22, 2, 4, 1);
    });
    const P = { wall: ['#9a8a7c', '#7a6a60', '#5a4e4a', '#382e32'], trim: ['#e4dccc', '#b8ac98', '#7a6e60'], roof: ['#6a7088', '#4c5268', '#363a4e', '#22242e'], glass: ['#2a2a50', '#4a4a78', '#e0b8a0'], lit: 0.35, night: true, tree: 'leaf', leaf: ['#6e9a5a', '#4a7a46', '#305a38', '#1a3628'], seed: 37, flip: 1,
      banner: (u, v) => v < 21 && (Math.abs(u * 2.1 - v) < 2.4 || Math.abs((9 - u) * 2.1 - v) < 2.4) ? '#1a46a8' : (Math.abs(u - 4.5) < 2 && Math.abs(v - 10) < 2) ? GOLD : WHITE };
    const main = campus(P), floor = tiles(['#7a7880', '#706e78', '#84828a', '#68666e'], '#aeaab4', '#3e3c48', ['#5e5c66', '#9a98a2'], '#2c4670');
    const caps = specks(50, 6), sprays = [[262, 132], [290, 138], [400, 136], [424, 130], [330, 140], [370, 140]];
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -12); ctx.drawImage(sea, lo, 0);
      for (const [a, b, c] of caps) { const y = Math.round(112 + b * 52), x = Math.round(lo + wrap(a * LW - frame * (0.15 + b * 0.3), LW)), t = (frame * 0.02 + c * 5) % 1; if (t > 0.6 || x < -10 || x > VW) continue; ctx.fillStyle = '#eef4fa'; ctx.fillRect(x, y, Math.round(2 + b * 6 * (1 - t)), 1); }
      ctx.drawImage(ship, Math.round(lo + wrap(150 + frame * 0.2, LW + 70) - 64), 68 + (((frame >> 5) & 1)));
      ctx.drawImage(rocks, lo, 0);
      ctx.fillStyle = '#f4f8fc';
      sprays.forEach(([x0, y0], k) => { const t = (frame * 0.018 + k * 0.37) % 1; if (t > 0.35) return; const u = t / 0.35, hgt = Math.sin(u * Math.PI) * 14; for (let i = 0; i < 7; i++) ctx.fillRect(Math.round(lo + x0 + (i - 3) * (2 + u * 4)), Math.round(y0 - hgt * (1 - Math.abs(i - 3) / 4)), 2, 2); });
      const a = frame * 0.025, d = Math.cos(a), x = lo + LX;      // the beam sweeps round; it flashes when it points at us
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff0b0';
      if (Math.abs(d) > 0.08) { ctx.globalAlpha = 0.16; const n = Math.round(Math.abs(d) * 260), s2 = d > 0 ? 1 : -1; for (let i = 6; i < n; i += 2) { const hh = Math.round(2 + i * 0.05); ctx.fillRect(x + s2 * i, 39 - hh, 2, hh * 2); } }
      if (Math.sin(a) > 0.85) glow(ctx, x, 39, 18, '#fff0c0', (Math.sin(a) - 0.85) * 5);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.restore();
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'N.S. U.');

  // ------------------------------------------------------------------ Prince Edward Island: red sandstone cliffs, a green-gabled farmhouse, a long bridge to the horizon
  add('pe', 'PRINCE EDWARD ISLAND UNIVERSITY', () => {
    const CL = ['#ffffff', '#f0f4f6', '#c8d6e2', '#9ab0c8'];
    const s = sky(['#3c88d2', '#56a0dc', '#7ebae6', '#aad2ee', '#d8eaf2'], 0.9, g => { for (const [x, y, w, h, k] of [[20, 24, 90, 22, 1], [330, 40, 110, 24, 2], [200, 84, 60, 12, 3]]) g.drawImage(cloud(w, h, CL, k), x, y); });
    const RS = ['#e8805a', '#c8603e', '#9a4430', '#622a28'], GS = ['#90cc5c', '#62a644', '#3e7e36', '#24502a'], path = [];
    const bx = t => 610 - t * 262 - Math.sin(t * Math.PI) * 24, wl = t => 134 - t * 22, dk = t => wl(t) - (20 * Math.pow(1 - t, 1.3) + 2 + 7 * Math.exp(-Math.pow((t - 0.22) / 0.07, 2)));
    const land = layer(LW, H, g => {
      const r = rng(17);
      g.drawImage(water(LW, 60, ['#86d0e0', '#52aed0', '#3088b4', '#1e628c'], 5, '#d4f4fa', '#1e5e86'), 0, 112);
      for (let k = 60; k >= 0; k--) { const t = 1 - Math.pow(0.93, k), th = Math.max(1, Math.round(4 * (1 - t) + 1)), pw = Math.max(1, Math.round(4 * (1 - t))); box(g, '#5a5a66', bx(t) - 1, dk(t) + th, pw + 1, wl(t) - dk(t) - th); box(g, '#c8c8c4', bx(t), dk(t) + th, Math.max(1, pw - 1), wl(t) - dk(t) - th); }
      for (let t = 0; t < 1; t += 0.0008) { const th = Math.max(1, Math.round(4 * (1 - t) + 1)), X = bx(t), Y = dk(t); box(g, '#5a5a66', X, Y, 1, th + 1); box(g, '#eeeee8', X, Y, 1, 1); if (Math.round(t * 1250) % 25 === 0) path.push([Math.round(X), Math.round(Y) - 1]); }
      const top = x => 92 + Math.sin(x * 0.04) * 3 + Math.sin(x * 0.13) * 1.5 + (x < 80 ? (80 - x) * 0.5 : 0) + (x > 320 ? Math.pow(x - 320, 1.4) * 0.9 : 0);
      for (let x = 30; x < 380; x++) {
        const t0 = Math.round(top(x)); if (t0 > 128) continue;
        for (let y = t0; y < 130; y++) { const k = y - t0; box(g, k < 3 ? GS[k < 1 ? 0 : 1] : k < 5 ? GS[3] : (y + Math.round(Math.sin(x * 0.05) * 2)) % 6 === 0 ? RS[2] : (x * 13 + y * 7) % 29 === 0 ? RS[3] : ((x + (y >> 3) * 5) % 31) > 28 ? RS[2] : RS[((y + Math.round(Math.sin(x * 0.1) * 1.5)) >> 2) % 3 === 0 ? 0 : 1], x, y, 1, 1); }
        if (r() > 0.7) box(g, GS[2], x, t0 + 5, 1, 1 + r() * 3);
      }
      for (let x = 10; x < 410; x++) { box(g, '#e09a74', x, 129, 1, 6); box(g, '#c47a5a', x, 133, 1, 2); }
      // the farmhouse: white clapboard, green gables, a red chimney; a red barn and some trees
      const WH = ['#fbf8ee', '#e4dfd0', '#b0aa9c'], GG = ['#5aae5e', '#3a8a44', '#246a32', '#163a22'], HX = 244, HY = 93;
      ell(g, 222, 78, 12, 12, GS); ell(g, 306, 82, 9, 10, GS); ell(g, 210, 86, 8, 7, GS);
      box(g, '#a83a2a', 178, 78, 26, 16); box(g, '#c84e3a', 178, 78, 6, 16); box(g, '#f4f0e0', 186, 84, 10, 10); line(g, 186, 84, 195, 93, '#a83a2a'); line(g, 195, 84, 186, 93, '#a83a2a');
      for (let i = 0; i < 8; i++) box(g, i ? '#6a6a74' : '#3a3a44', 176 + i, 77 - i, 30 - i * 2, 1);
      for (let i = 0; i < 12; i++) box(g, GG[i ? (i < 4 ? 0 : 1) : 3], HX - 2 + i * 0.4, HY - 21 - i, 46 - i * 0.8, 1);
      box(g, '#b8402e', HX + 34, HY - 40, 4, 10); box(g, '#7a2a22', HX + 33, HY - 41, 6, 2);
      for (let y = HY - 21; y < HY; y++) box(g, (y & 1) ? WH[0] : WH[1], HX, y, 40, 1); box(g, WH[2], HX + 36, HY - 21, 4, 21);
      for (const gx of [HX + 9, HX + 29]) { for (let i = 0; i < 11; i++) { const q = 10 - i; box(g, GG[3], gx - q - 1, HY - 21 - i, q * 2 + 2, 1); if (q > 1) box(g, (i & 1) ? WH[0] : WH[1], gx - q + 1, HY - 21 - i, q * 2 - 2, 1); } box(g, GG[1], gx - 2, HY - 27, 4, 4); box(g, '#2a3a4a', gx - 1, HY - 26, 2, 3); }
      for (const [wx, wy] of [[HX + 5, HY - 17], [HX + 25, HY - 17], [HX + 5, HY - 9], [HX + 31, HY - 9]]) { box(g, GG[1], wx - 2, wy, 2, 6); box(g, GG[1], wx + 4, wy, 2, 6); box(g, '#2a3a4a', wx, wy, 4, 6); box(g, WH[0], wx + 2, wy, 1, 6); }
      box(g, GG[2], HX + 17, HY - 10, 6, 10); box(g, WH[2], HX - 1, HY - 1, 42, 1);
      box(g, WH[1], HX + 40, HY - 12, 14, 12); for (let i = 0; i < 6; i++) box(g, GG[i ? 1 : 3], HX + 39 + i * 0.5, HY - 12 - i, 16 - i, 1); box(g, '#2a3a4a', HX + 45, HY - 9, 4, 5);
      for (let x = 60; x < 170; x += 7) { box(g, '#8a6a4a', x, top(x) - 4, 1, 4); } line(g, 60, top(60) - 3, 170, top(170) - 3, '#a88a6a');
    });
    const P = { wall: ['#d07a5e', '#b05e48', '#88443a', '#52282a'], trim: ['#f6eee0', '#d6c8b0', '#94846e'], roof: ['#6ab06a', '#468a4e', '#2e663a', '#1a3e26'], glass: ['#2a4a7a', '#4a7aaa', '#e0f2fc'], lit: 0, tree: 'leaf', leaf: ['#9ad464', '#68ac48', '#408438', '#265a2a'], seed: 41,
      banner: (u, v) => v > 18 ? ((u + v) & 1 ? RED : WHITE) : v < 7 ? (v > 1 && v < 5 && u > 2 && u < 7 ? GOLD : RED) : Math.hypot(u - 4.5, v - 10) < 3 ? GREEN : (u === 4 || u === 5) && v > 11 && v < 17 ? '#6a4a2a' : WHITE };
    const main = campus(P), floor = tiles(['#c47458', '#b86a50', '#d07e60', '#ac6048'], '#eca486', '#74402e', ['#a85a42', '#dc9072'], '#e8a080');
    const clouds = [cloud(80, 18, CL, 9), cloud(56, 14, CL, 10)];
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW);
      clouds.forEach((c, k) => ctx.drawImage(c, Math.round(wrap(k * 250 + 60 + frame * 0.05, VW + 130) - 100), 54 + k * 26));
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -14); ctx.drawImage(land, lo, 0);
      for (let k = 0; k < 6; k++) { const i = Math.floor(wrap(k * 9 + frame * 0.04 * (k & 1 ? 1 : -1), path.length)), [x, y] = path[i]; ctx.fillStyle = k & 1 ? '#ff5a4a' : '#ffffff'; ctx.fillRect(lo + x, y, 1, 1); }
      ctx.fillStyle = '#f8f8f0';
      for (let x = 10; x < 410; x += 3) { const X = lo + x; if (X < -4 || X > VW) continue; const y = 134 + Math.round(Math.sin(x * 0.07 + frame * 0.04) * 1.2 + Math.sin(frame * 0.02) * 0.8); ctx.fillRect(X, y, 3, 1); }
      ctx.restore(); gulls(ctx, 3, lo, frame, VW, 5);
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'P.E.I. U.');

  // ------------------------------------------------------------------ Newfoundland: jellybean row houses, the stone signal tower on its hill, icebergs in the harbour
  add('nl', 'NEWFOUNDLAND UNIVERSITY', () => {
    const s = sky(['#4a7cbc', '#6494c8', '#88aed6', '#b0c8de', '#d4e0e6', '#eaeeee'], 0.9);
    const far = ridge(14, 600, 120, 18, '#5a6e86', '#6e8298', null, 50);
    const HL = ['#8a9a5a', '#6a7a46', '#4a5a36', '#2e3a26'], ST = ['#d0c4aa', '#aa9e86', '#7a7062', '#4a4440'], TX = 486;
    const hill = x => x < 486 ? 126 - 60 * Math.pow(Math.max(0, x - 376) / 110, 0.6) : 66 + (x - 486) * 0.14;
    const slope = x => 76 + (x - 30) / 300 * 48;
    const land = layer(LW, H, g => {
      const r = rng(19);
      g.drawImage(water(LW, 52, ['#3e70a0', '#2c5886', '#20426c', '#142e50'], 8, '#88b4d8', '#10244a'), 0, 120);
      for (let x = 376; x < LW; x++) { const t = Math.round(hill(x) + Math.sin(x * 0.3) * 1.2); for (let y = t; y < 126; y++) { const k = y - t, steep = x < 450 && ((x * 7 + y * 3) % 9 < 4); box(g, k < 2 ? HL[0] : steep ? ['#9a9a96', '#6e6e72', '#4e4e56'][(x + y) % 3] : (x * 5 + y) % 13 === 0 ? HL[3] : HL[(y >> 3) % 2 ? 1 : 2], x, y, 1, 1); } }
      for (let i = 0; i < 6; i++) line(g, 420 + i * 10, hill(420 + i * 10) + 2, 430 + i * 10, hill(430 + i * 10) + 2, '#c8b88a');
      for (let x = 0; x < 376; x++) { const t = x < 330 ? Math.round(slope(Math.max(30, x))) : 124; box(g, HL[2], x, t, 1, 126 - t); box(g, HL[1], x, t, 1, 1); }
      // the signal tower: crenellated, with a taller corner turret
      const tw = (x, y, w, h) => { for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const row = yy >> 2, joint = yy % 4 === 3 || (xx + (row & 1) * 3) % 6 === 0; box(g, xx === 0 || xx === w - 1 ? ST[3] : joint ? ST[2] : xx < w * 0.3 ? ST[0] : ST[1], x + xx, y + yy, 1, 1); } for (let xx = 0; xx < w; xx += 4) { box(g, ST[3], x + xx - 1, y - 4, 4, 4); box(g, ST[0], x + xx, y - 4, 2, 3); } };
      tw(TX - 13, 42, 24, 26); tw(TX + 9, 32, 8, 36);
      for (const [x, y] of [[TX - 7, 48], [TX + 1, 48], [TX - 7, 58], [TX + 1, 58]]) { box(g, '#2a2630', x, y, 3, 6); box(g, '#2a2630', x + 1, y - 1, 1, 1); }
      box(g, '#2a2630', TX - 3, 62, 5, 6);
      box(g, '#4a4440', TX - 1, 18, 1, 20);
      // jellybean row houses climbing the hill
      const HC = ['#e04a4a', '#f4c43a', '#3a8ad0', '#4ab86a', '#9a5ac8', '#f08a3a', '#3ac0c0', '#f06aa0', '#e8e0d0'];
      for (let tier = 2; tier >= 0; tier--) for (let x = 36 + tier * 5; x < 326; x += 13) {
        const bottom = Math.round(slope(x)) + 2 - tier * 15; if (bottom < 56) continue;
        const c = HC[Math.floor(r() * HC.length)], d = rgb(c).map(v => Math.round(v * 0.72).toString(16).padStart(2, '0')).join(''), h = 14;
        box(g, '#1e1e28', x - 1, bottom - h - 2, 14, h + 2); box(g, c, x, bottom - h, 12, h); box(g, '#' + d, x + 10, bottom - h, 2, h); box(g, '#2a2a34', x - 1, bottom - h - 2, 14, 2); box(g, '#f4f4f0', x, bottom - h, 12, 1);
        for (const wx of [x + 2, x + 7]) { box(g, '#f4f4f0', wx - 1, bottom - h + 3, 4, 5); box(g, r() > 0.85 ? '#ffe29a' : '#2a3a52', wx, bottom - h + 4, 2, 3); }
        if (tier === 0 || r() > 0.5) { box(g, '#f4f4f0', x + 4, bottom - 5, 4, 5); box(g, '#' + d, x + 5, bottom - 4, 2, 4); }
      }
      box(g, '#3a3a44', 300, 122, 90, 3); for (let x = 304; x < 390; x += 8) box(g, '#5a4a3a', x, 125, 2, 4);      // the wharf
    });
    const berg = (w, h, seed) => layer(w, h + 6, g => {
      const r = rng(seed), I = ['#ffffff', '#e2f4fa', '#a8d8ea', '#5ab0d0'], pk = [];
      for (let x = 0; x < w; x++) { const t = x / w, p = Math.sin(t * Math.PI), y = h - p * h * (0.55 + 0.45 * Math.abs(Math.sin(t * 5 + seed))) - (r() > 0.8 ? 1 : 0); pk.push(y); }
      for (let x = 0; x < w; x++) { const y0 = Math.round(pk[x]), lit = x > 0 && pk[x] <= pk[x - 1]; for (let y = y0; y < h; y++) box(g, y - y0 < 1 ? I[0] : (x * 7 + y * 3) % 23 === 0 ? I[3] : lit ? (y - y0 < 6 ? I[0] : I[1]) : I[2], x, y, 1, 1); }
      for (let y = h; y < h + 6; y++) for (let x = 3; x < w - 3; x++) if (((x + y) & 1) && y - h < 5 - Math.abs(x - w / 2) / w * 6) box(g, '#5aa0c8', x, y, 1, 1);
    });
    const bergs = [[316, 130, berg(64, 30, 3)], [392, 127, berg(28, 13, 7)], [250, 125, berg(20, 8, 11)]];
    const P = { wall: ['#a8a69e', '#86847e', '#64626a', '#3e3e48'], trim: ['#e6e2d6', '#b8b4a8', '#7a766c'], roof: ['#d8604e', '#ae4238', '#7c2c2c', '#481c20'], glass: ['#2a3e5e', '#4a6e96', '#dcecf6'], lit: 0.05, tree: 'pine', leaf: ['#5a8a62', '#36624a', '#1e3e34', '#3a2a24'], seed: 43,
      banner: (u, v) => u === 5 && v > 5 && v < 19 ? GOLD : u > 5 && Math.abs(v - 12) < (9 - u) * 1.6 + 1 ? RED : u < 5 && (v % 10) > u * 2 + 1 && v < 20 ? '#1a46a8' : WHITE };
    const main = campus(P), floor = tiles(['#8e8c88', '#84827e', '#989692', '#7a7874'], '#bebcb6', '#4a4846', ['#6e6c68', '#aaa8a2'], '#c8d4dc');
    const glints = specks(46, 7), fog = specks(6, 3);
    return (ctx, cam, VW, frame) => {
      back(ctx, s, VW); slide(ctx, far, cam, 0.12);
      const lo = off(cam, VW, 0.4); ctx.save(); ctx.translate(0, -12); ctx.drawImage(land, lo, 0);
      shimmer(ctx, glints, lo, 122, 166, '#b4d8f4', frame, VW);
      bergs.forEach(([x, y, c], k) => ctx.drawImage(c, Math.round(lo + x - c.width / 2), y - c.height + 6 + Math.round(Math.sin(frame * 0.02 + k * 2))));
      const fx = lo + TX + 1; ctx.fillStyle = RED; for (let i = 0; i < 9; i++) ctx.fillRect(fx + i, 18 + Math.round(Math.sin(frame * 0.12 - i * 0.6) * (i / 8) * 1.5), 1, 5); ctx.fillStyle = WHITE; ctx.fillRect(fx, 19, 3, 2); ctx.restore();
      ctx.globalAlpha = 0.12; ctx.fillStyle = '#ffffff';
      for (const [a, b, c] of fog) { const w = Math.round(120 + c * 140), x = Math.round(wrap(a * (VW + 300) + frame * (0.08 + c * 0.1) - cam * 0.3, VW + 300) - 260), y = Math.round(60 + b * 60); ctx.fillRect(x, y, w, 6); ctx.fillRect(x + 20, y - 3, w - 40, 12); }
      ctx.globalAlpha = 1;
      gulls(ctx, 4, lo, frame, VW, 9);
      ctx.drawImage(main, Math.round(-cam), 0); ground(ctx, floor, cam); campusFX(ctx, main, cam, VW, frame);
    };
  }, 'NFLD. U.');
})();
