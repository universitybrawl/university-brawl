// The open-games list and the win table, kept in a free Supabase database (see supabase.sql and config.js).
// Everything here is optional: without settings, Board.on is false and online play still works by room code.
(function () {
  'use strict';
  const cfg = window.BRAWL_CONFIG || {}, base = (cfg.supabaseUrl || '').replace(/\/+$/, ''), key = cfg.supabaseKey || '';
  const on = !!(base && key);
  const head = extra => Object.assign({ apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, extra);
  async function call(path, opt = {}) {
    if (!on) return null;
    try {
      const r = await fetch(base + '/rest/v1/' + path, Object.assign({ headers: head(opt.headers) }, opt, { headers: head(opt.headers) }));
      if (!r.ok) return null;
      const t = await r.text(); return t ? JSON.parse(t) : [];
    } catch (e) { return null; }
  }
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9 .\-!]/g, '').trim().slice(0, 16);
  let mine = null, beat = 0;
  const Board = {
    on,
    clean,
    // rooms seen in the last 90 seconds, newest first
    async rooms() {
      const since = new Date(Date.now() - 90000).toISOString();
      return (await call('rooms?select=code,host,cls,seen&seen=gt.' + encodeURIComponent(since) + '&order=seen.desc&limit=8')) || [];
    },
    // list our room until it is closed, refreshing it every 30 seconds
    open(code, host, cls) {
      Board.close(); if (!on || !code) return;
      mine = { code, host: clean(host) || 'PLAYER', cls: cls || '' };
      const touch = () => call('rooms?on_conflict=code', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(Object.assign({}, mine, { seen: new Date().toISOString() })) });
      touch(); beat = setInterval(touch, 30000);
    },
    close() {
      clearInterval(beat); beat = 0;
      if (mine) { const c = mine.code; mine = null; call('rooms?code=eq.' + c, { method: 'DELETE', headers: { Prefer: 'return=minimal' }, keepalive: true }); }
    },
    async report(r) {
      const row = { winner: clean(r.winner), loser: clean(r.loser), wcls: r.wcls || '', lcls: r.lcls || '', arena: r.arena || '' };
      if (!row.winner || !row.loser) return;
      await call('results', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    },
    async top() { return (await call('leaderboard?select=name,wins,losses')) || []; }
  };
  addEventListener('pagehide', () => Board.close());
  window.Board = Board;
})();
