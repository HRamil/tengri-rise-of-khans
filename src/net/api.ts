/**
 * Client for the Tengri online server (see /server). The server address,
 * the account token and the player's name are kept on the device.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { CompactFrame } from '@/game/view';
import type { CivId, GameState, Order } from '@/game/types';
import { t } from '@/i18n';

/** The game's own server; players can still point the app elsewhere */
/** The game's server, behind the ocaq.net HTTPS proxy (the proxy strips /ramilisaugur) */
export const DEFAULT_SERVER = 'https://api.ocaq.net/ramilisaugur';
/** addresses saved by earlier test builds, replaced by DEFAULT_SERVER */
const OLD_SERVERS = ['http://217.76.62.247:1313', 'https://api.ocaq.net'];

const KEYS = { server: 'tengri_server', token: 'tengri_token', name: 'tengri_name' } as const;

export async function getItem(k: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(k) ?? null;
    return await SecureStore.getItemAsync(k);
  } catch {
    return null;
  }
}

export async function setItem(k: string, v: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (v === null) globalThis.localStorage?.removeItem(k);
      else globalThis.localStorage?.setItem(k, v);
      return;
    }
    if (v === null) await SecureStore.deleteItemAsync(k);
    else await SecureStore.setItemAsync(k, v);
  } catch {
    // storage is a convenience: the app still works for this session
  }
}

export interface Session {
  server: string;
  token: string | null;
  name: string | null;
}

async function savedServer() {
  const v = await getItem(KEYS.server);
  return !v || OLD_SERVERS.includes(v) ? DEFAULT_SERVER : v;
}

export async function loadSession(): Promise<Session> {
  return {
    server: await savedServer(),
    token: await getItem(KEYS.token),
    name: await getItem(KEYS.name),
  };
}

export async function saveServer(url: string) {
  await setItem(KEYS.server, url.trim().replace(/\/+$/, ''));
}

export async function logout() {
  await setItem(KEYS.token, null);
  await setItem(KEYS.name, null);
}

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status (401 = not logged in) */
    public status?: number,
  ) {
    super(message);
  }
}

