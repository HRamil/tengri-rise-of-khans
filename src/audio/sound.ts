import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';

import { CAVALRY, isNaval } from '@/game/rules';
import type { UnitType } from '@/game/types';
import { getLang, type Lang } from '@/i18n';
import { getItem, setItem } from '@/net/api';

/**
 * Battle sounds and the soldiers' "ready for orders".
 * Effects are short mp3s made by scripts/make-sounds.py. The voice uses the phone's own
 * speech engine in the chosen language, so it needs no recordings.
 */
const FILES = {
  sword1: require('../../assets/sounds/sword1.mp3'),
  sword2: require('../../assets/sounds/sword2.mp3'),
  arrow1: require('../../assets/sounds/arrow1.mp3'),
  arrow2: require('../../assets/sounds/arrow2.mp3'),
  horse: require('../../assets/sounds/horse.mp3'),
  catapult: require('../../assets/sounds/catapult.mp3'),
  elephant: require('../../assets/sounds/elephant.mp3'),
  naval: require('../../assets/sounds/naval.mp3'),
  anchor: require('../../assets/sounds/anchor.mp3'),
} as const;
type Sfx = keyof typeof FILES;

const KEYS = { sfx: 'tengri_sfx', voice: 'tengri_voice' } as const;
const settings = { sfx: true, voice: true };
const players: Partial<Record<Sfx, AudioPlayer>> = {};
let ready = false;

export async function initSound() {
  if (ready) return;
  ready = true;
  settings.sfx = (await getItem(KEYS.sfx)) !== '0';
  settings.voice = (await getItem(KEYS.voice)) !== '0';
  changed();
  // effects mix with the player's music and respect the silent switch
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  loadVoices();
}

export type SoundSettings = { sfx: boolean; voice: boolean };
/** Screens showing the switches (Profile, the in-game settings): all follow the same values */
const listeners = new Set<() => void>();
/** the value screens read; replaced (never changed in place) so React sees each change */
let snapshot: SoundSettings = { ...settings };
function changed() {
  snapshot = { ...settings };
  for (const l of listeners) l();
}

export function soundSettings(): SoundSettings {
  return { ...settings };
}

/** Takes effect at once, is saved on the phone and shows up on every screen with these switches */
export async function setSoundSetting(k: 'sfx' | 'voice', on: boolean) {
  settings[k] = on;
  if (!on && k === 'voice') Speech.stop();
  changed();
  await setItem(KEYS[k], on ? '1' : '0');
}

/** Everything off (or back on) with one switch */
export async function setAllSound(on: boolean) {
  await Promise.all([setSoundSetting('sfx', on), setSoundSetting('voice', on)]);
}

/** The current switches, kept up to date when they change anywhere */
export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => snapshot,
  );
}

function play(name: Sfx, volume = 1) {
  if (!settings.sfx) return;
  try {
    let p = players[name];
    if (!p) p = players[name] = createAudioPlayer(FILES[name]);
    p.volume = volume;
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // a missing audio module (old build) must never break the game
  }
}

/** The fighting sound for a unit: blades, hooves, a trumpeting elephant, arrows, cannon at sea or the siege engine */
export function attackSound(type: UnitType, range: number, volume = 1) {
  if (type === 'catapult') return play('catapult', volume);
  if (isNaval(type)) return play('naval', volume);
  if (type === 'elephant') return play('elephant', volume);
  if (range >= 2) return play(Math.random() < 0.5 ? 'arrow1' : 'arrow2', volume);
  if (CAVALRY.includes(type)) return play('horse', volume);
  play(Math.random() < 0.5 ? 'sword1' : 'sword2', volume);
}

/** A ship drops anchor (on a pearl bed) */
export function anchorSound() {
  play('anchor', 0.9);
}

// ---------- "Əmrə hazırıq!" ----------

const READY: Record<Lang, { text: string; lang: string }> = {
  az: { text: 'Əmrə hazırıq!', lang: 'az-AZ' },
  tr: { text: 'Emrinize hazırız!', lang: 'tr-TR' },
  en: { text: 'Ready for orders!', lang: 'en-GB' },
  ru: { text: 'Готовы к приказу!', lang: 'ru-RU' },
};
/** Phones rarely have an Azerbaijani voice: a Turkish voice reads it closely enough */
const AZ_FALLBACK = { text: 'Emre hazırık!', lang: 'tr-TR' };

let voices: { identifier: string; language: string; quality: string }[] = [];
async function loadVoices() {
  try {
    voices = (await Speech.getAvailableVoicesAsync()).map((v) => ({ identifier: v.identifier, language: v.language, quality: String(v.quality) }));
  } catch {
    voices = [];
  }
}

function voiceFor(lang: string) {
  const base = lang.slice(0, 2).toLowerCase();
  const same = voices.filter((v) => v.language.replace('_', '-').toLowerCase().startsWith(base));
  return same.find((v) => /enhanced/i.test(v.quality)) ?? same[0];
}

let lastVoice = 0;
/** A soldier answers when you pick him (not more often than every 1.2 s) */
export function sayReady() {
  if (!settings.voice) return;
  const now = Date.now();
  if (now - lastVoice < 1200) return;
  lastVoice = now;
  let line = READY[getLang()];
  if (getLang() === 'az' && voices.length && !voiceFor('az')) line = AZ_FALLBACK;
  const v = voiceFor(line.lang);
  try {
    Speech.stop();
    Speech.speak(line.text, { language: line.lang, voice: v?.identifier, pitch: 0.82, rate: 1.0 });
  } catch {
    // no speech engine: stay quiet
  }
}
