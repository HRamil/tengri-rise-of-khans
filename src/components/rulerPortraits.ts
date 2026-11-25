import type { ImageSourcePropType } from 'react-native';

import { CIVS } from '@/game/civs';
import { RULERS, validRuler } from '@/game/rulers';
import type { CivId } from '@/game/types';
import portraitsJson from '../../shared/ruler_portraits.json';

/**
 * Painted portraits of single rulers (3D figure renders from Drive "Tengri-main/krallar").
 * shared/ruler_portraits.json says which file belongs to which ruler, by the ruler's
 * Azerbaijani name, so the list keeps working when the rulers are reordered.
 */
const FILES: Record<string, ImageSourcePropType> = {
  afshar__nadir: require('../../assets/portraits/rulers/afshar__nadir.webp'),
  greatHuns__mete: require('../../assets/portraits/rulers/greatHuns__mete.webp'),
  macedon__iskender: require('../../assets/portraits/rulers/macedon__iskender.webp'),
  mali__musa: require('../../assets/portraits/rulers/mali__musa.webp'),
  massagetae__tomris: require('../../assets/portraits/rulers/massagetae__tomris.webp'),
  mongols__chingiz: require('../../assets/portraits/rulers/mongols__chingiz.webp'),
  ottoman__suleyman: require('../../assets/portraits/rulers/ottoman__suleyman.webp'),
  safavid__abbas: require('../../assets/portraits/rulers/safavid__abbas.webp'),
};

const BY_CIV = portraitsJson as Partial<Record<CivId, { file: string; names: string[] }[]>>;

/** The painted portrait of the ruler who leads (missing ruler = the state's default king), if there is one */
export function rulerPhoto(civ: CivId, ruler?: number): ImageSourcePropType | undefined {
  const list = BY_CIV[civ];
  if (!list) return undefined;
  const r = validRuler(ruler);
  const name = r !== undefined ? RULERS[civ]?.az[r] : CIVS[civ]?.king;
  if (!name) return undefined;
  const hit = list.find((p) => p.names.includes(name));
  return hit ? FILES[hit.file] : undefined;
}
