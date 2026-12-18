// Plays the borrowed pixelfx effects inside our arena. Purely for show: nothing here can change a fight.
(function () {
  'use strict';
  const { core, fx } = PixelFX, H = Stage.H, GROUND = Stage.GROUND, STEP = 1 / 60;
  // dark-to-bright ramps, so every class strikes in its own colours
  const PAL = {
    janitor: ['#14284a', '#1f3f73', '#2f63a8', '#4a8ad0', '#7ab8ec', '#b4e0ff', '#e4f6ff', '#ffffff'], science: ['#0c2410', '#16481c', '#1f7a2a', '#36a83a', '#62d84a', '#a4f06a', '#e0ffb0', '#ffffff'],
    grad: ['#14040a', '#3a0a14', '#6a101c', '#a01824', '#d42a30', '#ff5a50', '#ff9a8a', '#ffe6de'], dean: ['#3a2408', '#6a4410', '#b07a1a', '#e8b030', '#ffd75a', '#ffeaa0', '#fff8dc', '#ffffff'],
    arts: ['#2a0820', '#5a1040', '#9a1a62', '#d8307e', '#ff5aa0', '#ff9ac4', '#ffd8e8', '#ffffff'], librarian: ['#12081f', '#2a0f4d', '#481b8c', '#7330d0', '#a35cff', '#cf9bff', '#f1dcff', '#ffffff'],
    engineer: ['#2a1004', '#5a2208', '#a03c0c', '#e0601c', '#ff8a2a', '#ffb850', '#ffe8a0', '#ffffff'],
    paul: ['#1c2a0a', '#3a5210', '#5f8518', '#8fbe22', '#c6ee3c', '#e4ff8a', '#f6ffd0', '#ffffff'],
    // extra looks for single moves
    bunsen: ['#080c30', '#101a5a', '#1a2e9a', '#2a4ad0', '#3a7aff', '#7ab4ff', '#bfe8ff', '#ffffff'], laser: ['#200204', '#4a0408', '#8c0a14', '#c8141e', '#ff2a2a', '#ff6a5a', '#ffc0b0', '#ffffff']
  };
  const MOST = 14;
  let live = [], held = new Map(), frames = null, seed = 1;

  // o: x, up (height above the floor), face, pal (class), from (seconds to skip), life (ticks before it fades), id (replaces an older one), plus the effect's own options
  function play(name, o = {}) {
    const opt = Object.assign({ seed: seed = seed % 97 + 1 }, o, { x: o.x || 0, y: GROUND - (o.up || 0), flip: o.face < 0 });
    if (o.pal) { opt.palette = PAL[o.pal]; if (o.sparks) opt.sparks = [7, 6, 4, 3].map(i => PAL[o.pal][i]); else delete opt.sparks; }
    for (const k of ['up', 'face', 'pal', 'from', 'life', 'id']) delete opt[k];
    const e = { run: core.createFx(fx[name], opt), left: o.life || Infinity, id: o.id };
    if (o.id) live = live.filter(q => q.id !== o.id);
    for (let t = 0; t < (o.from || 0); t += STEP * 2) e.run.update(STEP * 2);
    if (live.length >= MOST) live.splice(live.findIndex(q => !q.held), 1);
    live.push(e); return e;
  }
  // A looping effect that stays as long as this is called every tick, and follows its owner.
  function hold(id, name, o) {
    let e = held.get(id);
    if (!e) { e = play(name, o); e.held = true; held.set(id, e); }
    e.fresh = true; e.run.options.x = o.x; e.run.options.y = GROUND - (o.up || 0); e.run.options.flip = o.face < 0;
  }
  function tick() {
    for (const [id, e] of held) { if (!e.fresh) { e.run.stop(); e.held = false; held.delete(id); } e.fresh = false; }
    for (const e of live) { e.run.update(STEP); if (--e.left <= 0) e.run.stop(); }
    live = live.filter(e => !e.run.done());
  }
  const freeze = () => { for (const e of held.values()) e.fresh = true; };      // the fight is paused on a hit: nothing lets go
  function clear() { live = []; held.clear(); }

  function screen(w) {
    const f = core.createFrame(w, H), c = document.createElement('canvas'); c.width = w; c.height = H;
    const img = k => new ImageData(new Uint8ClampedArray(f[k].buffer), w, H);
    return { w, f, c, g: c.getContext('2d'), color: img('color'), light: img('light') };
  }
  function draw(ctx, ox, w, layer) {
    if (!live.length) return;
    if (!frames || frames.w !== w) frames = screen(w);
    const s = frames; core.clearFrame(s.f); s.f.ox = ox;
    for (const e of live) e.run.draw(s.f, layer);
    s.g.putImageData(s.color, 0, 0); ctx.drawImage(s.c, 0, 0);
    s.g.putImageData(s.light, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(s.c, 0, 0); ctx.globalCompositeOperation = 'source-over';
  }
  window.VFX = { play, hold, freeze, tick, draw, clear, PAL, get count() { return live.length; } };
})();
