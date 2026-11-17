/**
 * Tengri: Rise of Khans — online server.
 *
 * - REST API for accounts, lobbies and orders, WebSocket for "something changed" pings
 * - the game engine from ../src/game runs here: the server is the only one who
 *   resolves turns, and every player only receives what their fog of war allows
 * - games and users are kept in memory and saved as JSON files in DATA_DIR
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

import express, { type NextFunction, type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import { WebSocket, WebSocketServer } from 'ws';

import { planAI } from '../src/game/ai';
import { CIV_LIST, CIVS } from '../src/game/civs';
import { MAP_SIZES, newGame } from '../src/game/mapgen';
import { resolveRound, type Frame } from '../src/game/turn';
import type { CivId, GameState, Order } from '../src/game/types';
import { compactFrames, viewFor } from '../src/game/view';

// Load server/.env when running without Docker (Docker passes it via env_file).
// Values already set in the environment win.
for (const file of [path.join(process.cwd(), '.env'), path.join(process.cwd(), 'server', '.env')]) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  break;
}

const PORT = Number(process.env.PORT ?? 1313);
const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), 'data');
fs.mkdirSync(path.join(DATA_DIR, 'games'), { recursive: true });

// ---------- e-mail (verification codes) ----------
// Credentials come only from the environment (server/.env), never from the repository.
const SMTP = {
  host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT ?? 465),
  user: process.env.SMTP_USER ?? '',
  pass: (process.env.SMTP_PASS ?? '').replace(/\s+/g, ''), // Gmail shows app passwords with spaces
  from: process.env.MAIL_FROM ?? process.env.SMTP_USER ?? '',
};
const EMAIL_AUTH = !!(SMTP.user && SMTP.pass);
/** Only for local tests: return the code in the API response instead of mailing it */
const DEV_SHOW_CODE = process.env.DEV_SHOW_CODE === '1';
const mailer = EMAIL_AUTH
  ? nodemailer.createTransport({ host: SMTP.host, port: SMTP.port, secure: SMTP.port === 465, auth: { user: SMTP.user, pass: SMTP.pass } })
  : null;

interface PendingCode {
  hash: string;
  expires: number;
  sentAt: number;
  tries: number;
}
const codes = new Map<string, PendingCode>(); // email -> code
const hashCode = (email: string, code: string) => crypto.createHash('sha256').update(`${email}:${code}`).digest('hex');
const normEmail = (e: unknown) => String(e ?? '').trim().toLowerCase();
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;

// ---------- data ----------

interface User {
  id: string;
  name: string;
  token: string;
  createdAt: number;
  email?: string;
}

interface Seat {
  userId: string;
  name: string;
  civId: CivId;
}

interface Game {
  id: string;
  code: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'over';
  createdAt: number;
  settings: { sizeId: string; aiCount: number; maxHumans: number; turnSeconds: number };
  seats: Seat[];
  state?: GameState;
  /** orders submitted for the current round, by player id */
  orders: Record<string, Order[]>;
  deadline?: number;
  /** frames of the last resolved round, for replays */
  lastFrames?: Frame[];
  lastRound?: number;
}

const users = new Map<string, User>();
const byToken = new Map<string, User>();
const games = new Map<string, Game>();
const byEmail = new Map<string, User>();

const USERS_FILE = path.join(DATA_DIR, 'users.json');

function load() {
  if (fs.existsSync(USERS_FILE)) {
    for (const u of JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')) as User[]) {
      users.set(u.id, u);
      byToken.set(u.token, u);
      if (u.email) byEmail.set(u.email, u);
    }
  }
  for (const f of fs.readdirSync(path.join(DATA_DIR, 'games'))) {
    if (!f.endsWith('.json')) continue;
    const g = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'games', f), 'utf8')) as Game;
    games.set(g.id, g);
  }
  console.log(`loaded ${users.size} users, ${games.size} games`);
}

function saveUsers() {
  fs.writeFileSync(USERS_FILE, JSON.stringify([...users.values()]));
}

function saveGame(g: Game) {
  fs.writeFileSync(path.join(DATA_DIR, 'games', `${g.id}.json`), JSON.stringify(g));
}

const newId = () => crypto.randomBytes(9).toString('base64url');
const newCode = () => {
  let c: string;
  do c = String(crypto.randomInt(100000, 1000000));
  while ([...games.values()].some((g) => g.code === c && g.status === 'lobby'));
  return c;
};

// ---------- pings over WebSocket ----------

const sockets = new Map<string, Set<WebSocket>>(); // userId -> sockets

