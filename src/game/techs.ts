import { CIVS } from './civs';
import type { BuildingType, CivId, UnitType } from './types';

export type Branch = 'economy' | 'riding' | 'forest' | 'mining' | 'navy' | 'state';

export const BRANCH_NAMES: Record<Branch, string> = {
  economy: 'Torpaq',
  riding: 'At',
  forest: 'Meşə',
  mining: 'Dağ',
  navy: 'Dəniz',
  state: 'Dövlət',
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
  /** Priced as this tier instead of its own (a tech moved deeper in the tree keeps its old price) */
  costTier?: number;
  /** Price multiplier (the intelligence branch is dear: ×1.5) */
  costMult?: number;
  /** A second parent: both must be researched (drawn as a second line in the tree) */
  requires2?: string;
  /** A fork: researching this locks the other one for the rest of the game (and back) */
  excludes?: string;
}

/**
 * The research tree grows from one trunk into five branches (like Polytopia):
 * only the five first techs are open at the start, everything else needs its parent.
 */
const COMMON: Tech[] = [
  // Torpaq
  { id: 'farming', name: 'Əkinçilik', branch: 'economy', tier: 1, unlocksBuildings: ['farm'], text: 'Tarla tikmək olar (2 ət)' },
  { id: 'irrigation', name: 'Suvarma', branch: 'economy', tier: 2, requires: 'farming', text: 'Tarla 2-ci səviyyə (3 ət), meyvə bağı 3-cü səviyyə (3 ət)' },
  { id: 'plough', name: 'Dəmir kotan', branch: 'economy', tier: 3, requires: 'irrigation', text: 'Tarla 3-cü səviyyə (5 ət)' },
  { id: 'granary', name: 'Taxıl anbarı', branch: 'economy', tier: 4, requires: 'plough', excludes: 'trade', text: 'Tarla tikmək şəhəri 2 qat böyüdür; tarla yüksəltməsi 1 taxta bahalı' },
  { id: 'orchard', name: 'Bağçılıq', branch: 'economy', tier: 2, requires: 'farming', text: 'Meyvə bağı 2-ci səviyyə (2 ət)' },
  { id: 'market', name: 'Bazar', branch: 'economy', tier: 3, requires: 'orchard', unlocksBuildings: ['market'], text: 'Bazar tikmək olar (resurs mübadiləsi 3→1, yolla bağlı bazarlar arasında karvan qızılı), hər şəhər +1 qızıl' },
  { id: 'trade', name: 'Ticarət yolu', branch: 'economy', tier: 4, requires: 'market', excludes: 'granary', text: 'Paytaxta yolla bağlı şəhər +1 qızıl' },
  { id: 'caravan', name: 'Karvansaray', branch: 'economy', tier: 5, requires: 'trade', text: 'Paytaxta yolla bağlı şəhər daha +1 qızıl' },
  // At
  { id: 'horsemanship', name: 'Atçılıq', branch: 'riding', tier: 1, unlocksUnits: ['rider'], text: 'Atlı hazırlamaq olar' },
  { id: 'roads', name: 'Yol', branch: 'riding', tier: 2, requires: 'horsemanship', unlocksBuildings: ['road'], text: 'Yolda hərəkət 2 qat sürətli' },
  { id: 'bridge', name: 'Körpü', branch: 'riding', tier: 3, requires: 'roads', text: 'Dayaz suya yol (körpü) çəkmək olar: quru vahidlər keçir' },
  { id: 'courier', name: 'Çaparlar', branch: 'riding', tier: 4, requires: 'bridge', text: 'Vahidlər və şəhərlər 1 xana uzağı görür' },
  { id: 'mounted', name: 'Atlı oxçuluq', branch: 'riding', tier: 2, requires: 'horsemanship', unlocksUnits: ['horseArcher'], text: 'Atlı oxçu' },
  { id: 'stirrup', name: 'Üzəngi', branch: 'riding', tier: 3, requires: 'mounted', excludes: 'camp', unlocksUnits: ['lancer'], text: 'Atlılar açıq tarlada hücumda +1, Nizəli atlı açılır (hərəkətdən sonra açıq tarlada hücum ×1.5)' },
  { id: 'barding', name: 'Zirehli at', branch: 'riding', tier: 4, requires: 'stirrup', text: 'Bütün atlılar +3 can' },
  { id: 'nomad', name: 'Köçəri həyat', branch: 'riding', tier: 2, requires: 'horsemanship', text: 'Öz ərazindən çıxan quru vahidlər +1 hərəkət' },
  { id: 'camp', name: 'Ordugah', branch: 'riding', tier: 3, requires: 'nomad', excludes: 'stirrup', text: 'Əsgərlər 1 ət ucuz hazırlanır' },
  // Meşə
  { id: 'forestry', name: 'Meşəçilik', branch: 'forest', tier: 1, unlocksBuildings: ['lumber'], text: 'Odunçu tikmək olar (2 taxta)' },
  { id: 'saw', name: 'Bıçqı', branch: 'forest', tier: 2, requires: 'forestry', text: 'Odunçu 2-ci səviyyə (3 taxta)' },
  { id: 'workshop', name: 'Emalatxana', branch: 'forest', tier: 3, requires: 'saw', text: 'Odunçu 3-cü səviyyə (4 taxta)' },
  { id: 'traps', name: 'Tələ', branch: 'forest', tier: 2, requires: 'forestry', text: 'Ovçu daxması 2-ci səviyyə (3 ət)' },
  { id: 'hounds', name: 'Ovçu itləri', branch: 'forest', tier: 3, requires: 'traps', text: 'Ovçu daxması 3-cü səviyyə (4 ət)' },
  { id: 'archery', name: 'Oxçuluq', branch: 'forest', tier: 2, requires: 'forestry', unlocksUnits: ['archer'], text: 'Oxçu hazırlamaq olar' },
  { id: 'siege', name: 'Mühasirə', branch: 'forest', tier: 3, requires: 'archery', unlocksUnits: ['catapult'], text: 'Mancanaq (şəhərə 2 qat zərər)' },
  { id: 'gunpowder', name: 'Barıt', branch: 'forest', tier: 4, requires: 'siege', text: 'Toplar +2 hücum' },
  { id: 'artillery', name: 'Topçuluq', branch: 'forest', tier: 5, requires: 'gunpowder', text: 'Toplar şəhərə 3 qat zərər vurur' },
  // Dağ — the branch now starts with Dağçılıq: no land unit climbs a mountain without it
  { id: 'mountaineering', name: 'Dağçılıq', branch: 'mining', tier: 1, text: 'Piyada, oxçu, kral və sərkərdə dağa çıxa bilər' },
  { id: 'mountainPass', name: 'Dağ keçidi', branch: 'mining', tier: 2, requires: 'mountaineering', text: 'Dağa yol çəkmək olar (Yol lazım deyil). Atlı, fil və mancanaq yollu dağdan keçir' },
  { id: 'watchtower', name: 'Gözətçi qülləsi', branch: 'mining', tier: 3, requires: 'mountainPass', text: 'Dağda dayanan vahid +1 görür, dağda müdafiə ×1.75' },
  { id: 'mountainWealth', name: 'Dağ sərvəti', branch: 'mining', tier: 4, requires: 'watchtower', text: 'Hər işləyən daş ocağı +1 daş, hər işləyən qızıl mədəni +1 qızıl' },
  { id: 'mining', name: 'Mədənçilik', branch: 'mining', tier: 2, requires: 'mountaineering', costTier: 1, unlocksBuildings: ['quarry', 'goldmine'], text: 'Daş ocağı (2 daş) və qızıl mədəni (3 qızıl)' },
  { id: 'masonry', name: 'Daşyonma', branch: 'mining', tier: 2, requires: 'mining', text: 'Daş ocağı 2-ci səviyyə (3 daş)' },
  { id: 'ironTools', name: 'Dəmir alətlər', branch: 'mining', tier: 3, requires: 'masonry', text: 'Daş ocağı 3-cü səviyyə (4 daş)' },
  { id: 'architecture', name: 'Memarlıq', branch: 'mining', tier: 4, requires: 'ironTools', text: 'Tikinti və yüksəltmələr 1 taxta ucuz' },
  { id: 'deepShaft', name: 'Dərin şaxta', branch: 'mining', tier: 2, requires: 'mining', text: 'Qızıl mədəni 2-ci səviyyə (4 qızıl)' },
  { id: 'mint', name: 'Zərbxana', branch: 'mining', tier: 3, requires: 'deepShaft', text: 'Qızıl mədəni 3-cü səviyyə (6 qızıl)' },
  { id: 'smithing', name: 'Dəmirçilik', branch: 'mining', tier: 2, requires: 'mining', unlocksUnits: ['spearman'], text: 'Nizəçi (atlıya qarşı 2 qat)' },
  { id: 'armor', name: 'Zireh', branch: 'mining', tier: 3, requires: 'smithing', excludes: 'castle', text: 'Bütün quru vahidləri +1 müdafiə; piyada və atlı hazırlığı +1 daş' },
  { id: 'steel', name: 'Polad', branch: 'mining', tier: 4, requires: 'armor', text: 'Piyadalar +1 hücum, şəhərə hücumda +2' },
  { id: 'walls', name: 'Divar', branch: 'mining', tier: 2, requires: 'mining', unlocksBuildings: ['walls'], text: 'Şəhər divarı (müdafiə 3 qat)' },
  { id: 'castle', name: 'Qala', branch: 'mining', tier: 3, requires: 'walls', excludes: 'armor', text: 'Divarlı şəhərin müdafiəsi daha +1 qat' },
  // Dəniz
  { id: 'fishing', name: 'Balıqçılıq', branch: 'navy', tier: 1, unlocksBuildings: ['fishery', 'port'], unlocksUnits: ['boat'], text: 'Balıqçılıq, liman (Körpü, 1 gəmi yeri) və kiçik qayıq (1 əsgər daşıyır)' },
  { id: 'nets', name: 'Tor', branch: 'navy', tier: 2, requires: 'fishing', text: 'Balıqçılıq 2-ci səviyyə (3 ət)' },
  { id: 'seaFishing', name: 'Dəniz balıqçılığı', branch: 'navy', tier: 3, requires: 'nets', text: 'Balıqçılıq 3-cü səviyyə (4 ət)' },
  { id: 'sailing', name: 'Gəmiçilik', branch: 'navy', tier: 2, requires: 'fishing', unlocksUnits: ['ship'], text: 'Döyüş gəmisi (2 əsgər daşıyır), liman 2-ci səviyyə (Liman: 2 gəmi yeri, gəmilər +2 sağalır)' },
  { id: 'navigation', name: 'Naviqasiya', branch: 'navy', tier: 3, requires: 'sailing', unlocksUnits: ['bigShip'], text: 'Böyük gəmi (3 əsgər daşıyır), liman 3-cü səviyyə (Tərsanə: 3 gəmi yeri, şəhər +1 qızıl), gəmilər +1 hərəkət' },
  { id: 'cannonShips', name: 'Toplu gəmi', branch: 'navy', tier: 4, requires: 'navigation', excludes: 'harbourTrade', text: 'Gəmilər +1 hücum' },
  { id: 'harbourTrade', name: 'Liman ticarəti', branch: 'navy', tier: 3, requires: 'sailing', excludes: 'cannonShips', text: 'Limanı olan hər şəhər limanın səviyyəsi qədər qızıl (1 / 2 / 3)' },
  // Dövlət
  { id: 'tore', name: 'Törə', branch: 'state', tier: 1, text: 'Paytaxt +1 qızıl' },
  { id: 'writing', name: 'Yazı', branch: 'state', tier: 2, requires: 'tore', text: 'Araşdırmalar 10% ucuz' },
  { id: 'madrasa', name: 'Mədrəsə', branch: 'state', tier: 3, requires: 'writing', excludes: 'divan', text: 'Araşdırmalar daha 15% ucuz (cəmi 25%)' },
  { id: 'observatory', name: 'Rəsədxana', branch: 'state', tier: 4, requires: 'madrasa', text: 'Hər 5 araşdırma üçün hər tur +1 qızıl (ən çox +4)' },
  { id: 'embassy', name: 'Elçilik', branch: 'state', tier: 2, requires: 'tore', text: 'Başqa xalqlara ticarət və sülh təklifi göndərmək olar' },
  { id: 'covenant', name: 'Andlaşma', branch: 'state', tier: 3, requires: 'embassy', text: 'İttifaq təklifi göndərmək olar' },
  // Kəşfiyyat — out of Elçilik, dear (×1.5): every step lifts a little more of the fog
  { id: 'spies', name: 'Casuslar', branch: 'state', tier: 3, requires: 'embassy', costMult: 1.5, text: 'Düşmən paytaxtları (və ətrafı 1 xana) görünür' },
  { id: 'informers', name: 'Xəfiyyə', branch: 'state', tier: 4, requires: 'spies', costMult: 1.5, text: 'Düşmənin bütün şəhərləri (və ətrafı 1 xana) görünür' },
  { id: 'greatMap', name: 'Böyük xəritə', branch: 'state', tier: 5, requires: 'informers', requires2: 'courier', costMult: 1.5, text: 'Düşmənin bütün ərazisi (relyef, binalar, yollar) görünür, vahidləri görünmür. Çaparlar da lazımdır' },
  { id: 'spyNetwork', name: 'Casus şəbəkəsi', branch: 'state', tier: 6, requires: 'greatMap', costMult: 1.5, text: 'Düşmənin öz ərazisindəki vahidlər hər turun əvvəlində görünür' },
  { id: 'kurultai', name: 'Qurultay', branch: 'state', tier: 2, requires: 'tore', text: 'Kral öləndə üsyan 1 tur qısa olur' },
  { id: 'divan', name: 'Divan', branch: 'state', tier: 3, requires: 'kurultai', excludes: 'madrasa', text: 'Hər şəhər +1 qızıl (vergi)' },
  { id: 'yasa', name: 'Yasa', branch: 'state', tier: 4, requires: 'divan', text: 'Üsyan daha 1 tur qısa, sərkərdələr +2 can' },
  { id: 'tengri', name: 'Tanrıçılıq', branch: 'state', tier: 2, requires: 'tore', text: 'Öz ərazisində vahidlər +0.5 müdafiə' },
  { id: 'shaman', name: 'Qam-şaman', branch: 'state', tier: 3, requires: 'tengri', text: 'Dincələn vahidlər +2 əlavə sağalır' },
];

