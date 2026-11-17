import type { CivId, UnitStats, UnitType } from './types';

/** Normal (baseline) unit stats. Civs override parts of these. */
export const BASE_UNITS: Record<UnitType, UnitStats> = {
  warrior: { hp: 10, attack: 2, defense: 2, move: 1, range: 1 },
  spearman: { hp: 10, attack: 1, defense: 2, move: 1, range: 1 },
  archer: { hp: 10, attack: 2, defense: 1, move: 1, range: 2 },
  rider: { hp: 10, attack: 2, defense: 1, move: 2, range: 1 },
  horseArcher: { hp: 10, attack: 2, defense: 1, move: 2, range: 2 },
  catapult: { hp: 8, attack: 4, defense: 0, move: 1, range: 3 },
  ship: { hp: 10, attack: 2, defense: 2, move: 2, range: 2, naval: true },
  janissary: { hp: 12, attack: 3, defense: 2, move: 1, range: 2 },
  qizilbash: { hp: 11, attack: 3, defense: 2, move: 2, range: 1 },
  boru: { hp: 14, attack: 3, defense: 3, move: 2, range: 1 },
  ghulam: { hp: 13, attack: 3, defense: 3, move: 2, range: 1 },
  elephant: { hp: 18, attack: 4, defense: 2, move: 1, range: 1 },
  kipchak: { hp: 11, attack: 3, defense: 1, move: 3, range: 1 },
  legionary: { hp: 12, attack: 2, defense: 3, move: 1, range: 1 },
  guard: { hp: 12, attack: 3, defense: 2, move: 1, range: 2 },
  phalanx: { hp: 12, attack: 2, defense: 3, move: 1, range: 1 },
  immortal: { hp: 12, attack: 2, defense: 2, move: 1, range: 2 },
  sakaArcher: { hp: 11, attack: 3, defense: 1, move: 2, range: 2 },
  king: { hp: 20, attack: 3, defense: 3, move: 1, range: 1 },
  commander: { hp: 30, attack: 4, defense: 3, move: 1, range: 1 },
};

export const UNIT_NAMES: Record<UnitType, string> = {
  warrior: 'Piyada',
  spearman: 'Nizəçi',
  archer: 'Oxçu',
  rider: 'Atlı',
  horseArcher: 'Atlı oxçu',
  catapult: 'Mancanaq / Top',
  ship: 'Döyüş gəmisi',
  janissary: 'Yeniçəri',
  qizilbash: 'Qızılbaş',
  boru: 'Börü atlısı',
  ghulam: 'Qulam',
  elephant: 'Döyüş fili',
  kipchak: 'Qıpçaq atlısı',
  legionary: 'Legioner',
  guard: 'İmperator qvardiyası',
  phalanx: 'Falanqa',
  immortal: 'Ölümsüzlər',
  sakaArcher: 'Saka atlı oxçusu',
  king: 'Kral',
  commander: 'Sərkərdə',
};

export interface CivLevel {
  level: 1 | 2 | 3;
  title: string;
  hero: string;
  text: string;
}

export interface Civ {
  id: CivId;
  group: 'turk' | 'world';
  name: string;
  short: string;
  color: string;
  king: string;
  startTech: string;
  /** commonTechId -> uniqueTechId */
  uniqueTechs: Record<string, string>;
  units: Partial<Record<UnitType, Partial<UnitStats>>>;
  /** Display name of the ship for this civ */
  shipName: string;
  strengths: string[];
  weakness: string;
  /** Historical commanders, granted by big cities. They do NOT revive. */
  commanders: string[];
  cityNames: string[];
  levels: CivLevel[];
  /** Can capture a village in the same round it arrives */
  fastCapture?: boolean;
  /** +1 attack when fighting inside someone else's land (Malazgird) */
  enemyLandAttack?: boolean;
  /** Extra gold when capturing an enemy city */
  conquestLoot?: number;
  /** Gold for capturing a neutral village (default 2) */
  villageReward?: number;
  /** +2 attack against kings (Tomris — Kirin qisası) */
  kingHunter?: boolean;
}

