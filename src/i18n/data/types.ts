import type { BuildingType, CivId, UnitType } from '@/game/types';
import type { Branch } from '@/game/techs';

/** name, short, title, ruler, ship, 3 strengths, weakness, 3 levels × (title, hero, text) */
export type CivRow = [
  string, string, string, string, string,
  string, string, string, string,
  string, string, string,
  string, string, string,
  string, string, string,
];

export interface DataTable {
  civs: Record<CivId, CivRow>;
  /** tech id -> [name, text] */
  techs: Record<string, [string, string]>;
  units: Record<UnitType | 'villager', string>;
  buildings: Record<BuildingType, string>;
  branches: Record<Branch, string>;
}