function ping(g: Game) {
  const msg = JSON.stringify({ type: 'game', id: g.id });
  for (const s of g.seats) for (const ws of sockets.get(s.userId) ?? []) if (ws.readyState === WebSocket.OPEN) ws.send(msg);
}

// ---------- game logic ----------

function pidOf(g: Game, userId: string): string | undefined {
  const i = g.seats.findIndex((s) => s.userId === userId);
  return i >= 0 ? `p${i}` : undefined;
}

function startGame(g: Game) {
  const size = MAP_SIZES.find((m) => m.id === g.settings.sizeId) ?? MAP_SIZES[1];
  const taken = new Set(g.seats.map((s) => s.civId));
  const aiCivs = CIV_LIST.filter((c) => !taken.has(c.id))
    .sort(() => Math.random() - 0.5)
    .slice(0, g.settings.aiCount);
  g.state = newGame({
    size: size.size,
    players: [
      ...g.seats.map((s) => ({ civId: s.civId, isAI: false, name: s.name })),
      ...aiCivs.map((c) => ({ civId: c.id, isAI: true })),
    ],
  });
  g.status = 'playing';
  g.orders = {};
  armDeadline(g);
}

/** Humans who still have to send orders this round */
function waitingFor(g: Game): string[] {
  const s = g.state!;
  return s.players.filter((p) => !p.isAI && p.alive && p.rebellion === 0 && !(p.id in g.orders)).map((p) => p.id);
}

function armDeadline(g: Game) {
  g.deadline = g.settings.turnSeconds > 0 ? Date.now() + g.settings.turnSeconds * 1000 : undefined;
}

function resolve(g: Game) {
  const s = g.state!;
  const all: Record<string, Order[]> = {};
  for (const p of s.players) {
    if (!p.alive) continue;
    all[p.id] = p.isAI ? planAI(s, p.id) : (g.orders[p.id] ?? []);
  }
  const frames: Frame[] = [{ state: s, events: 0 }];
  g.state = resolveRound(s, all, frames);
  g.lastFrames = frames;
  g.lastRound = s.round;
  g.orders = {};
  if (g.state.over) {
    g.status = 'over';
    g.deadline = undefined;
  } else armDeadline(g);
  saveGame(g);
  ping(g);
  // every human is in rebellion (or gone): nobody can send orders, keep the game moving
  if (g.status === 'playing' && waitingFor(g).length === 0) setTimeout(() => maybeResolve(g), 1500);
}

function maybeResolve(g: Game) {
  if (g.status !== 'playing' || !g.state) return;
  if (waitingFor(g).length === 0 || (g.deadline && Date.now() >= g.deadline)) resolve(g);
}

// turn timers
setInterval(() => {
  for (const g of games.values()) if (g.status === 'playing' && g.deadline && Date.now() >= g.deadline) resolve(g);
}, 2000);

function summary(g: Game, userId?: string) {
  return {
    id: g.id,
    code: g.code,
    status: g.status,
    hostId: g.hostId,
    settings: g.settings,
    seats: g.seats.map((s) => ({ name: s.name, civId: s.civId, isYou: s.userId === userId })),
    round: g.state?.round,
    maxRounds: g.state?.maxRounds,
    yourTurn: !!(g.state && userId && g.status === 'playing' && waitingFor(g).includes(pidOf(g, userId) ?? '')),
    deadline: g.deadline,
  };
}

// ---------- HTTP ----------

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return void res.sendStatus(204);
  next();
});

type AuthedRequest = Request & { user: User };

function auth(req: Request, res: Response, next: NextFunction) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const u = byToken.get(token);
  if (!u) return void res.status(401).json({ error: 'Giriş lazımdır' });
  (req as AuthedRequest).user = u;
  next();
}

const bad = (res: Response, msg: string, code = 400) => void res.status(code).json({ error: msg });

app.get('/api/health', (_req, res) => void res.json({ ok: true, name: 'Tengri: Rise of Khans', games: games.size, emailAuth: EMAIL_AUTH || DEV_SHOW_CODE }));

