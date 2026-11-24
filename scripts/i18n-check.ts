// Every text the app translates must exist in all languages with the same {placeholders}.
// npx tsx scripts/i18n-check.ts
import fs from 'node:fs';
import path from 'node:path';

import { EN } from '../src/i18n/en';
import { RU } from '../src/i18n/ru';
import { TR } from '../src/i18n/tr';
import { DATA_EN } from '../src/i18n/data/en';
import { DATA_RU } from '../src/i18n/data/ru';
import { DATA_TR } from '../src/i18n/data/tr';
import { ALL_TECHS } from '../src/game/techs';

const root = path.join(__dirname, '..');
const files: string[] = [];
const walk = (d: string) => {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) {
      if (!p.includes(`${path.sep}i18n`)) walk(p);
    } else if (/\.tsx?$/.test(f)) files.push(p);
  }
};
walk(path.join(root, 'src'));

const keys = new Map<string, string>();
const add = (k: string, from: string) => {
  if (/[A-Za-zəğıöüçşƏĞİÖÜÇŞ]/.test(k)) keys.set(k, from);
};
const unq = (s: string) => s.replace(/\\'/g, "'").replace(/\\"/g, '"');
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  const rel = path.relative(root, f);
  for (const m of s.matchAll(/(?<![\w.])(?:t|tr)\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)) add(unq(m[2]), rel);
  if (/game[/\\](turn|rules|diplomacy)\.ts$/.test(f)) {
    for (const m of s.matchAll(/fail\(ev, p, (?:naval \? )?'((?:\\.|[^'])*)'(?: : '((?:\\.|[^'])*)')?/g)) {
      add(unq(m[1]), rel);
      if (m[2]) add(unq(m[2]), rel);
    }
    for (const m of s.matchAll(/text: '((?:\\.|[^'])*)'/g)) add(unq(m[1]), rel);
  }
  if (f.endsWith('api.ts')) for (const m of s.matchAll(/label: '([^']*)'/g)) add(m[1], rel);
  if (f.endsWith('CivDetails.tsx')) for (const m of s.matchAll(/\['\w+', '([^']*)'\]/g)) add(m[1], rel);
}
// map sizes, map types, victory modes and difficulties: their names and texts live in shared/game.json
const game = JSON.parse(fs.readFileSync(path.join(root, 'shared/game.json'), 'utf8'));
for (const list of [game.mapSizes, game.mapTypes, game.winModes, game.difficulties]) for (const x of list) for (const k of ['name', 'text']) if (x[k]) add(x[k], 'shared/game.json');
const server = fs.readFileSync(path.join(root, 'server/index.ts'), 'utf8');
for (const m of server.matchAll(/(?:bad\(res, |error: )'((?:\\.|[^'])*)'/g)) add(unq(m[1]), 'server');

const ph = (s: string) => new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => (m[1] === 'ord' ? 'n' : m[1])));
let bad = 0;
for (const [name, dict] of [['en', EN], ['ru', RU], ['tr', TR]] as const) {
  for (const [k, from] of keys) {
    const v = dict[k];
    if (v === undefined) {
      console.log(`missing ${name}: "${k}" (${from})`);
      bad++;
      continue;
    }
    const a = ph(k);
    for (const p of ph(v)) if (!a.has(p) && p !== 'n') {
      console.log(`placeholder ${name}: {${p}} not in "${k}"`);
      bad++;
    }
  }
}
// every research (name + text) in the data tables of every language
for (const [name, data] of [['en', DATA_EN], ['ru', DATA_RU], ['tr', DATA_TR]] as const) {
  for (const id of Object.keys(ALL_TECHS)) {
    const row = data.techs[id];
    if (!row || !row[0] || !row[1]) {
      console.log(`missing ${name} tech: ${id}`);
      bad++;
    }
  }
}
console.log(bad ? `${bad} problems` : `all ${keys.size} texts and ${Object.keys(ALL_TECHS).length} techs translated in en, ru, tr`);
process.exit(bad ? 1 : 0);
