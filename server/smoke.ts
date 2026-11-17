// End-to-end check: two players create/join/start a game and play a few rounds.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3999;
const base = `http://127.0.0.1:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tengri-'));
const srv = spawn('npx', ['tsx', 'index.ts'], { env: { ...process.env, PORT: String(PORT), DATA_DIR: dir, DEV_SHOW_CODE: '1' }, stdio: 'inherit' });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(method: string, p: string, token?: string, body?: unknown) {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(`${method} ${p}: ${JSON.stringify(j)}`);
  return j;
}

try {
  for (let i = 0; i < 40; i++) { try { await fetch(base + '/api/health'); break; } catch { await sleep(250); } }
  const login = async (email: string, name: string) => {
    const st = await call('POST', '/api/auth/start', undefined, { email });
    let wrong = '';
    try { await call('POST', '/api/auth/verify', undefined, { email, code: '000000', name }); } catch (e) { wrong = String(e); }
    if (!wrong.includes('Kod səhvdir')) throw new Error('wrong code accepted');
    return call('POST', '/api/auth/verify', undefined, { email, code: st.devCode, name });
  };
  // no way in without an e-mail code
  let noReg = '';
  try { await call('POST', '/api/register', undefined, { name: 'Fırıldaq' }); } catch (e) { noReg = String(e); }
  let noTok = '';
  try { await call('GET', '/api/games', 'fake-token'); } catch (e) { noTok = String(e); }
  let noName = '';
  try {
    const st = await call('POST', '/api/auth/start', undefined, { email: 'adsiz@example.com' });
    await call('POST', '/api/auth/verify', undefined, { email: 'adsiz@example.com', code: st.devCode, name: '' });
  } catch (e) { noName = String(e); }
  console.log('name-only signup blocked:', !!noReg, '| fake token rejected:', noTok.includes('Qeydiyyat'), '| new account needs a name:', noName.includes('Ad'));
  if (!noReg || !noTok.includes('Qeydiyyat') || !noName.includes('Ad')) throw new Error('registration gate broken');
  const a = await login('ramil@example.com', 'Ramil');
  const b = await login('dost@example.com', 'Dost');
  const again = await login('ramil@example.com', 'ignored');
  console.log('same account on second login:', again.user.id === a.user.id, again.user.name);
  const g = await call('POST', '/api/games', a.token, { civId: 'ottoman', sizeId: 'small', aiCount: 1, maxHumans: 2, turnSeconds: 0 });
  console.log('code', g.code);
  let err = '';
  try { await call('POST', '/api/games/join', b.token, { code: g.code, civId: 'ottoman' }); } catch (e) { err = String(e); }
  console.log('same civ rejected:', err.includes('artıq seçilib'));
  await call('POST', '/api/games/join', b.token, { code: g.code, civId: 'safavid' });
  await call('POST', `/api/games/${g.id}/start`, a.token);
  for (let round = 1; round <= 4; round++) {
    const sa = await call('GET', `/api/games/${g.id}/state`, a.token);
    const sb = await call('GET', `/api/games/${g.id}/state`, b.token);
    if (sa.view.round !== round) throw new Error('round mismatch ' + sa.view.round);
    // fog: player A must not see B's resources
    const pb = sa.view.players.find((p: { id: string }) => p.id === sb.me);
    if (pb.resources.food !== 0) throw new Error('rival resources leaked');
    const king = Object.values(sa.view.units).find((u: any) => u.owner === sa.me && u.type === 'king') as any;
    await call('POST', `/api/games/${g.id}/orders`, a.token, { round, orders: round === 1 ? [{ kind: 'trainVillager', cityId: Object.values(sa.view.cities).find((c: any) => c.owner === sa.me)!['id'] }] : [] });
    const mid = await call('GET', `/api/games/${g.id}/state`, a.token);
    console.log(`round ${round}: A submitted=${mid.submitted}, waiting for`, mid.waitingFor, 'king at', king?.x, king?.y);
    await call('POST', `/api/games/${g.id}/orders`, b.token, { round, orders: [] });
    const after = await call('GET', `/api/games/${g.id}/state?since=${round}`, a.token);
    console.log(`  -> now round ${after.view.round}, replay frames ${after.replay?.frames.length}, villagers ${after.view.players.find((p: any) => p.id === after.me).villagers}`);
  }
  const list = await call('GET', '/api/games', b.token);
  console.log('B games', list.length, list[0].status, 'yourTurn', list[0].yourTurn);
  console.log('SMOKE OK');
} catch (e) {
  console.error('SMOKE FAILED', e);
  process.exitCode = 1;
} finally {
  srv.kill();
}