// Step 1: send a 6-digit code to the e-mail address
app.post('/api/auth/start', async (req, res) => {
  const email = normEmail(req.body?.email);
  if (!validEmail(email)) return bad(res, 'E-poçt ünvanı düzgün deyil');
  if (!EMAIL_AUTH && !DEV_SHOW_CODE) return bad(res, 'Serverdə e-poçt qurulmayıb (SMTP_USER / SMTP_PASS)', 503);
  const old = codes.get(email);
  if (old && Date.now() - old.sentAt < 60_000) return bad(res, 'Kod artıq göndərilib, 1 dəqiqə sonra yenidən yoxla', 429);
  const code = String(crypto.randomInt(100000, 1000000));
  codes.set(email, { hash: hashCode(email, code), expires: Date.now() + 10 * 60_000, sentAt: Date.now(), tries: 0 });
  if (DEV_SHOW_CODE) return void res.json({ ok: true, isNew: !byEmail.has(email), devCode: code });
  try {
    await mailer!.sendMail({
      from: `"Tengri: Rise of Khans" <${SMTP.from}>`,
      to: email,
      subject: `Tengri təsdiq kodu: ${code}`,
      text: `Salam!\n\nTengri: Rise of Khans oyununa giriş kodun: ${code}\n\nKod 10 dəqiqə etibarlıdır. Bu kodu sən istəməmisənsə, məktubu sadəcə sil.`,
      html: `<div style="font-family:sans-serif;max-width:420px;margin:auto;text-align:center">
        <h2 style="color:#b8860b">🐺 Tengri: Rise of Khans</h2>
        <p>Giriş kodun:</p>
        <p style="font-size:36px;font-weight:900;letter-spacing:8px">${code}</p>
        <p style="color:#777">Kod 10 dəqiqə etibarlıdır. Bu kodu sən istəməmisənsə, məktubu sadəcə sil.</p></div>`,
    });
    res.json({ ok: true, isNew: !byEmail.has(email) });
  } catch (e) {
    codes.delete(email);
    console.error('mail error', e);
    bad(res, 'Məktub göndərilmədi — serverin e-poçt ayarlarını yoxla', 502);
  }
});

// Step 2: check the code; a new address also gives a name. Returns the login token.
app.post('/api/auth/verify', (req, res) => {
  const email = normEmail(req.body?.email);
  const code = String(req.body?.code ?? '').trim();
  const p = codes.get(email);
  if (!p || Date.now() > p.expires) return bad(res, 'Kodun vaxtı bitib, yenisini istə');
  if (++p.tries > 5) {
    codes.delete(email);
    return bad(res, 'Çox səhv cəhd oldu, yeni kod istə', 429);
  }
  if (hashCode(email, code) !== p.hash) return bad(res, 'Kod səhvdir');
  let u = byEmail.get(email);
  if (!u) {
    const name = String(req.body?.name ?? '').trim().slice(0, 20);
    if (name.length < 2) return bad(res, 'Ad ən azı 2 hərf olmalıdır');
    u = { id: newId(), name, token: crypto.randomBytes(24).toString('base64url'), createdAt: Date.now(), email };
    users.set(u.id, u);
    byToken.set(u.token, u);
    byEmail.set(email, u);
    saveUsers();
  }
  codes.delete(email);
  res.json({ token: u.token, user: { id: u.id, name: u.name } });
});

// Name-only accounts are allowed only when the server has no e-mail set up
app.post('/api/register', (req, res) => {
  if (EMAIL_AUTH) return bad(res, 'Bu serverdə giriş e-poçt kodu ilədir', 403);
  const name = String(req.body?.name ?? '').trim().slice(0, 20);
  if (name.length < 2) return bad(res, 'Ad ən azı 2 hərf olmalıdır');
  const u: User = { id: newId(), name, token: crypto.randomBytes(24).toString('base64url'), createdAt: Date.now() };
  users.set(u.id, u);
  byToken.set(u.token, u);
  saveUsers();
  res.json({ token: u.token, user: { id: u.id, name: u.name } });
});

app.get('/api/me', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  res.json({ id: u.id, name: u.name });
});

app.post('/api/games', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const { civId, sizeId, aiCount, maxHumans, turnSeconds } = req.body ?? {};
  if (!(civId in CIVS)) return bad(res, 'Xalq tapılmadı');
  const size = MAP_SIZES.find((m) => m.id === sizeId);
  if (!size) return bad(res, 'Xəritə ölçüsü səhvdir');
  const humans = Math.max(2, Math.min(8, Number(maxHumans) || 2));
  const ai = Math.max(0, Math.min(size.maxRivals + 1 - humans, Number(aiCount) || 0));
  const g: Game = {
    id: newId(),
    code: newCode(),
    hostId: u.id,
    status: 'lobby',
    createdAt: Date.now(),
    settings: { sizeId: size.id, aiCount: ai, maxHumans: humans, turnSeconds: Math.max(0, Number(turnSeconds) || 0) },
    seats: [{ userId: u.id, name: u.name, civId }],
    orders: {},
  };
  games.set(g.id, g);
  saveGame(g);
  res.json(summary(g, u.id));
});

