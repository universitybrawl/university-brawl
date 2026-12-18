// The PLAY ONLINE screen: your name, host a game (get a room code), join with a code, open games and the win table.
// Plain HTML over the canvas so names and codes can be typed. main.js calls Online.show() while it is up.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const box = $('net'), nameIn = $('net-name'), codeIn = $('net-code'), say = $('net-say'), codeOut = $('net-room'), list = $('net-list'), table = $('net-top');
  let hooks = null, shown = false, lastPhase = '', listed = '', polling = 0;

  const NAME_KEY = 'univ-brawl-name';
  try { nameIn.value = localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* storage off */ }
  const myName = () => Board.clean(nameIn.value) || 'PLAYER';
  nameIn.addEventListener('input', () => { try { localStorage.setItem(NAME_KEY, nameIn.value); } catch (e) { /* storage off */ } });
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
  codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') join(codeIn.value); });

  function join(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) { say.textContent = 'A ROOM CODE IS 4 LETTERS'; codeIn.focus(); return; }
    hooks.sfx('pick'); hooks.lobby.join(code, myName());
  }
  $('net-host').onclick = () => { hooks.sfx('pick'); hooks.lobby.host(); };
  $('net-join').onclick = () => join(codeIn.value);
  $('net-back').onclick = () => hooks.back();
  $('net-again').onclick = () => { hooks.sfx('pick'); hooks.lobby.open(); };

  async function refresh() {
    if (!Board.on || !shown) return;
    const [rooms, top] = await Promise.all([Board.rooms(), Board.top()]);
    if (!shown) return;
    const mine = window.Link && Link.room;
    const open = rooms.filter(r => r.code !== mine);
    const key = JSON.stringify(open);
    if (key !== listed) {
      listed = key; list.textContent = '';
      if (!open.length) { const p = document.createElement('p'); p.className = 'dim'; p.textContent = 'NO OPEN GAMES RIGHT NOW. HOST ONE!'; list.appendChild(p); }
      for (const r of open) {
        const b = document.createElement('button'); b.type = 'button';
        const who = Sim.CLASSES[r.cls] ? ' (' + Sim.CLASSES[r.cls].name + ')' : '';
        b.textContent = r.code + '  ' + r.host + who; b.onclick = () => join(r.code); list.appendChild(b);
      }
    }
    table.textContent = '';
    if (!top.length) { const tr = table.insertRow(); tr.insertCell().textContent = 'NO FIGHTS RECORDED YET'; }
    top.slice(0, 10).forEach((r, i) => { const tr = table.insertRow(); tr.insertCell().textContent = (i + 1) + '.'; tr.insertCell().textContent = r.name; tr.insertCell().textContent = r.wins + 'W'; tr.insertCell().textContent = r.losses + 'L'; });
  }

  function paint() {
    const L = hooks.lobby, phase = L.phase;
    box.dataset.phase = phase;
    if (phase !== lastPhase) {
      lastPhase = phase;
      if (phase === 'hosting') { /* the code arrives a moment later */ } else Board.close();
      if (phase === 'choose') setTimeout(() => (nameIn.value ? codeIn : nameIn).focus(), 0);
    }
    if (phase === 'hosting' && window.Link && Link.room && codeOut.textContent !== Link.room) { codeOut.textContent = Link.room; Board.open(Link.room, myName(), hooks.cls()); refresh(); }
    if (phase !== 'hosting') codeOut.textContent = '';
    if (phase === 'asked') { hooks.sfx('go'); L.answer(true); }      // the room code was the invitation
    const dots = '...'.slice(0, 1 + (Date.now() / 500 | 0) % 3);
    say.textContent = phase === 'hosting' ? (Link.room ? 'WAITING FOR YOUR FRIEND' + dots : 'GETTING A ROOM CODE' + dots)
      : phase === 'joining' || phase === 'hello' || phase === 'asked' ? 'CONNECTING TO ' + (L.code || L.who) + dots
      : phase === 'failed' ? L.why
      : '';
  }

  window.Online = {
    init(h) { hooks = h; if (!window.Link) { $('net-off').hidden = false; } box.classList.toggle('board', Board.on); },
    show(on) {
      if (on === shown) { if (on) paint(); return; }
      shown = on; box.hidden = !on;
      if (on) { listed = ''; lastPhase = ''; paint(); refresh(); polling = setInterval(refresh, 5000); }
      else { clearInterval(polling); Board.close(); }
    },
    get name() { return myName(); },
    get open() { return shown; },
    refresh
  };
})();