/** fetch that gives up after `ms` instead of spinning forever when the server is unreachable */
async function fetchT(url: string, init: RequestInit = {}, ms = 20000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const s = await loadSession();
  if (!s.server) throw new ApiError(t('Əvvəl server ünvanını yaz'));
  let res: Response;
  try {
    res = await fetchT(s.server + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(s.token ? { Authorization: `Bearer ${s.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(t('Serverə qoşulmaq olmadı. İnterneti yoxla və bir az sonra yenidən cəhd et.'));
  }
  const json = await res.json().catch(() => ({}));
  // the server answers in Azerbaijani; show it in the chosen language
  if (!res.ok) throw new ApiError(t((json as { error?: string }).error ?? 'Server xətası ({n})', { n: res.status }), res.status);
  return json as T;
}

/**
 * Is the saved login still valid? 'ok' / 'invalid' (server rejected it, so it is
 * cleared) / 'offline' (no answer: offline modes still work with the saved login).
 */
export async function checkLogin(): Promise<'ok' | 'invalid' | 'offline' | 'none'> {
  const s = await loadSession();
  if (!s.token) return 'none';
  try {
    const r = await fetchT(s.server + '/api/me', { headers: { Authorization: `Bearer ${s.token}` } });
    if (r.status === 401) {
      await logout();
      return 'invalid';
    }
    return r.ok ? 'ok' : 'offline';
  } catch {
    return 'offline';
  }
}

/** Is the server up, and does it log in with e-mail codes? */
export async function checkServer(url: string): Promise<{ ok: boolean; emailAuth: boolean }> {
  try {
    const r = await fetchT(url.trim().replace(/\/+$/, '') + '/api/health', {}, 8000);
    const j = await r.json();
    return { ok: !!j.ok, emailAuth: !!j.emailAuth };
  } catch {
    return { ok: false, emailAuth: false };
  }
}

type SessionReply = { token: string; user: { id: string; name: string } };
async function remember(r: SessionReply) {
  await setItem(KEYS.token, r.token);
  await setItem(KEYS.name, r.user.name);
  return r.user;
}

/** Sign-up step 1: the server checks the details and mails a 6-digit code */
export function startSignup(username: string, email: string, password: string) {
  return call<{ ok: true; devCode?: string }>('POST', '/api/auth/register', { username, email, password });
}
/** Sign-up step 2: the code creates the account and logs in */
export async function finishSignup(email: string, code: string) {
  return remember(await call<SessionReply>('POST', '/api/auth/register/verify', { email, code }));
}
/** Login with username or e-mail + password */
export async function login(loginName: string, password: string) {
  return remember(await call<SessionReply>('POST', '/api/auth/login', { login: loginName, password }));
}
/** Forgotten password: mail a code, then set a new password with it */
export function startReset(email: string) {
  return call<{ ok: true; devCode?: string }>('POST', '/api/auth/reset', { email });
}
export async function finishReset(email: string, code: string, password: string) {
  return remember(await call<SessionReply>('POST', '/api/auth/reset/verify', { email, code, password }));
}

export interface GameSummary {
  id: string;
  code: string;
  status: 'lobby' | 'playing' | 'over';
  settings: { sizeId: string; aiCount: number; maxHumans: number; turnSeconds: number; mapType?: string; winMode?: string; scoreLimit?: number; difficulty?: string; teamSize?: number };
  seats: { name: string; civId: CivId; isYou: boolean; team?: number; ruler?: number }[];
  /** team mode: number of alliances (0 = no teams) */
  teams?: number;
  round?: number;
  maxRounds?: number;
  yourTurn: boolean;
  deadline?: number;
  hostId: string;
}

export interface StateResponse {
  me: string;
  view: GameState;
  status: 'playing' | 'over';
  submitted: boolean;
  waitingFor: string[];
  deadline?: number;
  /** people who seem to have left: their seat can be handed to the computer (missing on older servers) */
  away?: string[];
  /** you created this game */
  host?: boolean;
  replay?: { round: number; frames: CompactFrame[]; before: GameState };
}

/** WebSocket note: the computer now plays for someone (bot) or they took their empire back */
export interface BotNote {
  type: 'bot';
  id: string;
  playerId: string;
  name: string;
  bot: boolean;
  by: string;
}

export interface Friend {
  id: string;
  name: string;
  online: boolean;
  lastSeen?: number;
}
export interface Invite {
  gameId: string;
  code: string;
  from: string;
  at: number;
  seats: number;
  maxHumans: number;
}
export interface FriendsReply {
  friends: Friend[];
  incoming: Friend[];
  outgoing: Friend[];
  invites: Invite[];
}
export interface Me {
  id: string;
  name: string;
  email?: string;
  createdAt?: number;
  stats?: { played: number; won: number; playing: number; friends: number };
}

export const api = {
  me: () => call<Me>('GET', '/api/me'),
  friends: () => call<FriendsReply>('GET', '/api/friends'),
  addFriend: (name: string) => call<{ ok: true }>('POST', '/api/friends/request', { name }),
  acceptFriend: (id: string) => call<{ ok: true }>('POST', '/api/friends/accept', { id }),
  removeFriend: (id: string) => call<{ ok: true }>('POST', '/api/friends/remove', { id }),
  invite: (gameId: string, friendId: string) => call<{ ok: true }>('POST', `/api/games/${gameId}/invite`, { friendId }),
  dismissInvite: (gameId: string) => call<{ ok: true }>('POST', '/api/invites/dismiss', { gameId }),
  deleteAccount: (password: string) => call<{ ok: true }>('POST', '/api/me/delete', { password }),
  createGame: (b: { civId: CivId; ruler?: number; sizeId: string; aiCount: number; maxHumans: number; turnSeconds: number; mapType?: string; winMode?: string; scoreLimit?: number; difficulty?: string; teamSize?: number }) =>
    call<GameSummary>('POST', '/api/games', b),
  joinGame: (code: string, civId: CivId, ruler?: number) => call<GameSummary>('POST', '/api/games/join', { code, civId, ruler }),
  myGames: () => call<GameSummary[]>('GET', '/api/games'),
  game: (id: string) => call<GameSummary>('GET', `/api/games/${id}`),
  start: (id: string) => call<GameSummary>('POST', `/api/games/${id}/start`),
  /** team mode lobby: join an alliance, or null to be dealt in at random */
  setTeam: (id: string, team: number | null) => call<GameSummary>('POST', `/api/games/${id}/team`, { team }),
  state: (id: string, since?: number) => call<StateResponse>('GET', `/api/games/${id}/state${since ? `?since=${since}` : ''}`),
  sendOrders: (id: string, round: number, orders: Order[]) => call<{ ok: true; round: number }>('POST', `/api/games/${id}/orders`, { round, orders }),
  /** take back orders already sent this round (the round is not played yet) */
  withdrawOrders: (id: string, round: number) => call<{ ok: true; orders: Order[] }>('POST', `/api/games/${id}/orders/withdraw`, { round }),
  /** a player left: the computer plays their empire */
  replaceWithBot: (id: string, playerId: string) => call<{ ok: true }>('POST', `/api/games/${id}/replace-with-bot`, { playerId }),
  /** back in the game: take your empire back from the computer */
  takeBack: (id: string) => call<{ ok: true }>('POST', `/api/games/${id}/take-back`),
};

/** Live "something changed" pings; reconnects by itself. Returns a stop function. */
export function subscribe(onGame: (id: string) => void, onFriends?: () => void, onBot?: (n: BotNote) => void): () => void {
  let ws: WebSocket | null = null;
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | null = null;
  const connect = async () => {
    const s = await loadSession();
    if (stopped || !s.server || !s.token) return;
    ws = new WebSocket(`${s.server.replace(/^http/, 'ws')}/ws?token=${encodeURIComponent(s.token)}`);
    ws.onmessage = (m) => {
      try {
        const d = JSON.parse(String(m.data));
        if (d.type === 'game') onGame(d.id);
        if (d.type === 'friends') onFriends?.();
        if (d.type === 'bot') onBot?.(d as BotNote);
      } catch {
        // ignore malformed pings
      }
    };
    ws.onclose = () => {
      if (!stopped) retry = setTimeout(connect, 3000);
    };
  };
  connect();
  return () => {
    stopped = true;
    if (retry) clearTimeout(retry);
    ws?.close();
  };
}

/** Labels are Azerbaijani; screens show them through t() */
export const TURN_TIMES: { seconds: number; label: string }[] = [
  { seconds: 60, label: '1 dəq' },
  { seconds: 180, label: '3 dəq' },
  { seconds: 600, label: '10 dəq' },
  { seconds: 86400, label: '24 saat' },
  { seconds: 0, label: 'Limitsiz' },
];
