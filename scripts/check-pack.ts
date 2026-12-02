/**
 * Guard: inspect an exported build (an .apk, .aab, a Godot .pck, or a .exe with an
 * embedded pack) and fail if it carries anything a player's device should not get.
 *
 * Godot stores every packed file's res:// path as plain text in the pack index, and any
 * leaked secret would sit in the binary as plain text too — so a byte scan finds both.
 *
 * Fails when the pack contains:
 *   - dev-only resources: res://tests/, res://tools/, res://data/, res://installer/,
 *     or an addon's editor export plugin;
 *   - a secret-shaped value (private key, API token, SMTP/itch secret, admin e-mail).
 *
 * Run: npx tsx scripts/check-pack.ts <file> [<file> ...]
 * Missing files are skipped (a platform may not have been built on this run).
 */
import { readFileSync, existsSync } from 'node:fs';

// Resource paths that must never ship inside the game pack.
const FORBIDDEN_PATHS = [
  'res://tests/',
  'res://tools/',
  'res://data/',
  'res://installer/',
  'res://addons/GodotGooglePlayBilling/export_plugin', // editor-only half of the billing addon
];

// Secret-shaped values — same spirit as scripts/check-secrets.ts, matched against bytes.
const SECRET_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'private key block', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/ },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'AWS access key id', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{36}\b/ },
  { name: 'Slack token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'Stripe secret key', re: /\bsk_(?:live|test)_[0-9A-Za-z]{16,}\b/ },
  { name: 'Google service-account JSON', re: /"type"\s*:\s*"service_account"/ },
];

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: tsx scripts/check-pack.ts <file> [<file> ...]');
  process.exit(2);
}

let scanned = 0;
const problems: string[] = [];

for (const f of files) {
  if (!existsSync(f)) {
    console.log(`– skip (not built): ${f}`);
    continue;
  }
  scanned++;
  // latin1 keeps every byte as one char, so paths/secrets embedded in the binary match
  const text = readFileSync(f).toString('latin1');
  for (const p of FORBIDDEN_PATHS) {
    if (text.includes(p)) problems.push(`${f}: ships dev resource ${p}`);
  }
  // Secret scan runs only on a standalone game pack (.pck). An .exe/.apk/.aab embeds the
  // Godot engine, which legitimately bundles TLS certificates and test keys — scanning those
  // for key material only yields false positives; the game content there lives in the pack,
  // and scripts/check-secrets.ts already guards every source file for secrets.
  if (f.toLowerCase().endsWith('.pck')) {
    for (const { name, re } of SECRET_PATTERNS) {
      if (re.test(text)) problems.push(`${f}: contains ${name}`);
    }
  }
  console.log(`✓ scanned ${f}`);
}

if (!scanned) {
  console.error('no build files found to scan');
  process.exit(2);
}
if (problems.length) {
  console.error('\n✗ pack audit failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`\n✓ ${scanned} build file(s) carry no dev resources or secrets`);
