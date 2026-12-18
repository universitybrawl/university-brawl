// node build-pixelfx.js [source folder] [output file] [effect ...]
// Packs the effects the game uses, from vendor/pixelfx, into one plain script (pixelfx.js)
// so the game still runs offline without a module loader. Run it again after changing EFFECTS.
const fs = require('fs'), path = require('path');
const EFFECTS = fs.existsSync(path.join(__dirname, 'pixelfx-list.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'pixelfx-list.json'), 'utf8')) : [];
const src = path.resolve(process.argv[2] || path.join(__dirname, 'vendor/pixelfx')), out = process.argv[3] || path.join(__dirname, 'pixelfx.js');
const list = process.argv.length > 4 ? process.argv.slice(4) : EFFECTS;

// The only changes made to their code: the beam is as long as the move really reaches.
const TUNED = [['src/fx/arcane/arcane-beam.js', 'L = 168', 'L = 134']];
const mods = new Map(), order = [], open = new Set();
const id = f => path.relative(src, f).replace(/\\/g, '/');
const names = s => s.split(',').map(x => x.trim()).filter(Boolean).map(x => x.split(/\s+as\s+/));
// `export const A = 1, B = 2;` exports B too: find the names after top-level commas.
function more(code, i) {
  const found = []; let depth = 0;
  for (; i < code.length; i++) {
    const c = code[i];
    if (c === '"' || c === "'" || c === '`') { for (i++; code[i] !== c; i++) if (code[i] === '\\') i++; }
    else if (c === '/' && code[i + 1] === '/') i = code.indexOf('\n', i);
    else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--;
    else if (!depth && c === ';') break;
    else if (!depth && c === ',') { const m = /^,\s*(\w+)\s*=/.exec(code.slice(i, i + 80)); if (m) found.push(m[1]); }
  }
  return found;
}
function load(file) {
  if (mods.has(file)) return;
  if (open.has(file)) throw Error('circular import at ' + id(file));
  open.add(file);
  let code = fs.readFileSync(file, 'utf8');
  for (const [f, a, b] of TUNED) if (id(file) === f) { if (!code.includes(a)) throw Error('cannot tune ' + f); code = code.replace(a, b); }
  const dep = p => { const f = path.resolve(path.dirname(file), p); load(f); return `$mod[${JSON.stringify(id(f))}]`; }, exp = [];
  code = code
    .replace(/^import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["'];?/gm, (_, n, p) => `const { ${names(n).map(([a, b]) => b ? a + ': ' + b : a).join(', ')} } = $need(${dep(p)}, ${JSON.stringify(names(n).map(x => x[0]))});`)
    .replace(/^import\s*\*\s*as\s+(\w+)\s+from\s*["']([^"']+)["'];?/gm, (_, n, p) => `const ${n} = ${dep(p)};`)
    .replace(/^export\s*\*\s*from\s*["']([^"']+)["'];?/gm, (_, p) => `Object.assign($out, ${dep(p)});`)
    .replace(/^export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["'];?/gm, (_, n, p) => { const d = dep(p); return names(n).map(([a, b]) => `$out.${b || a} = ${d}.${a};`).join(' '); })
    .replace(/^export\s*\{([^}]*)\};?/gm, (_, n) => { names(n).forEach(([a, b]) => exp.push([b || a, a])); return ''; })
    .replace(/^export\s+((?:async\s+)?(?:function\*?|class|const|let)\s+(\w+))/gm, (_, d, n, at, all) => { exp.push([n, n]); if (/^(const|let)/.test(d)) more(all, at + _.length).forEach(x => exp.push([x, x])); return d; });
  const left = code.match(/^(import|export)\b.*/m); if (left) throw Error(id(file) + ': cannot pack: ' + left[0]);
  mods.set(file, `// ${id(file)}\n$mod[${JSON.stringify(id(file))}] = (() => { const $out = {};\n${code}\nObject.assign($out, { ${exp.map(([a, b]) => a === b ? a : a + ': ' + b).join(', ')} }); return $out; })();\n`);
  open.delete(file); order.push(file);
}
load(path.join(src, 'src/core/index.js'));
for (const e of list) load(path.join(src, 'src/fx', e + '.js'));
const license = fs.readFileSync(path.join(src, 'LICENSE'), 'utf8').trim(), notice = fs.readFileSync(path.join(src, 'NOTICE.md'), 'utf8').trim();
fs.writeFileSync(out, `/* Effects from pixelfx, https://github.com/patch-gg/pixelfx (commit 5294518ce7c72e48b6100a744596e0acf57f2826), packed by build-pixelfx.js.\n   Changed from the original: arcane-beam is shorter.\n\n${license}\n\n${notice.replace(/\*\//g, '* /')}\n*/
(function () {
'use strict';
const $mod = {}, $need = (m, n) => { for (const k of n) if (!(k in m)) throw Error('pixelfx: missing ' + k); return m; };
${order.map(f => mods.get(f)).join('\n')}
window.PixelFX = { core: $mod['src/core/index.js'], fx: { ${list.map(e => `${JSON.stringify(e)}: $mod[${JSON.stringify('src/fx/' + e + '.js')}]`).join(', ')} } };
})();
`);
console.log(`${list.length} effects, ${order.length} files, ${Math.round(fs.statSync(out).size / 1024)} KB -> ${out}`);
