import { CIVS } from './civs';
import type { BuildingType, CivId, UnitType } from './types';

export type Branch = 'economy' | 'military' | 'navy' | 'building';

export const BRANCH_NAMES: Record<Branch, string> = {
  economy: 'İqtisadiyyat',
  military: 'Ordu',
  navy: 'Donanma',
  building: 'Tikinti',
};

export interface Tech {
  id: string;
  name: string;
  branch: Branch;
  tier: number;
  requires?: string;
  unlocksUnits?: UnitType[];
  unlocksBuildings?: BuildingType[];
  text: string;
  /** Only for one civ — replaces a common tech in the same slot */
  unique?: boolean;
}

const COMMON: Tech[] = [
  // İqtisadiyyat
  { id: 'farming', name: 'Əkinçilik', branch: 'economy', tier: 1, unlocksBuildings: ['farm'], text: 'Tarla tikmək olar' },
  { id: 'irrigation', name: 'Suvarma', branch: 'economy', tier: 2, requires: 'farming', text: 'Tarlalar +1 ət verir' },
  { id: 'market', name: 'Bazar', branch: 'economy', tier: 3, requires: 'irrigation', text: 'Hər şəhər +1 qızıl' },
  { id: 'trade', name: 'Ticarət yolu', branch: 'economy', tier: 4, requires: 'market', text: 'Paytaxta yolla bağlı şəhər +1 qızıl' },
  // Ordu
  { id: 'archery', name: 'Oxçuluq', branch: 'military', tier: 1, unlocksUnits: ['archer'], text: 'Oxçu hazırlamaq olar' },
  { id: 'horsemanship', name: 'Atçılıq', branch: 'military', tier: 1, unlocksUnits: ['rider'], text: 'Atlı hazırlamaq olar' },
  { id: 'smithing', name: 'Dəmirçilik', branch: 'military', tier: 2, unlocksUnits: ['spearman'], text: 'Nizəçi (atlıya qarşı 2 qat)' },
  { id: 'armor', name: 'Zireh', branch: 'military', tier: 3, requires: 'smithing', text: 'Bütün quru vahidləri +1 müdafiə' },
  { id: 'mounted', name: 'Atlı oxçuluq', branch: 'military', tier: 3, requires: 'horsemanship', unlocksUnits: ['horseArcher'], text: 'Atlı oxçu' },
  { id: 'siege', name: 'Mühasirə', branch: 'military', tier: 3, requires: 'smithing', unlocksUnits: ['catapult'], text: 'Mancanaq (şəhərə 2 qat zərər)' },
  { id: 'gunpowder', name: 'Barıt', branch: 'military', tier: 4, requires: 'siege', text: 'Toplar +2 hücum' },
  // Donanma
  { id: 'fishing', name: 'Balıqçılıq', branch: 'navy', tier: 1, unlocksBuildings: ['fishery'], text: 'Balıqçılıq tikmək olar' },
  { id: 'sailing', name: 'Gəmiçilik', branch: 'navy', tier: 2, unlocksUnits: ['ship'], text: 'Döyüş gəmisi' },
  { id: 'navigation', name: 'Naviqasiya', branch: 'navy', tier: 3, requires: 'sailing', text: 'Gəmilər +1 hərəkət' },
  { id: 'cannonShips', name: 'Toplu gəmi', branch: 'navy', tier: 4, requires: 'navigation', text: 'Gəmilər +1 hücum' },
  // Tikinti
  { id: 'roads', name: 'Yol', branch: 'building', tier: 1, unlocksBuildings: ['road'], text: 'Yolda hərəkət 2 qat sürətli' },
  { id: 'forestry', name: 'Meşəçilik', branch: 'building', tier: 1, unlocksBuildings: ['lumber'], text: 'Odunçu tikmək olar' },
  { id: 'mining', name: 'Mədənçilik', branch: 'building', tier: 2, unlocksBuildings: ['quarry', 'goldmine'], text: 'Daş ocağı və qızıl mədəni' },
  { id: 'walls', name: 'Divar', branch: 'building', tier: 3, requires: 'mining', unlocksBuildings: ['walls'], text: 'Şəhər divarı (müdafiə 3 qat)' },
];

