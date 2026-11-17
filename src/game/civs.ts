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
}

export const CIVS: Record<CivId, Civ> = {
  europeanHuns: {
    id: 'europeanHuns',
    name: 'Avropa Hun İmperiyası',
    short: 'Hunlar',
    color: '#c0392b',
    king: 'Atilla',
    startTech: 'horsemanship',
    uniqueTechs: { archery: 'compositeBow', roads: 'nomadMarch' },
    units: {
      rider: { hp: 8, move: 3 },
      horseArcher: { hp: 8, move: 3, range: 3 },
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
    name: 'Böyük Hun İmperiyası',
    short: 'Böyük Hun',
    color: '#8e44ad',
    king: 'Mete Xan',
    startTech: 'smithing',
    uniqueTechs: { armor: 'decimalArmy', archery: 'whistlingArrow' },
    units: {
      rider: { hp: 12 },
      horseArcher: { attack: 3 },
      archer: { attack: 3 },
      ship: { hp: 8, attack: 1 },
    },
    shipName: 'Çay gəmisi',
    strengths: ['Dözümlü atlılar (can 12)', 'Güclü oxçular (hücum 3)', 'Onluq sistem: yan-yana dəstələr güclənir'],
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
    name: 'Göytürk Xaqanlığı',
    short: 'Göytürk',
    color: '#2980b9',
    king: 'Bilgə Xaqan',
    startTech: 'mining',
    uniqueTechs: { smithing: 'ironForge', armor: 'orkhonOath' },
    units: {
      rider: { hp: 12, defense: 2 },
      spearman: { attack: 2, hp: 12 },
      warrior: { attack: 3 },
      ship: { hp: 8 },
    },
    shipName: 'Çay gəmisi',
    strengths: ['Dəmirçi xalq: güclü piyada və nizəçi', 'Börü atlısı: ən zirehli atlı', 'Orxon andı: qəhrəmanlar +5 can'],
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
    name: 'Böyük Səlcuqlu Dövləti',
    short: 'Səlcuqlu',
    color: '#16a085',
    king: 'Alp Arslan',
    startTech: 'archery',
    uniqueTechs: { horsemanship: 'turkmenRaid', armor: 'ghulamGuard' },
    units: {
      horseArcher: { hp: 11, attack: 3 },
      archer: { defense: 2 },
      ship: { hp: 9 },
    },
    shipName: 'Səlcuqlu gəmisi',
    strengths: ['Ən güclü atlı oxçu (can 11, hücum 3)', 'Malazgird: düşmən torpağında +1 hücum', 'Qulam elit mühafizəsi'],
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
};

export const CIV_LIST: Civ[] = Object.values(CIVS);
