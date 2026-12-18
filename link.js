// How messages reach the other player's browser. Online, two browsers meet through a free public
// matchmaking service (PeerJS) using a four-letter room code, then talk directly to each other (WebRTC).
// Only button presses travel; see net.js. window.Link stays empty if the library could not load.
(function () {
  'use strict';
  const q = new URLSearchParams(location.search);

  // For testing on this computer only: two copies of the page, ?link=ONE and ?link=TWO, talk to each other with added lag.
  if (['localhost', '127.0.0.1'].includes(location.hostname) && q.get('link')) {
    const me = q.get('link'), lag = +q.get('lag') || 20, air = new BroadcastChannel('ubrawl'); let peer = '', hosting = false, last = 0;
    const post = o => air.postMessage(Object.assign({ from: me }, o)), L = window.Link = {
      on() {}, room: '', host() { hosting = true; L.room = 'TEST'; L.on('code', 'TEST'); }, join(id) { peer = 'x'; post({ k: 'knock' }); }, accept() { post({ k: 'yes', to: peer }); L.on('open'); },
      stop() { if (peer) post({ k: 'bye', to: peer }); hosting = false; peer = ''; }, send(s) { last = Math.max(last, performance.now() + lag * (0.5 + Math.random())); setTimeout(() => post({ k: 'data', to: peer, s }), last - performance.now()); }
    };
    air.onmessage = e => {
      const m = e.data; if (m.to && m.to !== me) return;
      if (m.k === 'knock' && hosting) { peer = m.from; L.on('ask', { name: 'PLAYER ' + m.from, code: 'TEST' }); }
      else if (m.k === 'yes') { peer = m.from; L.on('open'); } else if (m.k === 'data') L.on('data', m.s); else if (m.k === 'bye') { peer = ''; L.on('closed'); }
    };
    return;
  }

  if (!window.Peer) return;
  const PREFIX = 'univbrawl-v1-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', OK = '\u0001ok';
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const WHY = { 'peer-unavailable': 'NO GAME WITH THAT CODE', network: 'NO INTERNET CONNECTION', 'server-error': 'MATCHMAKER IS BUSY. TRY AGAIN', 'socket-error': 'NO INTERNET CONNECTION', 'browser-incompatible': 'THIS BROWSER CANNOT PLAY ONLINE' };
  let peer = null, conn = null, waiting = null, tries = 0, gen = 0;

  function drop() {
    gen++;
    for (const c of [conn, waiting]) if (c) try { c.close(); } catch (e) { /* already closed */ }
    if (peer) try { peer.destroy(); } catch (e) { /* already gone */ }
    peer = conn = waiting = null;
  }
  // a connection that is ours: hand its messages to the lobby
  function wire(c, g) {
    c.on('data', d => { if (g !== gen || typeof d !== 'string') return; if (d === OK) { L.on('open'); return; } L.on('data', d); });
    c.on('close', () => { if (g === gen && c === conn) { drop(); L.on('closed'); } });
    c.on('error', () => { if (g === gen && c === conn) { drop(); L.on('closed'); } });
  }
  function fail(e) { const why = WHY[e && e.type] || 'NO CONNECTION. TRY AGAIN'; drop(); L.on('failed', why); }

  const L = window.Link = {
    on() {}, room: '',
    host() {
      drop(); const g = gen, code = newCode(); L.room = '';
      peer = new Peer(PREFIX + code, { debug: 0 });
      peer.on('open', () => { if (g !== gen) return; tries = 0; L.room = code; L.on('code', code); });
      peer.on('error', e => { if (g !== gen) return; if (e.type === 'unavailable-id' && tries++ < 5) L.host(); else fail(e); });
      peer.on('connection', c => {
        if (g !== gen || conn || waiting) { c.on('open', () => c.close()); return; }
        waiting = c;
        c.on('open', () => { if (g === gen && waiting === c) L.on('ask', { name: (c.metadata && String(c.metadata.name || '').slice(0, 16)) || 'A CHALLENGER', code }); });
        c.on('close', () => { if (g === gen && waiting === c) { waiting = null; L.on('closed'); } });
      });
    },
    join(id, name) {
      drop(); const g = gen, code = String(id).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); L.room = code;
      peer = new Peer({ debug: 0 });
      peer.on('open', () => {
        if (g !== gen) return;
        const c = peer.connect(PREFIX + code, { reliable: true, metadata: { name: name || '' } }); conn = c; wire(c, g);
        setTimeout(() => { if (g === gen && conn === c && !c.open) fail({ type: 'peer-unavailable' }); }, 15000);
      });
      peer.on('error', e => { if (g === gen) fail(e); });
    },
    accept() { if (!waiting) return; conn = waiting; waiting = null; wire(conn, gen); conn.send(OK); L.on('open'); },
    stop() { drop(); L.room = ''; },
    send(s) { if (conn && conn.open) conn.send(s); }
  };
})();