/** Parent → children, for drawing the tree */
export function techChildren(tree: Tech[], parent: string | undefined): Tech[] {
  return tree.filter((t) => t.requires === parent);
}

const UNIQUE: Tech[] = [
  { id: 'compositeBow', name: 'Kompozit yay', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['archer', 'horseArcher'], text: 'Oxçu və atlı oxçu dərhal açılır' },
  { id: 'nomadMarch', name: 'Köçəri yürüş', branch: 'mining', tier: 1, unique: true, unlocksBuildings: ['road'], text: 'Yol + atlılar çöldə yolsuz da sürətli' },
  { id: 'decimalArmy', name: 'Onluq sistem', branch: 'riding', tier: 3, requires: 'smithing', unique: true, text: 'Yanında 2+ dost olan vahid +1 hücum, +1 müdafiə' },
  { id: 'whistlingArrow', name: 'Fit verən ox', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['archer'], text: 'Oxçu açılır; oxçu və atlı oxçunun vurduğu düşmən növbəti tur 1 xana az gedir' },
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
  { id: 'royalRoad', name: 'Şah yolu', branch: 'economy', tier: 4, requires: 'market', unique: true, unlocksBuildings: ['road'], text: 'Yol + paytaxta bağlı şəhər +1 qızıl; yolda dayanan vahid +1 görür, paytaxta yolla bağlı şəhərlər üsyanda da gəlir verir' },
  { id: 'companions', name: 'Hetayrlar', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider'], text: 'Hetayr atlısı (hücum 3)' },
  { id: 'sarissa', name: 'Sarissa', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'phalanx'], text: 'Falanqa: atlıya qarşı 2 qat' },
  { id: 'romanRoads', name: 'Roma yolları', branch: 'mining', tier: 1, unique: true, unlocksBuildings: ['road'], text: 'Yol + yolla bağlı şəhər +1 qızıl' },
  { id: 'legion', name: 'Legion', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'legionary'], text: 'Legioner: dözümlü elit piyada' },
  { id: 'imperialGuard', name: 'İmperator qvardiyası', branch: 'riding', tier: 2, unique: true, unlocksUnits: ['spearman', 'guard'], text: 'Tüfəngli elit piyada' },
  { id: 'artilleryCorps', name: 'Böyük batareya', branch: 'riding', tier: 4, requires: 'siege', unique: true, text: 'Yanında başqa top olan top +2 hücum' },
  { id: 'mansabdari', name: 'Mənsəbdarlıq', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'elephant'], text: 'Atlı və döyüş fili' },
  { id: 'mughalArtillery', name: 'Fil topları', branch: 'forest', tier: 4, unique: true, text: 'Döyüş filinin yanındakı top +2 hücum' },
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
  { id: 'tanegashima', name: 'Tanegaşima', branch: 'forest', tier: 4, unique: true, unlocksUnits: ['teppo'], text: 'Teppo tüfəngçisi: hücum 3, məsafə 2, hərəkət etdiyi tur atəş aça bilmir' },
  { id: 'qizilbashOrder', name: 'Qızılbaş təriqəti', branch: 'riding', tier: 1, unique: true, unlocksUnits: ['rider', 'qizilbash'], text: 'Qızılbaş elit atlısı' },
];

