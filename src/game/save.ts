import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { GameState, Order } from './types';

/**
 * The offline game (vs computer or on one phone) is kept on the phone, so leaving the
 * screen or closing the app never loses it. One save slot; a new game replaces it.
 */
export interface LocalSave {
  v: 1;
  mode: 'ai' | 'hotseat';
  game: GameState;
  /** whose turn it is on this phone */
  me: string;
  /** orders planned this round, not yet sent */
  orders: Order[];
  /** hotseat: orders of the players who already finished this round */
  pending: Record<string, Order[]>;
  savedAt: number;
}

const NAME = 'tengri-save.json';
const WEB_KEY = 'tengri_save';

function file() {
  return new File(Paths.document, NAME);
}

export async function saveLocal(s: Omit<LocalSave, 'v' | 'savedAt'>) {
  const text = JSON.stringify({ ...s, v: 1, savedAt: Date.now() });
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(WEB_KEY, text);
    else await file().write(text);
  } catch {
    // no space or no file module: the game goes on unsaved
  }
}

export async function loadLocal(): Promise<LocalSave | null> {
  try {
    let text: string | null | undefined;
    if (Platform.OS === 'web') text = globalThis.localStorage?.getItem(WEB_KEY);
    else {
      const f = file();
      text = f.exists ? await f.text() : null;
    }
    if (!text) return null;
    const s = JSON.parse(text) as LocalSave;
    return s.v === 1 && s.game && !s.game.over ? s : null;
  } catch {
    return null;
  }
}

export async function clearLocal() {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(WEB_KEY);
    else {
      const f = file();
      if (f.exists) f.delete();
    }
  } catch {
    // nothing to clear
  }
}