const UNIQUE: Tech[] = [
  { id: 'compositeBow', name: 'Kompozit yay', branch: 'military', tier: 1, unique: true, unlocksUnits: ['archer', 'horseArcher'], text: 'Oxçu və atlı oxçu dərhal açılır' },
  { id: 'nomadMarch', name: 'Köçəri yürüş', branch: 'building', tier: 1, unique: true, unlocksBuildings: ['road'], text: 'Yol + atlılar çöldə yolsuz da sürətli' },
  { id: 'decimalArmy', name: 'Onluq sistem', branch: 'military', tier: 3, requires: 'smithing', unique: true, text: 'Yanında 2+ dost olan vahid +1 hücum, +1 müdafiə' },
  { id: 'whistlingArrow', name: 'Fit verən ox', branch: 'military', tier: 1, unique: true, unlocksUnits: ['archer'], text: 'Oxçular +1 hücum' },
  { id: 'janissaryCorps', name: 'Yeniçəri ocağı', branch: 'military', tier: 2, unique: true, unlocksUnits: ['spearman', 'janissary'], text: 'Yeniçəri: tüfəngli elit piyada' },
  { id: 'shahiCannon', name: 'Şahi top', branch: 'military', tier: 4, requires: 'siege', unique: true, text: 'Toplar +3 hücum, divara 3 qat zərər' },
  { id: 'silkRoad', name: 'İpək yolu', branch: 'economy', tier: 4, unique: true, text: 'Yolla bağlı şəhərlər +2 qızıl' },
  { id: 'ironForge', name: 'Dəmir ocağı', branch: 'military', tier: 2, unique: true, unlocksUnits: ['spearman', 'boru'], text: 'Börü atlısı: zirehli elit atlı' },
  { id: 'orkhonOath', name: 'Orxon andı', branch: 'military', tier: 3, requires: 'ironForge', unique: true, text: 'Zireh (+1 müdafiə) və qəhrəmanlar +5 can' },
  { id: 'turkmenRaid', name: 'Türkmən axını', branch: 'military', tier: 1, unique: true, unlocksUnits: ['rider', 'horseArcher'], text: 'Atlı və atlı oxçu dərhal açılır' },
  { id: 'ghulamGuard', name: 'Qulam mühafizəsi', branch: 'military', tier: 3, requires: 'smithing', unique: true, unlocksUnits: ['ghulam'], text: 'Zireh (+1 müdafiə) və Qulam elit atlısı' },
  { id: 'warElephants', name: 'Döyüş filləri', branch: 'military', tier: 3, requires: 'horsemanship', unique: true, unlocksUnits: ['horseArcher', 'elephant'], text: 'Döyüş fili və atlı oxçu' },
  { id: 'registan', name: 'Registan', branch: 'building', tier: 3, requires: 'mining', unique: true, unlocksBuildings: ['walls'], text: 'Divar və hər şəhər +1 qızıl' },
  { id: 'kipchakHost', name: 'Qıpçaq ordası', branch: 'military', tier: 1, unique: true, unlocksUnits: ['rider', 'kipchak'], text: 'Atlı və Qıpçaq atlısı' },
  { id: 'yam', name: 'Yam sistemi', branch: 'economy', tier: 4, requires: 'market', unique: true, unlocksBuildings: ['road'], text: 'Yol + paytaxta bağlı şəhər +1 qızıl' },
  { id: 'sakaHorse', name: 'Saka atçılığı', branch: 'military', tier: 1, unique: true, unlocksUnits: ['rider', 'sakaArcher'], text: 'Atlı və Saka atlı oxçusu' },
  { id: 'goldenArmor', name: 'Qızıl zireh', branch: 'military', tier: 3, requires: 'smithing', unique: true, text: 'Zireh (+1 müdafiə), atlılar +2 can' },
  { id: 'immortals', name: 'Ölümsüzlər', branch: 'military', tier: 1, unique: true, unlocksUnits: ['archer', 'immortal'], text: 'Oxçu və Ölümsüzlər' },
  { id: 'royalRoad', name: 'Şah yolu', branch: 'economy', tier: 4, requires: 'market', unique: true, unlocksBuildings: ['road'], text: 'Yol + paytaxta bağlı şəhər +1 qızıl' },
  { id: 'companions', name: 'Hetayrlar', branch: 'military', tier: 1, unique: true, unlocksUnits: ['rider'], text: 'Hetayr atlısı (hücum 3)' },
  { id: 'sarissa', name: 'Sarissa', branch: 'military', tier: 2, unique: true, unlocksUnits: ['spearman', 'phalanx'], text: 'Falanqa: atlıya qarşı 2 qat' },
  { id: 'romanRoads', name: 'Roma yolları', branch: 'building', tier: 1, unique: true, unlocksBuildings: ['road'], text: 'Yol + yolla bağlı şəhər +1 qızıl' },
  { id: 'legion', name: 'Legion', branch: 'military', tier: 2, unique: true, unlocksUnits: ['spearman', 'legionary'], text: 'Legioner: dözümlü elit piyada' },
  { id: 'imperialGuard', name: 'İmperator qvardiyası', branch: 'military', tier: 2, unique: true, unlocksUnits: ['spearman', 'guard'], text: 'Tüfəngli elit piyada' },
  { id: 'artilleryCorps', name: 'Artilleriya korpusu', branch: 'military', tier: 4, requires: 'siege', unique: true, text: 'Toplar +3 hücum' },
  { id: 'qizilbashOrder', name: 'Qızılbaş təriqəti', branch: 'military', tier: 1, unique: true, unlocksUnits: ['rider', 'qizilbash'], text: 'Qızılbaş elit atlısı' },
];

export const ALL_TECHS: Record<string, Tech> = Object.fromEntries([...COMMON, ...UNIQUE].map((t) => [t.id, t]));

/** The research tree a civ sees: common techs with its unique ones swapped in. */
export function techTreeFor(civId: CivId): Tech[] {
  const civ = CIVS[civId];
  return COMMON.map((t) => {
    const uid = civ.uniqueTechs[t.id];
    if (!uid) return t;
    const u = ALL_TECHS[uid];
    // keep the slot's prerequisite unless unique defines one
    return { ...u, requires: u.requires ?? t.requires };
  });
}

/** Gold cost grows with tier and number of cities (like Polytopia). */
export function techCost(tech: Tech, cityCount: number, civId: CivId): number {
  void civId;
  return tech.tier * 2 + Math.max(0, cityCount - 1);
}

/** Resolve a common tech id to the one a civ actually has (e.g. 'trade' -> 'silkRoad'). */
export function civTechId(civId: CivId, commonId: string): string {
  return CIVS[civId].uniqueTechs[commonId] ?? commonId;
}

export function hasTech(techs: string[], civId: CivId, commonId: string): boolean {
  return techs.includes(civTechId(civId, commonId)) || techs.includes(commonId);
}