export const ALL_TECHS: Record<string, Tech> = Object.fromEntries([...COMMON, ...UNIQUE].map((t) => [t.id, t]));

/** The research tree a civ sees: common techs with its unique ones swapped in. */
export function techTreeFor(civId: CivId): Tech[] {
  const civ = CIVS[civId];
  return COMMON.map((t) => {
    // the parent may itself be replaced by a unique tech: point at that one, or the whole
    // branch under it (e.g. Yol under a unique Atçılıq) vanished from the tree
    const requires = t.requires ? civTechId(civId, t.requires) : undefined;
    const requires2 = t.requires2 ? civTechId(civId, t.requires2) : undefined;
    // a fork with a slot a civ replaces is made with that civ's tech (İpək yolu ⟷ Taxıl anbarı…)
    const excludes = t.excludes ? civTechId(civId, t.excludes) : undefined;
    const uid = civ.uniqueTechs[t.id];
    if (!uid) return requires === t.requires && requires2 === t.requires2 && excludes === t.excludes ? t : { ...t, requires, requires2, excludes };
    const u = ALL_TECHS[uid];
    // a unique tech sits in the same place of the tree as the one it replaces (and in its fork)
    return { ...u, branch: t.branch, tier: t.tier, requires, requires2, excludes };
  });
}

