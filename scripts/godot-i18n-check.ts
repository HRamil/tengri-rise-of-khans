// Every Azerbaijani text the Godot client translates (I18n.t("…") in godot/scripts) must be in
// shared/i18n/{en,ru,tr}.json → ui. npx tsx scripts/godot-i18n-check.ts [--list]
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..');
const files: string[] = [];
const walk = (d: string) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.gd')) files.push(p);
  }
};
walk(path.join(root, 'godot', 'scripts'));
const keys = new Set<string>();
const unq = (s: string) => s.replace(/\\"/g, '"');
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/I18n\.t\(\s*(?:"((?:\\.|[^"])*)"|'((?:\\.|[^'])*)')/g)) keys.add(unq(m[1] ?? m[2]));
  // I18n.t({...}[x]) / I18n.t({...}.get(...)): the values of the dictionary literal
  for (const m of s.matchAll(/I18n\.t\(\{([^}]*)\}/g)) for (const v of m[1].matchAll(/:\s*"([^"]*)"/g)) keys.add(v[1]);
  // const TERRAIN := {...} in i18n.gd
  if (f.endsWith('i18n.gd')) for (const m of s.matchAll(/"\w+": "([^"]+)"/g)) keys.add(m[1]);
}
let bad = 0;
const missing: string[] = [];
for (const l of ['en', 'ru', 'tr']) {
  const ui = JSON.parse(fs.readFileSync(path.join(root, 'shared', 'i18n', `${l}.json`), 'utf8')).ui;
  for (const k of keys) if (!(k in ui)) {
    bad++;
    if (l === 'en') missing.push(k);
    if (!process.argv.includes('--list')) console.log(`missing ${l}: "${k}"`);
  }
}
if (process.argv.includes('--list')) console.log(JSON.stringify(missing, null, 1));
else console.log(bad ? `${bad} missing` : `all ${keys.size} Godot texts translated in en, ru, tr`);
process.exit(bad ? 1 : 0);
