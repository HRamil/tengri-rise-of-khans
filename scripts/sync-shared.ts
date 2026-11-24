// shared/ is the one source of the game tables (civs, techs, units, buildings, rulers, texts).
// Godot can only read files inside its own project, so a copy lives in godot/shared/.
//   npx tsx scripts/sync-shared.ts          copy shared/ → godot/shared/
//   npx tsx scripts/sync-shared.ts --check  fail if the copy is out of date (run before commits / in CI)
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..');
const from = path.join(root, 'shared');
const to = path.join(root, 'godot', 'shared');
const check = process.argv.includes('--check');

const files = (d: string, base = d): string[] =>
  fs.readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    return fs.statSync(p).isDirectory() ? files(p, base) : [path.relative(base, p)];
  });

let stale = 0;
const want = new Set(files(from));
for (const f of want) {
  const a = fs.readFileSync(path.join(from, f));
  const dst = path.join(to, f);
  const same = fs.existsSync(dst) && fs.readFileSync(dst).equals(a);
  if (same) continue;
  stale++;
  if (check) console.log(`out of date: godot/shared/${f}`);
  else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, a);
  }
}
if (fs.existsSync(to)) for (const f of files(to)) if (!want.has(f) && !f.endsWith('.import')) {
  stale++;
  if (check) console.log(`extra: godot/shared/${f}`);
  else fs.rmSync(path.join(to, f));
}
if (check && stale) {
  console.log('run: npx tsx scripts/sync-shared.ts');
  process.exit(1);
}
console.log(check ? 'godot/shared is up to date' : `synced ${want.size} files (${stale} changed)`);
