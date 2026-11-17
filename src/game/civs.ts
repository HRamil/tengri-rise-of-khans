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
      rider: { hp: 9, move: 3 },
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
    weakness: 'Araşdırma bahadır',
    commanders: ['Tümən', 'Ki-ok', 'Gunçen', 'İçise', 'Uçulu', 'Huhanye', 'Çiçi'],
    cityNames: ['Ötükən', 'Lunçen', 'Orxon', 'Selenqa', 'Ordos', 'Tula', 'Kerulen', 'Altay', 'Yinşan'],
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
      rider: { attack: 3 },
      archer: { range: 2 },
      ship: { hp: 9, move: 3 },
      catapult: { move: 2 },
    },
    shipName: 'Xəzər gəmisi',
    strengths: ['Ən güclü atlı hücumu (hücum 3)', 'İpək yolu: yollu şəhərlər 2 qat qızıl', 'Səyyar top (hərəkət 2)'],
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
};

export const CIV_LIST: Civ[] = Object.values(CIVS);
