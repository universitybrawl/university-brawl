// node balance.js [level] -> round-robin win rates between computer players, used to tune the classes.
const S = require('./sim.js'), ids = S.CLASS_IDS, lv = process.argv[2] || 'brutal', N = +process.argv[3] || 60;
const win = {}; ids.forEach(a => { win[a] = {}; });
for (const a of ids) for (const b of ids) {
  if (a >= b) continue; let w = 0;
  for (let k = 1; k <= N; k++) {
    const flip = k & 1, s = S.create(flip ? a : b, flip ? b : a), x = S.brain(k * 7 + 3, lv), y = S.brain(k * 13 + 5, lv);
    let n = 0; while (s.phase !== 'over' && n++ < 40000) S.step(s, S.think(s, 0, x), S.think(s, 1, y));
    if (s.f[s.wins[0] > s.wins[1] ? 0 : 1].cls === a) w++;
  }
  win[a][b] = Math.round(w / N * 100); win[b][a] = 100 - win[a][b];
}
console.log(' '.repeat(13) + ids.map(i => i.slice(0, 5).padStart(6)).join('') + '   avg');
for (const a of ids) console.log(a.padEnd(13) + ids.map(b => String(win[a][b] ?? '-').padStart(6)).join('') + String(Math.round(ids.reduce((t, b) => t + (win[a][b] || 0), 0) / (ids.length - 1))).padStart(6));
