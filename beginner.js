// node beginner.js [matches] -> how a person new to the game does against each computer level.
// The pretend beginner sees the fight a third of a second late, presses things at human speed, rarely blocks and never plans a combo.
'use strict';
const S = require('./sim.js'), I = S.I, P = S.P, N = +process.argv[2] || 10;
const rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const KINDS = {
  newcomer: { late: 20, gap: 26, block: 0.12, wild: 0.35 },      // first evening with the game
  casual: { late: 16, gap: 16, block: 0.3, wild: 0.18 }          // knows the buttons
};
function person(seed, K) {
  const r = rng(seed * 2654435761 >>> 0), past = []; let hold = 0, left = 0;
  return s => {
    const now = s.f.map(f => ({ x: f.x, st: f.st })); past.push(now); const [me, it] = past.length > K.late ? past.shift() : past[0];
    if (s.phase !== 'fight') return 0;
    if (left-- > 0) return left > (hold & 0x7f0 & ~I.BLOCK ? 4 : 0) ? hold : 0;
    const d = Math.abs(it.x - me.x) / P, to = it.x > me.x ? I.R : I.L, away = to ^ 3;
    left = Math.round(K.gap * (0.5 + r()));
    if (it.st === 'attack' && d < 110 && r() < K.block) { hold = I.BLOCK; left = 26; return hold; }
    const any = [I.LIGHT, I.LIGHT, I.HEAVY, I.HEAVY, I.S1, I.S2, I.S3, I.ULT][r() * 8 | 0];
    if (r() < K.wild) hold = [any, any, to, away, I.U | to][r() * 5 | 0]; else if (d > 62) { hold = r() < 0.25 ? any : to; left += 8; } else hold = any;
    return hold;
  };
}
if (require.main === module) for (const kind in KINDS) for (const lv of Object.keys(S.LEVELS)) {
  let won = 0, n = 0, rounds = 0, dealt = 0, took = 0, secs = 0; const per = {};
  for (const a of S.CLASS_IDS) for (const b of S.CLASS_IDS) for (let k = 1; k <= N; k++) {
    const s = S.create(a, b), me = person(k * 97 + n, KINDS[kind]), br = S.brain(k * 31 + n, lv); if (S.LEVELS[lv].power) s.f[1].power = S.LEVELS[lv].power;
    let g = 0; while (s.phase !== 'over' && g++ < 40000) { S.step(s, me(s), S.think(s, 1, br)); for (const e of s.events) if (e.type === 'ko' || e.type === 'finish' || e.type === 'time') { rounds++; dealt += 1 - s.f[1].hp / S.CLASSES[b].hp; took += 1 - s.f[0].hp / S.CLASSES[a].hp; secs += 60 - s.clock / 60; } }
    n++; if (s.wins[0] > s.wins[1]) { won++; per[a] = (per[a] || 0) + 1; }
  }
  console.log(kind.padEnd(9), lv.padEnd(7), `wins ${(won / n * 100).toFixed(0).padStart(3)}%`, `takes off ${(dealt / rounds * 100).toFixed(0)}% of the computer's health, loses ${(took / rounds * 100).toFixed(0)}%, round ${(secs / rounds).toFixed(0)}s `, S.CLASS_IDS.map(c => c.slice(0, 4) + ' ' + Math.round((per[c] || 0) / (n / S.CLASS_IDS.length) * 100)).join(' '));
}
module.exports = { person, KINDS };
