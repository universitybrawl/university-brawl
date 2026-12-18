// Two players, one fight. Each browser runs the whole fight itself and only button presses travel between them.
// A phone never waits for the other's latest press: it guesses "still holding the same buttons", and when a guess
// turns out wrong it rewinds a few frames and replays them with the right presses.
(function (root) {
  'use strict';
  const Sim = root.Sim || require('./sim.js');
  const VERSION = 5, DELAY = 2, AHEAD = 8, CHECK = 120;      // frames: own presses wait a moment, how far to guess, how often to compare notes
  const LATE = { ko: 1, finish: 1, finisher: 1, over: 1 };      // too important to show on a guess
  const hash = s => { const j = JSON.stringify(s); let h = 2166136261; for (let i = 0; i < j.length; i++) h = Math.imul(h ^ j.charCodeAt(i), 16777619); return h >>> 0; };
  const same = e => e.type + '|' + (e.who === undefined ? e.victim === undefined ? e.a : e.victim : e.who);

  // One fight. side: which fighter is ours; send(message) passes a small object to the other phone.
  function Session(side, classes, send) {
    const other = 1 - side, inputs = [[], []], used = [], snaps = new Map(), log = new Map(), shown = [], hashes = [new Map(), new Map()];
    for (let i = 0; i < DELAY; i++) inputs[0][i] = inputs[1][i] = 0;
    let state = Sim.create(classes[0], classes[1]), frame = 0, known = DELAY, mine = DELAY, acked = DELAY, wrong = Infinity, told = 0, checked = 0;
    let lead = 0, theirLead = 0, rest = 0, lastSent = -1, owed = false, fix = null, floor = 0;
    const stats = { waits: 0, rewinds: 0, deepest: 0, repairs: 0 };

    function run(f) {
      snaps.set(f, Sim.clone(state));
      const guess = f < known ? inputs[other][f] : inputs[other][known - 1]; used[f] = guess;
      Sim.step(state, side ? guess : inputs[side][f], side ? inputs[side][f] : guess); log.set(f, state.events);
    }
    const note = (f, e) => { shown.push([f, same(e)]); if (shown.length > 60) shown.shift(); };
    function rewind(out) {
      if (wrong >= frame) { wrong = Infinity; return; }
      const from = wrong; wrong = Infinity; stats.rewinds++; stats.deepest = Math.max(stats.deepest, frame - from);
      state = Sim.clone(snaps.get(from));
      for (let f = from; f < frame; f++) {
        run(f);
        for (const e of state.events) if (!LATE[e.type] && !shown.some(q => q[1] === same(e) && Math.abs(q[0] - f) <= 6)) { out.push(e); note(f, e); }
      }
    }
    function repair(out) {      // take over the host's fight, once we have reached that frame ourselves
      if (!fix || fix.f > frame) return;
      const { f, s } = fix; fix = null; stats.repairs++; hashes[0].clear(); hashes[1].clear(); floor = f;
      if (f === frame) state = Sim.clone(s); else { snaps.set(f, s); wrong = f; rewind(out); }
    }
    function settle(out) {      // everything before `sure` can no longer change; always called with no rewind pending
      const sure = Math.min(known, frame);
      if (owed) { owed = false; stats.repairs++; send({ t: 's', f: sure, s: sure === frame ? state : snaps.get(sure) }); }
      for (; told < sure; told++) { for (const e of log.get(told)) if (LATE[e.type]) out.push(e); log.delete(told); }
      for (; checked + CHECK < sure; ) { checked += CHECK; const h = hash(snaps.get(checked)); hashes[0].set(checked, h); send({ t: 'h', f: checked, h }); compare(checked); }
      for (const f of snaps.keys()) { if (f >= sure - 1) break; snaps.delete(f); }
    }
    function compare(f) {
      const a = hashes[0].get(f), b = hashes[1].get(f); if (a === undefined || b === undefined) return;
      hashes[0].delete(f); hashes[1].delete(f);
      if (a !== b && side === 0) owed = true;      // should never happen; the host's fight is the true one
    }
    function tell() { send({ t: 'i', f: acked, i: inputs[side].slice(acked, mine), a: known, n: frame, d: lead }); }

    // Once per frame with our buttons. Returns what happened for the eyes and ears, or null if it had to wait.
    function advance(bits) {
      const out = []; rewind(out); repair(out); settle(out);
      if (frame - known >= AHEAD) { stats.waits++; if (stats.waits % 6 === 0) tell(); return out.length ? { events: out, moved: false } : null; }
      if (rest > 0 && frame % 8 === 0) { rest = 0; frame % 8 === 0 && tell(); return { events: out, moved: false }; }      // we are running ahead: give the other phone a frame
      inputs[side][mine++] = bits;
      const changed = bits !== lastSent; lastSent = bits;
      run(frame); for (const e of state.events) if (!LATE[e.type]) { out.push(e); note(frame, e); }
      frame++; settle(out);
      if (changed || frame % 3 === 0) tell();
      return { events: out, moved: true };
    }
    function hear(m) {
      if (m.t === 'i') {
        if (!Array.isArray(m.i) || m.i.length > 200 || ![m.f, m.a, m.n, m.d].every(Number.isInteger)) return;
        acked = Math.max(acked, Math.min(m.a, mine));
        m.i.forEach((v, j) => { const k = m.f + j; if (k !== known) return; v &= 2047; inputs[other][k] = v; known++; if (k < frame && k >= floor && used[k] !== v) wrong = Math.min(wrong, k); });
        lead = frame - m.n; theirLead = m.d; if (lead - theirLead >= 3) rest = 1;
      } else if (m.t === 'h') { if (hashes[1].size > 20) hashes[1].clear(); hashes[1].set(m.f, m.h); compare(m.f); }
      else if (m.t === 's' && side === 1 && Number.isInteger(m.f) && m.f >= 0 && Math.abs(m.f - frame) < 60 && m.s && Array.isArray(m.s.f)) fix = m;
    }
    return { advance, hear, stats, side, get state() { return state; }, get frame() { return frame; }, get sure() { return Math.min(known, frame); }, get stuck() { return frame - known >= AHEAD; }, inputs };
  }

  // ------------------------------------------------------------------ finding each other, choosing classes, starting
  // link: how messages travel, see link.js. hooks: { begin(session, arena), changed(), over(why) }
  function Lobby(link, hooks) {
    const me = { phase: 'off', side: 0, found: [], who: '', code: '', why: '', foe: null, ready: false, arena: '', session: null, away: false, match: 0 };
    let mine = 'science';
    const send = o => link.send(JSON.stringify(o));
    const tell = () => { if (me.phase === 'room') send({ t: 'me', c: mine, r: me.ready, v: !!me.session, n: me.match, a: me.side ? undefined : hooks.arena(), nm: hooks.name ? hooks.name() : '' }); };
    const close = why => { link.stop(); const was = me.phase; me.phase = why ? 'failed' : 'off'; me.why = why || ''; me.found = []; me.foe = null; me.ready = false; me.session = null; me.away = false; if (was !== 'off') hooks.over(why || ''); };
    function go(classes, arena, match) {
      me.match = match; me.ready = false; if (me.foe) me.foe.ready = false; me.away = false;
      me.session = Session(me.side, classes, o => { o.m = match; send(o); }); hooks.begin(me.session, classes, arena);
    }
    function maybe() { if (me.side === 0 && me.ready && me.foe && me.foe.ready) { const c = [mine, me.foe.cls], a = hooks.choose(), m = me.match + 1; send({ t: 'go', c, a, m }); go(c, a, m); } }
    const WHEN = { found: ['looking'], lost: ['looking'], ask: ['hosting'], code: ['hosting', 'joining'], open: ['joining'] };      // anything else is left over from an earlier try
    link.on = (kind, x) => {
      if (me.phase === 'off' || me.phase === 'failed' || WHEN[kind] && !WHEN[kind].includes(me.phase)) return;
      if (kind === 'found') { me.found = me.found.filter(q => q.id !== x.id).concat(x).slice(-3); }
      else if (kind === 'lost') me.found = me.found.filter(q => q.id !== x.id);
      else if (kind === 'ask') { me.phase = 'asked'; me.who = x.name; me.code = x.code; }
      else if (kind === 'code') me.code = String(x);
      else if (kind === 'open') { me.phase = 'hello'; send({ t: 'hi', v: VERSION, n: 1 }); }
      else if (kind === 'data') { let m; try { m = JSON.parse(x); } catch (e) { return; } hear(m); }
      else if (kind === 'closed') close(me.foe ? 'YOUR FRIEND LEFT' : 'NO CONNECTION. TRY AGAIN');
      else if (kind === 'failed') close(String(x));
      hooks.changed();
    };
    function hear(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'hi') { if (me.phase !== 'hello') return; if (m.v !== VERSION) close('BOTH PLAYERS: RELOAD THE PAGE'); else { me.foe = { cls: 'janitor', ready: false }; me.phase = 'room'; me.match = 0; tell(); } }
      else if (me.phase !== 'room') return;
      else if (m.t === 'me') { if (Sim.CLASS_IDS.includes(m.c)) me.foe.cls = m.c; if (typeof m.nm === 'string') me.foe.name = m.nm.toUpperCase().replace(/[^A-Z0-9 .\-!]/g, '').slice(0, 16); me.foe.ready = !!m.r && m.v === !!me.session && m.n === me.match; if (me.side && m.a) { me.arena = m.a; hooks.changed(); } maybe(); }
      else if (m.t === 'go' && me.side === 1) { if (Array.isArray(m.c) && m.c.length === 2 && m.c.every(c => Sim.CLASS_IDS.includes(c)) && m.m === me.match + 1) go(m.c, m.a, m.m); }
      else if (m.t === 'room') { if (m.n !== me.match || !me.session) return; me.session = null; me.ready = false; me.foe.ready = false; me.away = false; tell(); hooks.room(); }
      else if (m.t === 'away') me.away = !!m.on;
      else if (m.m === me.match && me.session) me.session.hear(m);
    }
    return Object.defineProperties(me, Object.getOwnPropertyDescriptors({
      open() { me.phase = 'choose'; me.why = me.code = ''; }, host() { me.side = 0; me.phase = 'hosting'; link.host(); }, join(code, name) { me.side = 1; me.who = 'ROOM ' + code; me.code = code; me.phase = 'joining'; link.join(code, name); }, answer(yes) { if (yes) { me.phase = 'joining'; link.accept(); } else close(''); },
      set cls(c) { mine = c; me.ready = false; tell(); }, get cls() { return mine; },
      toggle() { me.ready = !me.ready; tell(); maybe(); }, tell,
      room() { send({ t: 'room', n: me.match }); me.session = null; me.ready = false; me.foe.ready = false; me.away = false; }, pause(on) { send({ t: 'away', on }); }, leave() { close(''); }
    }));
  }
  const api = { Session, Lobby, hash, DELAY, AHEAD, VERSION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Net = api;
})(typeof window !== 'undefined' ? window : globalThis);