/** How many techs a player has researched (the free starting tech does not count). */
export function researchedCount(techs: string[], civId: CivId): number {
  return techs.filter((t) => t !== CIVS[civId].startTech).length;
}

/**
 * Gold cost grows with tier and number of cities (like Polytopia), every
 * two techs already researched make the next one 1 gold dearer, and
 * Yazı / Mədrəsə give a discount.
 */
export function techCost(tech: Tech, cityCount: number, civId: CivId, techs: string[]): number {
  const base = (tech.costTier ?? tech.tier) * 2 + Math.max(0, cityCount - 1) + Math.floor(researchedCount(techs, civId) / 2);
  const discount = (techs.includes('writing') ? 0.1 : 0) + (techs.includes('madrasa') ? 0.15 : 0);
  // Maratha are mountain people: Dağçılıq costs them half
  const civMult = civId === 'maratha' && tech.id === 'mountaineering' ? 0.5 : doctrineTechMult(civId, tech);
  return Math.max(1, Math.round(base * (1 - discount) * civMult * (tech.costMult ?? 1)));
}

/** Doctrine research prices: Rusiya +10%; Göytürk sea techs +20%; Yaponiya diplomacy and intelligence +20% */
const DIPLOMACY_TECHS = ['embassy', 'covenant', 'spies', 'informers', 'greatMap', 'spyNetwork'];
function doctrineTechMult(civId: CivId, tech: Tech): number {
  if (civId === 'russia') return 1.1;
  if (civId === 'gokturk' && tech.branch === 'navy') return 1.2;
  if (civId === 'japan' && DIPLOMACY_TECHS.includes(tech.id)) return 1.2;
  return 1;
}

/** Resolve a common tech id to the one a civ actually has (e.g. 'trade' -> 'silkRoad'). */
export function civTechId(civId: CivId, commonId: string): string {
  return CIVS[civId].uniqueTechs[commonId] ?? commonId;
}

/** The fork partner this civ has locked by its choice (undefined = still open) */
export function lockedBy(techs: string[], civId: CivId, techId: string): string | undefined {
  const t = techTreeFor(civId).find((x) => x.id === techId);
  return t?.excludes && techs.includes(t.excludes) ? t.excludes : undefined;
}

export function hasTech(techs: string[], civId: CivId, commonId: string): boolean {
  return techs.includes(civTechId(civId, commonId)) || techs.includes(commonId);
}