app.post('/api/games/join', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const code = String(req.body?.code ?? '').trim();
  const civId = req.body?.civId as CivId;
  const g = [...games.values()].find((x) => x.code === code && x.status === 'lobby');
  if (!g) return bad(res, 'Bu kodla gözləyən oyun tapılmadı', 404);
  if (g.seats.some((s) => s.userId === u.id)) return void res.json(summary(g, u.id));
  if (g.seats.length >= g.settings.maxHumans) return bad(res, 'Oyun doludur');
  if (!(civId in CIVS)) return bad(res, 'Xalq tapılmadı');
  if (g.seats.some((s) => s.civId === civId)) return bad(res, `${CIVS[civId].short} artıq seçilib, başqa xalq seç`);
  g.seats.push({ userId: u.id, name: u.name, civId });
  saveGame(g);
  ping(g);
  res.json(summary(g, u.id));
});

app.get('/api/games', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const mine = [...games.values()]
    .filter((g) => g.seats.some((s) => s.userId === u.id))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30)
    .map((g) => summary(g, u.id));
  res.json(mine);
});

app.get('/api/games/:id', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const g = games.get(String(req.params.id));
  if (!g || !g.seats.some((s) => s.userId === u.id)) return bad(res, 'Oyun tapılmadı', 404);
  res.json(summary(g, u.id));
});

app.post('/api/games/:id/start', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const g = games.get(String(req.params.id));
  if (!g) return bad(res, 'Oyun tapılmadı', 404);
  if (g.hostId !== u.id) return bad(res, 'Oyunu ancaq yaradan başlada bilər', 403);
  if (g.status !== 'lobby') return bad(res, 'Oyun artıq başlayıb');
  if (g.seats.length + g.settings.aiCount < 2) return bad(res, 'Ən azı 2 oyunçu lazımdır');
  startGame(g);
  saveGame(g);
  ping(g);
  res.json(summary(g, u.id));
});

app.get('/api/games/:id/state', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const g = games.get(String(req.params.id));
  const pid = g ? pidOf(g, u.id) : undefined;
  if (!g || !pid) return bad(res, 'Oyun tapılmadı', 404);
  if (!g.state) return bad(res, 'Oyun hələ başlamayıb');
  const sinceRound = Number(req.query.since ?? 0);
  res.json({
    me: pid,
    view: viewFor(g.state, pid),
    status: g.status,
    submitted: pid in g.orders,
    waitingFor: waitingFor(g).map((id) => g.state!.players.find((p) => p.id === id)?.name ?? id),
    deadline: g.deadline,
    // replay of the last round, only if the client hasn't seen it yet
    replay:
      g.lastFrames && g.lastRound && g.lastRound >= sinceRound
        ? { round: g.lastRound, frames: compactFrames(g.lastFrames, pid), before: viewFor(g.lastFrames[0].state, pid) }
        : undefined,
  });
});

app.post('/api/games/:id/orders', auth, (req, res) => {
  const u = (req as AuthedRequest).user;
  const g = games.get(String(req.params.id));
  const pid = g ? pidOf(g, u.id) : undefined;
  if (!g || !pid || !g.state) return bad(res, 'Oyun tapılmadı', 404);
  if (g.status !== 'playing') return bad(res, 'Oyun bitib');
  if (Number(req.body?.round) !== g.state.round) return bad(res, 'Bu tur artıq bitib', 409);
  const orders = Array.isArray(req.body?.orders) ? (req.body.orders as Order[]).slice(0, 300) : [];
  g.orders[pid] = orders;
  saveGame(g);
  maybeResolve(g);
  if (g.status === 'playing' && g.state.round === Number(req.body?.round)) ping(g);
  res.json({ ok: true, round: g.state.round });
});

// ---------- start ----------

load();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (ws, req) => {
  const token = new URL(req.url ?? '', 'http://x').searchParams.get('token') ?? '';
  const u = byToken.get(token);
  if (!u) return ws.close(4001, 'auth');
  if (!sockets.has(u.id)) sockets.set(u.id, new Set());
  sockets.get(u.id)!.add(ws);
  ws.on('close', () => sockets.get(u.id)?.delete(ws));
  ws.send(JSON.stringify({ type: 'hello', name: u.name }));
});
// keep connections alive through proxies
setInterval(() => wss.clients.forEach((c) => c.readyState === WebSocket.OPEN && c.ping()), 25000);

server.listen(PORT, () =>
  console.log(`Tengri server on :${PORT}, data in ${DATA_DIR}, e-mail login: ${EMAIL_AUTH ? SMTP.user : DEV_SHOW_CODE ? 'dev codes' : 'off (name only)'}`),
);
