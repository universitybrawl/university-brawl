// Original 16-bit style music, played live by a tiny synthesizer: no sound files, works offline.
// Tunes are written as steps of the scale (1 is home, 8 the octave above, 0 the step below); '-' holds a note, '.' is a rest.
(function () {
  'use strict';
  const SCALE = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], desert: [0, 1, 4, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
  // chords: one per bar, by scale step; M makes it major. bass: R root, O octave, 5 fifth, per eighth note. arp: chord notes per sixteenth. drums per sixteenth.
  const SONGS = {
    menu: {
      key: 50, scale: 'minor', bpm: 88, lead: 'horn', arpOn: 'harp', pad: 1.3, vol: 1,
      bass: 'R - - - 5 - O -', arp: '0.1.2.3.4.3.2.1.', kick: 'x.......x.......', snare: '........o.....oo', hat: '................',
      A: { chords: '1 6 3 7 1 4 5M 5M', tune: '1 - 5 - - 4 3 - | 3 - 4 3 1 - - - | 3 - 5 - 7 - 5 - | 4 - 5 4 2 - - - | 1 - 5 - - 4 3 - | 4 - 6 - 8 - 7 6 | 5 - - - 7# - 5 - | 9 - - 8 7# - - -' },
      B: { chords: '6 7 1 1 6 7 5M 5M', tune: '10 - 8 - 6 - 8 - | 9 - 7 - 9 - 11 - | 10 - - 9 8 - 5 - | 8 - - - - - . . | 6 - 8 - 10 - 8 - | 9 - 7 - 11 - 9 - | 9 - 7# - 5 - 7# - | 9 - - - 5 - - -' }
    },
    gate: {
      key: 57, scale: 'minor', bpm: 138, lead: 'pulse', arpOn: 'pluck', pad: 1, vol: 1,
      bass: 'R R O R R R O 5', arp: '0.2.3.2.0.2.3.4.', kick: 'x.....x.x.......', snare: '....x.......x..o', hat: 'x.x.x.x.x.x.x.x.',
      A: { chords: '1 1 6 7 1 1 4 5M', tune: '1 1 5 - 5 4 3 - | 1 - 3 5 8 - 5 - | 6 - 5 3 1 - 3 - | 4 - 3 2 0 - 2 - | 1 1 5 - 5 4 3 - | 5 - 8 - 10 - 8 - | 8 - 6 - 4 - 6 - | 5 - 7# - 9 - 7# -' },
      B: { chords: '3 7 1 6 4 1 5M 5M', tune: '10 - - 9 7 - 5 - | 9 - - 8 7 - 4 - | 8 - - 7 5 - 3 - | 6 - 8 - 10 - - - | 11 - - 10 8 - 6 - | 10 - - 8 5 - 8 - | 7# - 5 - 7# 8 9 - | 9 - - - 7# - - -' }
    },
    frost: {
      key: 52, scale: 'dorian', bpm: 116, lead: 'bell', arpOn: 'harp', pad: 1.5, vol: 0.95, up: 12,
      bass: 'R - - 5 - - O -', arp: '4.3.2.1.4.3.2.3.', kick: 'x.........x.....', snare: '........x.......', hat: '..x...x...x...x.',
      A: { chords: '1 4 1 7 1 4 3 7', tune: '5 - - 8 - - 7 5 | 6 - - 8 - - 6 4 | 5 - - 3 - 4 5 - | 4 - - 2 - - - - | 5 - - 8 - - 9 10 | 11 - - 8 - - 6 - | 10 - - 7 - - 5 - | 9 - - - 7 - - -' },
      B: { chords: '4 1 4 1 3 7 4 1', tune: '8 - 6 - 11 - - - | 10 - 8 - 5 - - - | 8 - 6 - 11 - 13 - | 12 - - - 10 - - - | 10 - 12 - 10 - 7 - | 9 - 11 - 9 - 7 - | 8 - - 6 4 - 6 - | 5 - - - 1 - - -' }
    },
    forge: {
      key: 50, scale: 'phrygian', bpm: 150, lead: 'brass', arpOn: 'anvil', pad: 1.2, power: 1, vol: 0.9, up: 12,
      bass: 'R R R R R R R 5', arp: '....3.......3.4.', kick: 'x..xx...x..xx...', snare: '....x.......x.xx', hat: 'x...x...x...x...', tom: '..............o.',
      A: { chords: '1 1 2 1 1 1 7 2', tune: '1 . 1 2 1 . 5 - | 1 . 1 2 3 2 1 - | 4 . 4 2 6 - 4 - | 5 - 3 - 1 - - - | 1 . 1 2 1 . 5 - | 8 . 8 7 5 3 1 - | 7 - 4 - 2 - 4 - | 6 - 4 - 2 - - -' },
      B: { chords: '6 7 1 1 6 7 2 2', tune: '8 - - 6 10 - 8 - | 9 - - 7 11 - 9 - | 8 - - - 12 - 10 - | 8 - 5 - 3 - 5 - | 6 - 8 - 10 - 8 - | 7 - 9 - 11 - 9 - | 9 - 11 - 13 - 11 - | 9 - - - 6 - - -' }
    },
    grove: {
      key: 55, scale: 'mixolydian', bpm: 156, beat: 6, lead: 'flute', arpOn: 'harp', pad: 1, vol: 0.78, up: 12,
      bass: 'R - 5 O - 5', arp: '0.2.3.4.3.2.', kick: 'x.....x.....', snare: '......o...o.', hat: 'x...x.x...x.', tom: 'x.....o...o.',
      A: { chords: '1 7 4 1 1 7 5 1', tune: '5 - 3 1 - 3 | 4 - 2 0 - 2 | 4 - 6 8 - 6 | 5 - - 3 - - | 5 - 3 1 - 3 | 4 - 7 9 - 7 | 9 - 7 5 - 7 | 8 - - - . .' },
      B: { chords: '4 1 7 1 4 1 5 7', tune: '8 - 11 13 - 11 | 10 - 8 12 - 10 | 9 - 7 11 - 9 | 10 - - 8 - - | 11 - 8 6 - 8 | 10 - 8 5 - 8 | 9 - 7 5 - 7 | 9 - 8 7 - -' }
    },
    crypt: {
      key: 48, scale: 'minor', bpm: 152, beat: 6, lead: 'organ', arpOn: 'pluck', pad: 1.2, vol: 0.87, up: 12,
      bass: 'R - 5 - 5 -', arp: '....2.3.2.3.', kick: 'x...........', snare: '....o...o...', hat: '....x...x.x.',
      A: { chords: '1 4 5M 1 1 6 4 5M', tune: '1 - 3 - 5 - | 6 - 4 - 1 - | 7# - 5 - 2 - | 3 - - - - - | 8 - 5 - 3 - | 6 - 3 - 1 - | 4 - 6 - 8 - | 7# - - - 5 -' },
      B: { chords: '6 3 7 1 6 4 5M 5M', tune: '10 - - 8 6 - | 10 - - 7 5 - | 9 - - 7 4 - | 8 - - 5 3 - | 6 - 8 - 10 - | 11 - 10 - 8 - | 9 - 7# - 5 - | 7# - - 9 - -' }
    },
    temple: {
      key: 52, scale: 'desert', bpm: 128, lead: 'reed', arpOn: 'pluck', pad: 0.8, vol: 1.1, up: 12,
      bass: 'R - . R O - 5 .', arp: '0..2..3...2.3.2.', kick: 'x..x....x.......', snare: '............o...', hat: '..x...x...x...x.', tom: '....o.o...x..oo.',
      A: { chords: '1 2 1 2 4 1 7 1', tune: '1 - 2 3 5 - 3 - | 4 - 3 2 4 - 6 - | 5 - 6 5 3 - 1 - | 2 - - - 6 - 4 - | 8 - - 6 4 - 6 - | 5 - 4 3 1 - 3 - | 2 - 4 - 7 - 4 - | 3 2 1 - - - . .' },
      B: { chords: '4 4 1 1 2 2 7 1', tune: '11 - - 10 8 - 6 - | 8 - 9 10 11 - - - | 10 - - 9 8 - 5 - | 8 - 9 8 5 - - - | 9 - - 8 6 - 4 - | 6 - 8 9 11 - 9 - | 9 - 7 - 4 - 7 - | 8 - - - 5 3 1 -' }
    },
    rift: {
      key: 54, scale: 'minor', bpm: 144, lead: 'synth', arpOn: 'pluck', pad: 1.4, vol: 1.12,
      bass: 'R . R R . R O .', arp: '0123432101234321', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx',
      A: { chords: '1 1 6 6 4 4 5M 5M', tune: '5 - - - 8 - - 7 | 5 - 3 - 1 - - - | 6 - - - 10 - - 8 | 6 - 3 - 1 - - - | 8 - - - 11 - - 10 | 8 - 6 - 4 - - - | 9 - - - 7# - - 8 | 9 - 12 - 7# - 5 -' },
      B: { chords: '6 7 1 3 6 7 5M 5M', tune: '10 - - - 8 - 10 - | 11 - - - 9 - 7 - | 12 - - - 10 - 8 - | 12 - 14 - 12 - 10 - | 13 - - - 10 - 8 - | 11 - - - 9 - 11 - | 9 - 7# - 9 - 12 - | 14# - - - 12 - 9 -' }
    },
    win: { key: 62, scale: 'major', bpm: 132, lead: 'horn', arpOn: 'harp', pad: 1, vol: 1, once: 1, bass: 'R - R - R - O -', arp: '0.1.2.3.4.3.2.3.', kick: 'x...x...x...x...', snare: '............oooo', hat: '................', A: { chords: '1 4 5 1', tune: '1 . 1 1 5 - 3 - | 4 - 6 - 8 - 6 - | 7 - 5 - 9 - 7 - | 8 - - - - - - -' } },
    lose: { key: 50, scale: 'minor', bpm: 92, lead: 'horn', arpOn: 'harp', pad: 1.3, vol: 1, once: 1, bass: 'R - - - R - - -', arp: '3.2.1.0.', kick: 'x...............', snare: '................', hat: '................', A: { chords: '1 6 4 1', tune: '8 - 7 - 5 - 3 - | 6 - 5 - 3 - 1 - | 4 - 3 - 1 - - - | 1 - - - - - - -' } }
  };
  // waves: [shape, pitch ratio, detune, level]; a attack, d decay time, s level held, r release
  const VOICE = {
    pulse: { w: [['p25', 1, 0, 0.7], ['p25', 1, 7, 0.4]], a: 0.005, d: 0.12, s: 0.6, r: 0.08, vib: 12, v: 0.36 },
    horn: { w: [['sawtooth', 1, -4, 0.5], ['square', 1, 4, 0.3]], a: 0.05, d: 0.3, s: 0.75, r: 0.2, lp: 1700, vib: 8, v: 0.5 },
    brass: { w: [['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 8, 0.5], ['square', 0.5, 0, 0.25]], a: 0.015, d: 0.15, s: 0.7, r: 0.08, lp: 2600, vib: 8, v: 0.36 },
    bell: { w: [['sine', 1, 0, 0.7], ['sine', 3, 0, 0.22], ['sine', 5.4, 0, 0.1], ['triangle', 2, 3, 0.15]], a: 0.003, d: 0.5, s: 0.18, r: 0.6, v: 0.5 },
    flute: { w: [['triangle', 1, 0, 0.9], ['sine', 2, 0, 0.2], ['p25', 1, 3, 0.08]], a: 0.04, d: 0.2, s: 0.8, r: 0.12, vib: 14, v: 0.5 },
    organ: { w: [['sine', 1, 0, 0.5], ['sine', 2, 0, 0.4], ['square', 0.5, 0, 0.14], ['sine', 4, 2, 0.2], ['sine', 3, 0, 0.16]], a: 0.015, d: 0.1, s: 0.9, r: 0.1, v: 0.42 },
    reed: { w: [['p12', 1, 0, 0.8], ['sawtooth', 1, 5, 0.25]], a: 0.03, d: 0.15, s: 0.75, r: 0.09, lp: 3000, vib: 22, v: 0.42 },
    synth: { w: [['sawtooth', 1, -10, 0.45], ['sawtooth', 1, 10, 0.45], ['p25', 2, 0, 0.15]], a: 0.01, d: 0.3, s: 0.6, r: 0.25, lp: 3200, vib: 10, v: 0.36 },
    harp: { w: [['triangle', 1, 0, 0.9], ['p25', 1, 0, 0.12]], a: 0.003, d: 0.16, s: 0.05, r: 0.15, v: 0.26 },
    pluck: { w: [['p25', 1, 0, 0.8]], a: 0.003, d: 0.07, s: 0.1, r: 0.05, v: 0.15 },
    anvil: { w: [['square', 2.76, 0, 0.3], ['sine', 5.4, 0, 0.5], ['triangle', 1, 0, 0.4]], a: 0.002, d: 0.09, s: 0.02, r: 0.12, v: 0.18 },
    bass: { w: [['triangle', 1, 0, 0.9], ['p25', 1, 0, 0.3]], a: 0.005, d: 0.2, s: 0.7, r: 0.05, lp: 900, v: 0.56 },
    pad: { w: [['sawtooth', 1, -9, 0.5], ['sawtooth', 1, 9, 0.5]], a: 0.25, d: 0.5, s: 0.8, r: 0.5, lp: 900, v: 0.085 },
    guitar: { w: [['sawtooth', 1, -6, 0.6], ['square', 1, 6, 0.4]], a: 0.006, d: 0.25, s: 0.5, r: 0.1, lp: 1500, v: 0.13 }
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), cells = s => s.trim().split(/\s+/);
  const step = (sc, d) => sc[((d - 1) % 7 + 7) % 7] + 12 * Math.floor((d - 1) / 7);

  // Turn the written tune into bars of notes: [voice, midi note, start and length in sixteenths, loudness].
  function compose(song) {
    const sc = SCALE[song.scale], n = song.beat || 8, bars = [], pass = song.once ? [['A', 1, 1]] : [['A', 0, 1], ['A', 1, 1], ['B', 1, 1], ['A', 0, 0]];
    for (const [name, harmony, lead] of pass) {
      const part = song[name], chords = cells(part.chords), tune = part.tune.split('|').map(cells), count = lead ? chords.length : 4;      // the last pass is a four-bar breather without the tune
      for (let b = 0; b < count; b++) {
        const d = parseInt(chords[b], 10), root = step(sc, d), tri = [root, /M/.test(chords[b]) ? root + 4 : step(sc, d + 2), step(sc, d + 4)], tone = i => song.key + tri[i % 3] + 12 * Math.floor(i / 3), notes = [], drums = [];
        const run = (list, fn) => { for (let i = 0; i < list.length; i++) { if (list[i] === '-' || list[i] === '.') continue; let l = 1; while (list[i + l] === '-') l++; fn(list[i], i * 2, l * 2); } };
        if (lead) run(tune[b], (t, at, len) => {
          const m = song.key + (song.up === undefined ? 12 : song.up) + step(sc, parseInt(t, 10)) + (/#/.test(t) ? 1 : 0); notes.push([song.lead, m, at, len, 1]);
          if (harmony) { let h = -1; for (let i = -6; i < 12; i++) { const q = song.key + 12 + tri[((i % 3) + 3) % 3] + 12 * Math.floor(i / 3); if (q <= m - 3) h = Math.max(h, q); } if (h > 0 && m - h < 10) notes.push([song.lead, h, at, len, 0.42]); }
        });
        let low = song.key - 12 + root; while (low > 47) low -= 12; while (low < 33) low += 12;
        run(cells(song.bass), (t, at, len) => notes.push(['bass', low + (t === 'O' ? 12 : t === '5' ? tri[2] - root : 0), at, len * 0.9, 1]));
        [...song.arp].forEach((c, i) => { if (c !== '.' && i < n * 2) notes.push([song.arpOn, tone(+c) + (song.key < 52 ? 12 : 0), i, 1, i % 4 ? 0.75 : 1]); });
        if (song.power) { for (const at of [0, 6, 10]) for (const k of [0, tri[2] - root, 12]) notes.push(['guitar', low + 12 + k, at, at === 10 ? 5 : 4, 1]); }
        else for (const k of tri) { let m = song.key + k; while (m > 69) m -= 12; while (m < 55) m += 12; notes.push(['pad', m, 0, n * 2, song.pad]); }
        for (const k of ['kick', 'snare', 'hat', 'tom']) [...(song[k] || '')].forEach((c, i) => { if (c !== '.' && i < n * 2 && (lead || k !== 'snare')) drums.push([k, i, c === 'o' ? 0.45 : 1]); });
        if (!lead && b === 3) for (let i = n * 2 - 6; i < n * 2; i++) drums.push(['snare', i, 0.3 + (i - n * 2 + 6) * 0.12]);      // a roll back into the tune
        bars.push({ notes, drums, len: n * 2 });
      }
    }
    return bars;
  }

  // ------------------------------------------------------------------ the synthesizer
  function studio(ac, dest) {
    const wave = duty => { const N = 32, re = new Float32Array(N), im = new Float32Array(N); for (let k = 1; k < N; k++) { re[k] = Math.sin(2 * Math.PI * k * duty) / (k * Math.PI) * 2; im[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (k * Math.PI) * 2; } return ac.createPeriodicWave(re, im); };
    const waves = { p25: wave(0.25), p12: wave(0.125) }, hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), h = hiss.getChannelData(0); let q = 22695477;
    for (let i = 0; i < h.length; i++) { q = (Math.imul(q, 1103515245) + 12345) >>> 0; h[i] = q / 2147483648 - 1; }
    const echo = ac.createDelay(1), back = ac.createGain(), soft = ac.createBiquadFilter(), wet = ac.createGain();      // the soft echo those old consoles had
    echo.delayTime.value = 0.26; back.gain.value = 0.3; soft.type = 'lowpass'; soft.frequency.value = 2200; wet.gain.value = 0.28;
    echo.connect(soft); soft.connect(back); back.connect(echo); soft.connect(wet); wet.connect(dest);
    function note(bus, name, midi, t, dur, loud) {
      const v = VOICE[name], g = ac.createGain(), end = t + dur + v.r * 1.6, peak = v.v * loud; let into = g;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + v.a); g.gain.setTargetAtTime(peak * v.s, t + v.a, v.d); g.gain.setTargetAtTime(0, t + Math.max(dur, v.a + 0.01), v.r / 3);
      if (v.lp) { into = ac.createBiquadFilter(); into.type = 'lowpass'; into.frequency.value = v.lp; into.connect(g); }
      let lfo = null; if (v.vib && dur > 0.3) { lfo = ac.createOscillator(); const d = ac.createGain(); lfo.frequency.value = 5.6; d.gain.setValueAtTime(0, t + 0.15); d.gain.linearRampToValueAtTime(v.vib, t + 0.45); lfo.connect(d); lfo.start(t); lfo.stop(end); lfo = d; }
      for (const [shape, ratio, cents, level] of v.w) { const o = ac.createOscillator(), m = ac.createGain(); if (waves[shape]) o.setPeriodicWave(waves[shape]); else o.type = shape; o.frequency.value = hz(midi) * ratio; o.detune.value = cents; if (lfo) lfo.connect(o.detune); m.gain.value = level; o.connect(m); m.connect(into); o.start(t); o.stop(end); }
      g.connect(bus.dry); if (name !== 'bass' && name !== 'guitar') g.connect(bus.wet);
    }
    function drum(bus, kind, t, loud) {
      const g = ac.createGain(); g.connect(bus.dry);
      const env = (v, d) => { g.gain.setValueAtTime(v * loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); };
      const body = (f0, f1, d) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.6); o.connect(g); o.start(t); o.stop(t + d); };
      const air = (type, f, d, k) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), m = ac.createGain(); s.buffer = hiss; b.type = type; b.frequency.value = f; m.gain.value = k; s.connect(b); b.connect(m); m.connect(g); s.start(t, (t * 7.3) % 0.7, d); };
      if (kind === 'kick') { env(0.75, 0.2); body(150, 44, 0.2); } else if (kind === 'tom') { env(0.42, 0.22); body(190, 85, 0.22); }
      else if (kind === 'snare') { env(0.42, 0.16); body(210, 130, 0.1); air('bandpass', 2400, 0.16, 1.6); } else { env(0.13, 0.045); air('highpass', 7000, 0.045, 1); }
    }
    const bus = level => { const dry = ac.createGain(), w = ac.createGain(); dry.gain.value = level; w.gain.value = level; dry.connect(dest); w.connect(echo); return { dry, wet: w }; };
    return { note, drum, bus };
  }
  const scores = {}, score = id => scores[id] || (scores[id] = compose(SONGS[id]));
  function playStep(st, bus, song, bar, i, t, unit, shift) {
    for (const [v, m, at, len, loud] of bar.notes) if (at === i) st.note(bus, v, m + shift, t, len * unit * 0.96, loud);
    for (const [k, at, loud] of bar.drums) if (at === i) st.drum(bus, k, t, loud);
  }

  // ------------------------------------------------------------------ playing it live
  let ac = null, st = null, master = null, now = null, level = -1;
  const FULL = 0.23;      // under the punches, not over them
  function attach(context, dest) { ac = context; master = ac.createGain(); master.gain.value = FULL; master.connect(dest); st = studio(ac, master); setInterval(pump, 50); }
  function pump() {
    if (!now || ac.state !== 'running') return;
    if (now.next < ac.currentTime) now.next = ac.currentTime + 0.05;      // woken after a nap: carry on from here
    while (now && !now.done && now.next < ac.currentTime + 0.2) {
      const bars = score(now.id), song = SONGS[now.id], bar = bars[now.bar], unit = 15 / song.bpm / (now.last ? 1.1 : 1);
      playStep(st, now.bus, song, bar, now.i, now.next, unit, now.last ? 2 : 0);
      now.next += unit; if (++now.i >= bar.len) { now.i = 0; if (++now.bar >= bars.length) { now.bar = 0; if (song.once) now.done = true; } }
    }
  }
  // Called every frame with what should be playing: the tune, how loud (0 to 1), and whether it is the final round.
  // Each province arena borrows one of the arena tunes above.
  const ARENA_TUNE = { bc: 'frost', ab: 'gate', sk: 'grove', mb: 'forge', on: 'rift', qc: 'crypt', nb: 'gate', ns: 'frost', pe: 'temple', nl: 'grove' };
  function set(id, loud, last) {
    if (!ac) return;
    if (id && !SONGS[id]) id = ARENA_TUNE[id] || 'gate';
    const t = ac.currentTime;
    if (!now || now.id !== id) {
      if (now) { const b = now.bus; for (const g of [b.dry, b.wet]) { g.gain.setTargetAtTime(0, t, 0.08); } setTimeout(() => { b.dry.disconnect(); b.wet.disconnect(); }, 900); }
      now = id ? { id, bar: 0, i: 0, next: t + 0.12, bus: st.bus(SONGS[id].vol), last: false, done: false } : null;
    }
    if (now) now.last = !!last;
    if (loud !== level) { level = loud; master.gain.setTargetAtTime(FULL * loud, t, 0.12); }
  }
  // For checking by measurement: renders a tune to samples as fast as the computer can.
  async function render(id, seconds) {
    const rate = 32000, off = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate), m = off.createGain(); m.gain.value = FULL; m.connect(off.destination);
    const s = studio(off, m), b = s.bus(SONGS[id].vol), bars = score(id), song = SONGS[id], unit = 15 / song.bpm; let t = 0.02;
    for (let k = 0; t < seconds && (k < bars.length || !song.once); k++) { const bar = bars[k % bars.length]; for (let i = 0; i < bar.len; i++, t += unit) playStep(s, b, song, bar, i, t, unit, 0); }
    return (await off.startRendering()).getChannelData(0);
  }
  window.Music = { attach, set, render, score, SONGS, get now() { return now && { id: now.id, bar: now.bar, level, last: now.last }; } };
})();