export const CIVS: Record<CivId, Civ> = {
  europeanHuns: {
    id: 'europeanHuns',
    group: 'turk',
    name: 'Avropa Hun İmperiyası',
    short: 'Hunlar',
    color: '#c0392b',
    king: 'Atilla',
    startTech: 'horsemanship',
    uniqueTechs: { archery: 'compositeBow', roads: 'nomadMarch' },
    units: {
      rider: { move: 3 },
      horseArcher: { hp: 9, move: 3, range: 3 },
      ship: { hp: 6, attack: 1, move: 3 },
      catapult: { attack: 3, range: 2 },
    },
    shipName: 'Çay qayığı',
    strengths: ['Ən sürətli atlılar (hərəkət 3)', 'Atlı oxçu ən uzağa vurur (məsafə 3)', 'Kəndi gəldiyi turda tutur'],
    weakness: 'Zəif donanma və mühasirə',
    fastCapture: true,
    commanders: [
      'Bleda', 'Ruqila', 'Oktar', 'Aybars', 'Mundzuk', 'Ellak', 'Dengizik', 'İrnik', 'Emnetzur',
      'Ultzindur', 'Onegesius', 'Skotta', 'Edeko', 'Orestes', 'Basik', 'Kursik', 'Balamber', 'Uldin', 'Karaton',
    ],
    cityNames: ['Ordugah', 'Pannoniya', 'Tisa', 'Sirmium', 'Naiss', 'Akvinkum', 'Viminasium', 'Ratiaria', 'Marqus', 'Singidunum'],
    levels: [
      { level: 1, title: 'Ruqila dövrü', hero: 'Ruqila', text: 'Müdafiə qəhrəmanı, şəhərləri qoruyur' },
      { level: 2, title: 'Tanrının qamçısı', hero: 'Atilla', text: 'Qorxu, Talan və Ordu ruhu bacarıqları' },
      { level: 3, title: 'Atillanın sarayı', hero: 'Atilla', text: 'Xərac sarayı, German müttəfiq piyadası' },
    ],
  },
  greatHuns: {
    id: 'greatHuns',
    group: 'turk',
    name: 'Böyük Hun İmperiyası',
    short: 'Böyük Hun',
    color: '#8e44ad',
    king: 'Mete Xan',
    startTech: 'smithing',
    uniqueTechs: { armor: 'decimalArmy', archery: 'whistlingArrow' },
    units: {
      rider: { hp: 11 },
      horseArcher: { attack: 3 },
      archer: { attack: 3 },
      ship: { hp: 8, attack: 1 },
    },
    shipName: 'Çay gəmisi',
    strengths: ['Dözümlü atlılar (can 11)', 'Güclü oxçular (hücum 3)', 'Onluq sistem: yan-yana dəstələr güclənir'],
    weakness: 'Zəif donanma',
    commanders: ['Tümən', 'Ki-ok', 'Gunçen', 'İçise', 'Uçulu', 'Huhanye', 'Çiçi'],
    cityNames: ['Lunçen', 'Orxon', 'Selenqa', 'Ordos', 'Tula', 'Kerulen', 'Yinşan', 'Onqin', 'Xanqay'],
    levels: [
      { level: 1, title: 'Tümən Yabqu dövrü', hero: 'Tümən', text: 'İqtisadiyyat, kəndlər tez tutulur' },
      { level: 2, title: 'Fit verən ox', hero: 'Mete Xan', text: 'Metenin hədəfinə bütün yaxın ordu hücum edir' },
      { level: 3, title: 'Ordugah', hero: 'Mete Xan', text: 'Ordu tez hazırlanır, Xaqan mühafizəsi' },
    ],
  },
  ottoman: {
    id: 'ottoman',
    group: 'turk',
    name: 'Osmanlı İmperiyası',
    short: 'Osmanlı',
    color: '#27ae60',
    king: 'Fatih Sultan Mehmet',
    startTech: 'sailing',
    uniqueTechs: { smithing: 'janissaryCorps', gunpowder: 'shahiCannon' },
    units: {
      rider: { hp: 11 },
      ship: { hp: 14, attack: 3 },
      catapult: { range: 4 },
      horseArcher: { attack: 1 },
    },
    shipName: 'Qalyon (3 top)',
    strengths: ['Ən güclü donanma (can 14, 3 top)', 'Top ən uzağa vurur (məsafə 4)', 'Yeniçəri ocağı'],
    weakness: 'Zəif atlı oxçular',
    commanders: [
      'Orhan Qazi', 'Zağanos Paşa', 'Mahmud Paşa', 'Turahan Bəy', 'Evrenos Bəy', 'Gedik Əhməd Paşa',
      'Barbaros Xeyrəddin', 'Piri Rəis', 'Turğut Rəis', 'Kamal Rəis', 'Sokullu Mehmet Paşa',
      'Mihaloğlu Əli Bəy', 'Malkoçoğlu Bali Bəy', 'Davud Paşa', 'Hersekzadə Əhməd Paşa',
    ],
    cityNames: ['Edirnə', 'Bursa', 'İstanbul', 'Söyüt', 'İznik', 'Konya', 'Trabzon', 'Amasya', 'Sinop', 'Manisa'],
    levels: [
      { level: 1, title: 'Osman Qazi', hero: 'Osman Qazi', text: 'Akıncı atlısı, kənd tutanda qızıl' },
      { level: 2, title: 'Fatih dövrü', hero: 'Fatih Sultan Mehmet', text: 'Yeniçəri, Şahi top, qala dağıdan' },
      { level: 3, title: 'Qanuni dövrü', hero: 'Qanuni / Barbaros', text: 'Süleymaniyə və ya Barbaros donanması' },
    ],
  },
  safavid: {
    id: 'safavid',
    group: 'turk',
    name: 'Səfəvi Dövləti',
    short: 'Səfəvi',
    color: '#d35400',
    king: 'Şah İsmayıl',
    startTech: 'silkRoad',
    uniqueTechs: { trade: 'silkRoad', horsemanship: 'qizilbashOrder' },
    units: {
      rider: { attack: 3, hp: 11 },
      archer: { attack: 3 },
      ship: { hp: 9, move: 3 },
      catapult: { move: 2 },
    },
    shipName: 'Xəzər gəmisi',
    strengths: ['Ən güclü atlı hücumu (hücum 3, can 11)', 'İpək yolu: yollu şəhərlər 2 qat qızıl', 'Səyyar top (hərəkət 2)'],
    weakness: 'Divar gec açılır',
    commanders: [
      'Şah Təhmasib', 'Şah Abbas', 'Dev Sultan Rumlu', 'Durmuş Xan Şamlu', 'Hüseyn bəy Lələ',
      'Abdal bəy Dədə', 'Ustaclu Məhəmməd Xan', 'Nur Əli Xəlifə', 'Bayram bəy Qaramanlı',
      'Allahverdi Xan', 'İmamqulu Xan', 'Qarçaqay Xan',
    ],
    cityNames: ['Ərdəbil', 'Təbriz', 'Qəzvin', 'İsfahan', 'Gəncə', 'Şamaxı', 'Naxçıvan', 'Həmədan', 'Məşhəd', 'Şirvan'],
    levels: [
      { level: 1, title: 'Şah İsmayıl Xətai', hero: 'Şah İsmayıl', text: 'Qızılbaş ordusu, şeirlə ruhlandırma' },
      { level: 2, title: 'Şah Təhmasib', hero: 'Şah Təhmasib', text: 'Yandırılmış torpaq taktikası' },
      { level: 3, title: 'Şah Abbas', hero: 'Şah Abbas', text: 'Tüfəngçi və topçu ordusu, İsfahan' },
    ],
  },
  gokturk: {
    id: 'gokturk',
    group: 'turk',
    name: 'Göytürk Xaqanlığı',
    short: 'Göytürk',
    color: '#2980b9',
    king: 'Bilgə Xaqan',
    startTech: 'mining',
    uniqueTechs: { smithing: 'ironForge', armor: 'orkhonOath' },
    units: {
      rider: { hp: 11, defense: 2 },
      spearman: { attack: 2, hp: 12 },
      ship: { hp: 8 },
    },
    shipName: 'Çay gəmisi',
    strengths: ['Dəmirçi xalq: güclü nizəçi (hücum 2, can 12)', 'Börü atlısı: ən zirehli atlı', 'Orxon andı: qəhrəmanlar +5 can'],
    weakness: 'Atlı oxçuları adi səviyyədə',
    commanders: ['Bumın Xaqan', 'İstəmi Yabqu', 'Muxan Xaqan', 'Tardu', 'Kültigin', 'Tonyukuk', 'İltəriş Xaqan', 'Qapağan Xaqan', 'Taspar Xaqan', 'Kürşad'],
    cityNames: ['Ötükən', 'Suyab', 'Talas', 'Altay', 'Kögmen', 'Tamır', 'Çuy', 'İli', 'Balasaqun'],
    levels: [
      { level: 1, title: 'Bumın Xaqan', hero: 'Bumın Xaqan', text: 'Dövlətin qurucusu, kəndlər tez böyüyür' },
      { level: 2, title: 'Bilgə Xaqan və Tonyukuk', hero: 'Bilgə Xaqan', text: 'Tonyukuk araşdırmanı ucuzlaşdırır' },
      { level: 3, title: 'Orxon abidələri', hero: 'Kültigin', text: 'Abidə: əsgərlərə ruh yüksəkliyi' },
    ],
  },
  seljuk: {
    id: 'seljuk',
    group: 'turk',
    name: 'Böyük Səlcuqlu Dövləti',
    short: 'Səlcuqlu',
    color: '#16a085',
    king: 'Alp Arslan',
    startTech: 'archery',
    uniqueTechs: { horsemanship: 'turkmenRaid', armor: 'ghulamGuard' },
    units: {
      horseArcher: { hp: 10, attack: 3 },
      archer: { defense: 2 },
      ship: { hp: 9 },
    },
    shipName: 'Səlcuqlu gəmisi',
    strengths: ['Ən güclü atlı oxçu (hücum 3)', 'Malazgird: düşmən torpağında +1 hücum', 'Qulam elit mühafizəsi'],
    weakness: 'Öz torpağında xüsusi bonusu yoxdur',
    enemyLandAttack: true,
    commanders: ['Toğrul bəy', 'Çağrı bəy', 'Məlikşah', 'Sultan Səncər', 'Nizamülmülk', 'Artuk bəy', 'Afşin bəy', 'Sav Təkin', 'Kutalmış', 'Süleyman Şah', 'Porsuk'],
    cityNames: ['Mərv', 'Nişapur', 'Rey', 'Bağdad', 'Kirman', 'Malazgird', 'Ani', 'Ahlat', 'Urmiya'],
    levels: [
      { level: 1, title: 'Toğrul bəy', hero: 'Toğrul bəy', text: 'Dandanakan zəfəri, sürətli genişlənmə' },
      { level: 2, title: 'Alp Arslan', hero: 'Alp Arslan', text: 'Malazgird: düşmən torpağında daha güclü' },
      { level: 3, title: 'Məlikşah və Nizamülmülk', hero: 'Məlikşah', text: 'Mədrəsələr: araşdırma sürətlənir' },
    ],
  },
  timurid: {
    id: 'timurid',
    group: 'turk',
    name: 'Teymurilər Dövləti',
    short: 'Teymuri',
    color: '#7f8c8d',
    king: 'Əmir Teymur',
    startTech: 'siege',
    uniqueTechs: { mounted: 'warElephants', walls: 'registan' },
    units: {
      catapult: { hp: 10, attack: 5 },
      ship: { hp: 9 },
    },
    shipName: 'Teymuri gəmisi',
    strengths: ['Mühasirə ustası: mancanaq dərhal açıq, hücum 5', 'Döyüş filləri (can 18)', 'Fəth olunan şəhərdən +5 qızıl'],
    weakness: 'Atlılar adi səviyyədə',
    conquestLoot: 5,
    commanders: ['Şahrux', 'Uluğ bəy', 'Miranşah', 'Ömər Şeyx Mirzə', 'Pir Məhəmməd', 'Xəlil Sultan', 'Məhəmməd Sultan', 'Hüseyn Bayqara', 'Babur'],
    cityNames: ['Səmərqənd', 'Buxara', 'Herat', 'Kəş', 'Xocənd', 'Bəlx', 'Termiz', 'Daşkənd', 'Otrar'],
    levels: [
      { level: 1, title: 'Əmir Teymur', hero: 'Əmir Teymur', text: 'Ankara döyüşü, mühasirə və fəth' },
      { level: 2, title: 'Şahrux', hero: 'Şahrux', text: 'Herat: iqtisadiyyat və ticarət' },
      { level: 3, title: 'Uluğ bəy', hero: 'Uluğ bəy', text: 'Rəsədxana: elm və araşdırma' },
    ],
  },
  goldenHorde: {
    id: 'goldenHorde',
    group: 'turk',
    name: 'Qızıl Orda',
    short: 'Qızıl Orda',
    color: '#f1c40f',
    king: 'Batu Xan',
    startTech: 'kipchakHost',
    uniqueTechs: { horsemanship: 'kipchakHost', trade: 'yam' },
    units: {
      rider: { move: 3 },
      horseArcher: { move: 3 },
      ship: { hp: 7, attack: 1 },
      catapult: { attack: 3 },
    },
    shipName: 'Volqa qayığı',
    strengths: ['Ən sürətli ordu (atlılar hərəkət 3)', 'Qıpçaq atlısı dərhal açıq', 'Xərac: kənd tutanda +5 qızıl'],
    weakness: 'Zəif donanma və mühasirə',
    villageReward: 5,
    commanders: ['Berke Xan', 'Özbək Xan', 'Toxtamış', 'Mamay', 'Nogay', 'Edigü', 'Canıbəy Xan', 'Möngke Teymur', 'Toqtoğa'],
    cityNames: ['Saray', 'Yeni Saray', 'Həştərxan', 'Azak', 'Bolqar', 'Ürgənc', 'Sığnaq', 'Ukek', 'Kazan'],
    levels: [
      { level: 1, title: 'Batu Xan', hero: 'Batu Xan', text: 'Böyük yürüş, sürətli ordu' },
      { level: 2, title: 'Özbək Xan', hero: 'Özbək Xan', text: 'Ticarət və Yam poçt sistemi' },
      { level: 3, title: 'Toxtamış', hero: 'Toxtamış', text: 'Ordanın birləşməsi, xərac toplama' },
    ],
  },
  // ---------------- Dünya imperiyaları ----------------
  massagetae: {
    id: 'massagetae',
    group: 'turk',
    name: 'Massagetlər (Saka-Turan)',
    short: 'Massaget',
    color: '#a04000',
    king: 'Tomris',
    startTech: 'sakaHorse',
    uniqueTechs: { horsemanship: 'sakaHorse', armor: 'goldenArmor' },
    units: {
      rider: { hp: 11, attack: 3 },
      horseArcher: { attack: 3 },
      sakaArcher: { hp: 12 },
      ship: { hp: 7, attack: 1 },
      catapult: { attack: 3 },
    },
    shipName: 'Araz qayığı',
    strengths: ['Saka atlı oxçusu dərhal açıq, atlılar güclü (hücum 3)', 'Kirin qisası: krallara qarşı +2 hücum', 'Kəndlərdən +4 qızıl'],
    weakness: 'Zəif donanma və mühasirə',
    kingHunter: true,
    villageReward: 4,
    commanders: ['Spargapis', 'Şirak', 'Amorq', 'Skunxa', 'Zarina'],
    cityNames: ['Yaksart', 'Aral', 'Oks', 'Kanqa', 'Çaç', 'Uzboy', 'Saka', 'Tamqa'],
    levels: [
      { level: 1, title: 'Çöl kraliçası', hero: 'Tomris', text: 'Atlı oxçu ordusu, sürətli basqınlar' },
      { level: 2, title: 'Spargapisin qisası', hero: 'Tomris', text: 'Krallara və sərkərdələrə qarşı daha güclü' },
      { level: 3, title: 'Şirakın hiyləsi', hero: 'Şirak', text: 'Düşməni səhraya çəkmək: düşmən hərəkəti azalır' },
    ],
  },
  persia: {
    id: 'persia',
    group: 'world',
    name: 'Əhəməni İmperiyası',
    short: 'Persiya',
    color: '#5b2c6f',
    king: 'Kir II',
    startTech: 'immortals',
    uniqueTechs: { archery: 'immortals', trade: 'royalRoad' },
    units: {
      archer: { hp: 11, attack: 3 },
      immortal: { hp: 13, attack: 3 },
      ship: { hp: 10 },
      rider: { hp: 9 },
    },
    shipName: 'Finikiya gəmisi',
    strengths: ['Ölümsüzlər (can 13) və güclü oxçular (hücum 3)', 'Şah yolu: yol + ticarət qızılı', 'Kəndlərdən +3 qızıl'],
    weakness: 'Atlılar zəif',
    villageReward: 3,
    commanders: ['Harpaq', 'Mazares', 'Hidarn', 'Qobrias', 'Datis', 'Artafern', 'Mardoni', 'Otan'],
    cityNames: ['Pasarqad', 'Persepol', 'Suza', 'Ekbatan', 'Babil', 'Sard', 'Baktra', 'Memfis'],
    levels: [
      { level: 1, title: 'Kir II', hero: 'Kir II', text: 'İmperiyanın qurucusu, kəndlər tez tutulur' },
      { level: 2, title: 'Dara I', hero: 'Dara I', text: 'Satraplıqlar və Şah yolu' },
      { level: 3, title: 'Kserks', hero: 'Kserks', text: 'Böyük ordu və donanma' },
    ],
  },
  macedon: {
    id: 'macedon',
    group: 'world',
    name: 'Makedoniya',
    short: 'Makedoniya',
    color: '#b9770e',
    king: 'Makedoniyalı İskəndər',
    startTech: 'companions',
    uniqueTechs: { horsemanship: 'companions', smithing: 'sarissa' },
    units: {
      rider: { attack: 3 },
      spearman: { defense: 3 },
      ship: { hp: 11 },
    },
    shipName: 'Trirem',
    strengths: ['Hetayr atlıları (hücum 3)', 'Falanqa: uzun nizəli piyada (müdafiə 3)', 'Nizəçilər güclü'],
    weakness: 'Oxçular adi səviyyədə',
    commanders: ['Parmenion', 'Hefestion', 'Kleitos', 'Ptolemey', 'Selevk', 'Antiqon', 'Krater', 'Perdikka', 'Lisimax', 'Filota'],
    cityNames: ['Pella', 'Ege', 'Amfipolis', 'Saloniki', 'İskəndəriyyə', 'Filippi', 'Dion', 'Olint'],
    levels: [
      { level: 1, title: 'II Filipp', hero: 'II Filipp', text: 'Falanqa ordusunun qurucusu' },
      { level: 2, title: 'İskəndər', hero: 'Makedoniyalı İskəndər', text: 'Hetayr atlıları ilə sürətli fəth' },
      { level: 3, title: 'Ellinizm', hero: 'Ptolemey', text: 'İskəndəriyyə kitabxanası: elm' },
    ],
  },
  rome: {
    id: 'rome',
    group: 'world',
    name: 'Roma',
    short: 'Roma',
    color: '#922b21',
    king: 'Yuli Sezar',
    startTech: 'legion',
    uniqueTechs: { roads: 'romanRoads', smithing: 'legion' },
    units: {
      warrior: { hp: 11, defense: 3 },
      legionary: { attack: 3 },
      catapult: { hp: 9 },
      ship: { hp: 12 },
      rider: { hp: 9 },
    },
    shipName: 'Trirem',
    strengths: ['Legioner dərhal açıq: ən dözümlü piyada', 'Roma yolları: yollu şəhərlər +1 qızıl', 'Güclü donanma (can 12)'],
    weakness: 'Atlılar zəif',
    commanders: ['Mark Antoni', 'Tit Labien', 'Desim Brut', 'Qay Trebon', 'Kvint Siseron', 'Publi Kras', 'Lepid', 'Aqrippa'],
    cityNames: ['Roma', 'Ravenna', 'Mediolanum', 'Kapua', 'Massiliya', 'Neapol', 'Brundizi', 'Akvileya'],
    levels: [
      { level: 1, title: 'Respublika', hero: 'Skipion', text: 'Legion ordusu, yollar' },
      { level: 2, title: 'Yuli Sezar', hero: 'Yuli Sezar', text: 'Qalliya yürüşü, sürətli fəth' },
      { level: 3, title: 'Avqust', hero: 'Avqust', text: 'Pax Romana: iqtisadiyyat' },
    ],
  },
  france: {
    id: 'france',
    group: 'world',
    name: 'Fransa İmperiyası',
    short: 'Fransa',
    color: '#1f3a93',
    king: 'Napoleon Bonapart',
    startTech: 'roads',
    uniqueTechs: { smithing: 'imperialGuard', gunpowder: 'artilleryCorps' },
    units: {
      warrior: { attack: 1 },
      archer: { attack: 1 },
      rider: { hp: 11 },
      catapult: { attack: 5, range: 4 },
      ship: { hp: 11 },
    },
    shipName: 'Linkor',
    strengths: ['Ən güclü top (hücum 5, məsafə 4)', 'İmperator qvardiyası: tüfəngli elit', 'Kirasir atlıları (can 11)'],
    weakness: 'Erkən dövrdə zəif: piyada və oxçu hücumu 1',
    commanders: ['Ney', 'Mürat', 'Davu', 'Lann', 'Massena', 'Sult', 'Bernadot', 'Bertye', 'Kleber'],
    cityNames: ['Paris', 'Lion', 'Marsel', 'Tuluza', 'Bordo', 'Strasburq', 'Lill', 'Nant'],
    levels: [
      { level: 1, title: 'Konsulluq', hero: 'Napoleon', text: 'İnqilab orduları, top' },
      { level: 2, title: 'İmperator', hero: 'Napoleon Bonapart', text: 'Austerlis: Böyük Ordu' },
      { level: 3, title: 'Napoleon məcəlləsi', hero: 'Napoleon', text: 'İqtisadiyyat və idarəetmə' },
    ],
  },
};

export const CIV_LIST: Civ[] = Object.values(CIVS);
