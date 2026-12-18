// Game controllers (Xbox, PlayStation, Switch Pro and most USB pads in the browser's "standard" layout).
// Pad.bits(n) gives player n's buttons in the fight's bit format; Pad.keys() gives menu presses as key names.
(function () {
  'use strict';
  const I = Sim.I;
  // A light, B heavy, X skill 1, Y skill 2, RB skill 3, RT ultimate, LB or LT block
  const MAP = [[0, I.LIGHT], [1, I.HEAVY], [2, I.S1], [3, I.S2], [5, I.S3], [7, I.ULT], [4, I.BLOCK], [6, I.BLOCK], [12, I.U], [13, I.D], [14, I.L], [15, I.R]];
  const pads = () => { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(p => p && p.connected); } catch (e) { return []; } };
  const down = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
  function bits(n) {
    const p = pads()[n]; if (!p) return 0;
    let m = 0;
    for (const [i, bit] of MAP) if (down(p, i)) m |= bit;
    const x = p.axes[0] || 0, y = p.axes[1] || 0;
    if (x < -0.45) m |= I.L; if (x > 0.45) m |= I.R; if (y < -0.55) m |= I.U; if (y > 0.55) m |= I.D;
    return m;
  }
  // Menu use: each new press becomes the key a keyboard player would have pressed (pad 1 like WASD side, pad 2 like the arrows side).
  const was = [0, 0], held = [0, 0];
  const MENU = [[I.L, 'KeyA', 'ArrowLeft'], [I.R, 'KeyD', 'ArrowRight'], [I.U, 'KeyW', 'ArrowUp'], [I.D, 'KeyS', 'ArrowDown']];
  function keys() {
    const out = [], list = pads();
    for (let n = 0; n < 2; n++) {
      const p = list[n]; if (!p) { was[n] = 0; continue; }
      const now = bits(n) | (down(p, 9) ? 1 << 20 : 0) | (down(p, 8) ? 1 << 21 : 0), fresh = now & ~was[n]; was[n] = now;
      // holding a direction repeats it slowly, so a long list can be scrolled
      held[n] = now & 15 ? held[n] + 1 : 0; const rep = held[n] > 24 && held[n] % 8 === 0 ? now & 15 : 0;
      for (const [bit, a, b] of MENU) if ((fresh | rep) & bit) out.push(n ? b : a);
      if (fresh & I.LIGHT) out.push('Enter');
      if (fresh & 1 << 20) out.push('Start');
      if (fresh & (I.HEAVY | 1 << 21)) out.push('Escape');
    }
    return out;
  }
  window.Pad = { bits, keys, get count() { return pads().length; } };
})();
