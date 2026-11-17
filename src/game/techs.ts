import { CIVS } from './civs';
import type { BuildingType, CivId, UnitType } from './types';

export type Branch = 'economy' | 'riding' | 'forest' | 'mining' | 'navy';

export const BRANCH_NAMES: Record<Branch, string> = {
  economy: 'Torpaq',
  riding: 'At',
  forest: 'Meşə',
  mining: 'Dağ',
  navy: 'Dəniz',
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

/**
 * The research tree grows from one trunk into five branches (like Polytopia):
 * only the five first techs are open at the start, everything else needs its parent.
 */
const COMMON: Tech[] = [
  // Torpaq
  { id: 'farming', name: 'Əkinçilik', branch: 'economy', tier: 1, unlocksBuildings: ['farm'], text: 'Tarla tikmək olar' },
  { id: 'irrigation', name: 'Suvarma', branch: 'economy', tier: 2, requires: 'farming', text: 'Tarlalar +1 ət verir' },
  { id: 'market', name: 'Bazar', branch: 'economy', tier: 3, requires: 'irrigation', text: 'Hər şəhər +1 qızıl' },
  { id: 'trade', name: 'Ticarət yolu', branch: 'economy', tier: 4, requires: 'market', text: 'Paytaxta yolla bağlı şəhər +1 qızıl' },
  // At
  { id: 'horsemanship', name: 'Atçılıq', branch: 'riding', tier: 1, unlocksUnits: ['rider'], text: 'Atlı hazırlamaq olar' },
  { id: 'roads', name: 'Yol', branch: 'riding', tier: 2, requires: 'horsemanship', unlocksBuildings: ['road'], text: 'Yolda hərəkət 2 qat sürətli' },
  { id: 'mounted', name: 'Atlı oxçuluq', branch: 'riding', tier: 2, requires: 'horsemanship', unlocksUnits: ['horseArcher'], text: 'Atlı oxçu' },
  // Meşə
  { id: 'forestry', name: 'Meşəçilik', branch: 'forest', tier: 1, unlocksBuildings: ['lumber'], text: 'Odunçu tikmək olar' },
  { id: 'archery', name: 'Oxçuluq', branch: 'forest', tier: 2, requires: 'forestry', unlocksUnits: ['archer'], text: 'Oxçu hazırlamaq olar' },
  { id: 'siege', name: 'Mühasirə', branch: 'forest', tier: 3, requires: 'archery', unlocksUnits: ['catapult'], text: 'Mancanaq (şəhərə 2 qat zərər)' },
  { id: 'gunpowder', name: 'Barıt', branch: 'forest', tier: 4, requires: 'siege', text: 'Toplar +2 hücum' },
  // Dağ
  { id: 'mining', name: 'Mədənçilik', branch: 'mining', tier: 1, unlocksBuildings: ['quarry', 'goldmine'], text: 'Daş ocağı və qızıl mədəni' },
  { id: 'smithing', name: 'Dəmirçilik', branch: 'mining', tier: 2, requires: 'mining', unlocksUnits: ['spearman'], text: 'Nizəçi (atlıya qarşı 2 qat)' },
  { id: 'armor', name: 'Zireh', branch: 'mining', tier: 3, requires: 'smithing', text: 'Bütün quru vahidləri +1 müdafiə' },
  { id: 'walls', name: 'Divar', branch: 'mining', tier: 2, requires: 'mining', unlocksBuildings: ['walls'], text: 'Şəhər divarı (müdafiə 3 qat)' },
  // Dəniz
  { id: 'fishing', name: 'Balıqçılıq', branch: 'navy', tier: 1, unlocksBuildings: ['fishery', 'port'], text: 'Balıqçılıq və liman tikmək olar' },
  { id: 'sailing', name: 'Gəmiçilik', branch: 'navy', tier: 2, requires: 'fishing', unlocksUnits: ['ship'], text: 'Limanda döyüş gəmisi' },
  { id: 'navigation', name: 'Naviqasiya', branch: 'navy', tier: 3, requires: 'sailing', text: 'Gəmilər +1 hərəkət' },
  { id: 'cannonShips', name: 'Toplu gəmi', branch: 'navy', tier: 4, requires: 'navigation', text: 'Gəmilər +1 hücum' },
];

/** Parent → children, for drawing the tree */
export function techChildren(tree: Tech[], parent: string | undefined): Tech[] {
  return tree.filter((t) => t.requires === parent);
}

const UNIQUE: Tech[] = [
  { id: 'compositeBow', name: 'Kompozit yay', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['archer', 'horseArcher'], text: 'Oxçu və atlı oxçu dərhal açılır' },
  { id: 'nomadMarch', name: 'Köçəri yürüş', branch: 'mining', tier: 1, unique: true, unlocksBuildings: ['road'], text: 'Yol + atlılar çöldə yolsuz da sürətli' },
  { id: 'decimalArmy', name: 'Onluq sistem', branch: 'riding', tier: 3, requires: 'smithing', unique: true, text: 'Yanında 2+ dost olan vahid +1 hücum, +1 müdafiə' },
  { id: 'whistlingArrow', name: 'Fit verən ox', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['archer'], text: 'Oxçular +1 hücum' },
  { id: 'janissaryCorps', name: 'Yeniçəri ocağı', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'janissary'], text: 'Yeniçəri: tüfəngli elit piyada' },
  { id: 'shahiCannon', name: 'Şahi top', branch: 'riding', tier: 4, requires: 'siege', unique: true, text: 'Toplar +3 hücum, divara 3 qat zərər' },
  { id: 'silkRoad', name: 'İpək yolu', branch: 'economy', tier: 4, unique: true, text: 'Yolla bağlı şəhərlər +2 qızıl' },
  { id: 'ironForge', name: 'Dəmir ocağı', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'boru'], text: 'Börü atlısı: zirehli elit atlı' },
  { id: 'orkhonOath', name: 'Orxon andı', branch: 'riding', tier: 3, requires: 'ironForge', unique: true, text: 'Zireh (+1 müdafiə) və qəhrəmanlar +5 can' },
  { id: 'turkmenRaid', name: 'Türkmən axını', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'horseArcher'], text: 'Atlı və atlı oxçu dərhal açılır' },
  { id: 'ghulamGuard', name: 'Qulam mühafizəsi', branch: 'riding', tier: 3, requires: 'smithing', unique: true, unlocksUnits: ['ghulam'], text: 'Zireh (+1 müdafiə) və Qulam elit atlısı' },
  { id: 'warElephants', name: 'Döyüş filləri', branch: 'riding', tier: 3, requires: 'horsemanship', unique: true, unlocksUnits: ['horseArcher', 'elephant'], text: 'Döyüş fili və atlı oxçu' },
  { id: 'registan', name: 'Registan', branch: 'mining', tier: 3, requires: 'mining', unique: true, unlocksBuildings: ['walls'], text: 'Divar və hər şəhər +1 qızıl' },
  { id: 'kipchakHost', name: 'Qıpçaq ordası', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'kipchak'], text: 'Atlı və Qıpçaq atlısı' },
  { id: 'yam', name: 'Yam sistemi', branch: 'economy', tier: 4, requires: 'market', unique: true, unlocksBuildings: ['road'], text: 'Yol + paytaxta bağlı şəhər +1 qızıl' },
  { id: 'sakaHorse', name: 'Saka atçılığı', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'sakaArcher'], text: 'Atlı və Saka atlı oxçusu' },
  { id: 'goldenArmor', name: 'Qızıl zireh', branch: 'riding', tier: 3, requires: 'smithing', unique: true, text: 'Zireh (+1 müdafiə), atlılar +2 can' },
  { id: 'immortals', name: 'Ölümsüzlər', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['archer', 'immortal'], text: 'Oxçu və Ölümsüzlər' },
  { id: 'royalRoad', name: 'Şah yolu', branch: 'economy', tier: 4, requires: 'market', unique: true, unlocksBuildings: ['road'], text: 'Yol + paytaxta bağlı şəhər +1 qızıl' },
  { id: 'companions', name: 'Hetayrlar', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider'], text: 'Hetayr atlısı (hücum 3)' },
  { id: 'sarissa', name: 'Sarissa', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'phalanx'], text: 'Falanqa: atlıya qarşı 2 qat' },
  { id: 'romanRoads', name: 'Roma yolları', branch: 'mining', tier: 1, unique: true, unlocksBuildings: ['road'], text: 'Yol + yolla bağlı şəhər +1 qızıl' },
  { id: 'legion', name: 'Legion', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'legionary'], text: 'Legioner: dözümlü elit piyada' },
  { id: 'imperialGuard', name: 'İmperator qvardiyası', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'guard'], text: 'Tüfəngli elit piyada' },
  { id: 'artilleryCorps', name: 'Artilleriya korpusu', branch: 'riding', tier: 4, requires: 'siege', unique: true, text: 'Toplar +3 hücum' },
  { id: 'mansabdari', name: 'Mənsəbdarlıq', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'elephant'], text: 'Atlı və döyüş fili' },
  { id: 'mughalArtillery', name: 'Moğol artilleriyası', branch: 'forest', tier: 4, unique: true, text: 'Toplar +3 hücum' },
  { id: 'bargiri', name: 'Bargiri', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'bargir'], text: 'Bargir: çox sürətli yüngül atlı' },
  { id: 'hillForts', name: 'Dağ qalaları', branch: 'mining', tier: 2, unique: true, unlocksBuildings: ['walls'], text: 'Divar + şəhərlər +1 müdafiə bonusu' },
  { id: 'cossackHost', name: 'Kazak qoşunu', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'cossack'], text: 'Atlı və kazak' },
  { id: 'balticFleet', name: 'Baltik donanması', branch: 'navy', tier: 2, unique: true, unlocksUnits: ['ship'], text: 'Gəmilər +2 can' },
  { id: 'tercio', name: 'Tersio', branch: 'mining', tier: 2, unique: true, unlocksUnits: ['spearman', 'conquistador'], text: 'Nizəçi və konkistador' },
  { id: 'armada', name: 'Armada', branch: 'navy', tier: 2, unique: true, unlocksUnits: ['ship'], text: 'Gəmilər +1 hücum, +1 can' },
  { id: 'prussianDrill', name: 'Prussiya nizamı', branch: 'mining', tier: 2, unique: true, unlocksUnits: ['spearman', 'grenadier'], text: 'Nizəçi və qrenadir' },
  { id: 'obliqueOrder', name: 'Çəp düzülüş', branch: 'mining', tier: 3, unique: true, text: 'Zireh (+1 müdafiə) və qrenadirlər +1 hücum' },
  { id: 'longbow', name: 'Uzun yay', branch: 'forest', tier: 2, unique: true, unlocksUnits: ['archer', 'longbowman'], text: 'Uzun yaylı oxçu (məsafə 3)' },
  { id: 'royalNavy', name: 'Kral donanması', branch: 'navy', tier: 2, unique: true, unlocksUnits: ['ship'], text: 'Gəmilər +1 hərəkət, +1 hücum' },
  { id: 'chukonuTech', name: 'Çukonu', branch: 'forest', tier: 2, unique: true, unlocksUnits: ['archer', 'chukonu'], text: 'Çoxatımlı arbalet' },
  { id: 'greatWall', name: 'Böyük Çin səddi', branch: 'mining', tier: 2, unique: true, unlocksBuildings: ['walls'], text: 'Divar müdafiəsi 4 qat' },
  { id: 'keshikGuard', name: 'Keşik', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'keshik'], text: 'Atlı və keşik (elit atlı oxçu)' },
  { id: 'siegeEngineers', name: 'Mühasirə mühəndisləri', branch: 'forest', tier: 3, unique: true, unlocksUnits: ['catapult'], text: 'Mancanaq +2 hücum' },
  { id: 'bushido', name: 'Buşido', branch: 'mining', tier: 2, unique: true, unlocksUnits: ['spearman', 'samurai'], text: 'Nizəçi və samuray' },
  { id: 'tanegashima', name: 'Tanegaşima', branch: 'forest', tier: 4, unique: true, text: 'Toplar +2 hücum' },
  { id: 'qizilbashOrder', name: 'Qızılbaş təriqəti', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'qizilbash'], text: 'Qızılbaş elit atlısı' },
];

export const ALL_TECHS: Record<string, Tech> = Object.fromEntries([...COMMON, ...UNIQUE].map((t) => [t.id, t]));

/** The research tree a civ sees: common techs with its unique ones swapped in. */
export function techTreeFor(civId: CivId): Tech[] {
  const civ = CIVS[civId];
  return COMMON.map((t) => {
    const uid = civ.uniqueTechs[t.id];
    if (!uid) return t;
    const u = ALL_TECHS[uid];
    // a unique tech sits in the same place of the tree as the one it replaces
    return { ...u, branch: t.branch, tier: t.tier, requires: t.requires ? civTechId(civId, t.requires) : undefined };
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
