// The three rulers of each state, one per level (1 → 2 → 3, the 3rd is the best known).
// Same list as the project doc "tengri-hokmdarlar". Proper names, written the way each language does.
import type { CivId } from './types';

export type RulerLang = 'az' | 'en' | 'ru' | 'tr';
type Three = [string, string, string];

export const RULERS: Record<CivId, Record<RulerLang, Three>> = {
  europeanHuns: {
    az: ['Uldin', 'Rua', 'Atilla'],
    en: ['Uldin', 'Rua', 'Attila'],
    ru: ['Ульдин', 'Руа', 'Аттила'],
    tr: ['Uldız', 'Rua', 'Attila'],
  },
  greatHuns: {
    az: ['Teoman', 'Mete Xan', 'Kiyuk'],
    en: ['Touman', 'Modu Chanyu', 'Jizhu'],
    ru: ['Тумань', 'Модэ', 'Цзичжу'],
    tr: ['Teoman', 'Mete Han', 'Kiyuk'],
  },
  ottoman: {
    az: ['Osman Qazi', 'Fatih Sultan Mehmed', 'Qanuni Sultan Süleyman'],
    en: ['Osman I', 'Mehmed the Conqueror', 'Suleiman the Magnificent'],
    ru: ['Осман I', 'Мехмед II Завоеватель', 'Сулейман Великолепный'],
    tr: ['Osman Gazi', 'Fatih Sultan Mehmed', 'Kanuni Sultan Süleyman'],
  },
  safavid: {
    az: ['Şah İsmayıl', 'Şah Təhmasib', 'Şah Abbas'],
    en: ['Shah Ismail', 'Shah Tahmasp', 'Shah Abbas'],
    ru: ['Шах Исмаил', 'Шах Тахмасп', 'Шах Аббас'],
    tr: ['Şah İsmail', 'Şah Tahmasb', 'Şah Abbas'],
  },
  gokturk: {
    az: ['Bumın Xaqan', 'Mugan Xaqan', 'Bilgə Xaqan'],
    en: ['Bumin Qaghan', 'Muqan Qaghan', 'Bilge Qaghan'],
    ru: ['Бумын-каган', 'Мукан-каган', 'Бильге-каган'],
    tr: ['Bumin Kağan', 'Mukan Kağan', 'Bilge Kağan'],
  },
  seljuk: {
    az: ['Toğrul bəy', 'Alp Arslan', 'Məlikşah'],
    en: ['Tughril Beg', 'Alp Arslan', 'Malik-Shah'],
    ru: ['Тогрул-бек', 'Алп-Арслан', 'Мелик-шах'],
    tr: ['Tuğrul Bey', 'Alparslan', 'Melikşah'],
  },
  timurid: {
    az: ['Əmir Teymur', 'Şahrux', 'Uluğ bəy'],
    en: ['Timur', 'Shah Rukh', 'Ulugh Beg'],
    ru: ['Тимур', 'Шахрух', 'Улугбек'],
    tr: ['Emir Timur', 'Şahruh', 'Uluğ Bey'],
  },
  goldenHorde: {
    az: ['Batu xan', 'Özbək xan', 'Toxtamış'],
    en: ['Batu Khan', 'Uzbeg Khan', 'Tokhtamysh'],
    ru: ['Батый', 'Узбек-хан', 'Тохтамыш'],
    tr: ['Batu Han', 'Özbek Han', 'Toktamış'],
  },
  massagetae: {
    az: ['Spargapis', 'Alp Ər Tonqa', 'Tomris'],
    en: ['Spargapises', 'Alp Er Tunga', 'Tomyris'],
    ru: ['Спаргапис', 'Алп Эр Тонга', 'Томирис'],
    tr: ['Spargapises', 'Alp Er Tunga', 'Tomris'],
  },
  persia: {
    az: ['Kserks', 'I Dara', 'II Kir'],
    en: ['Xerxes', 'Darius I', 'Cyrus the Great'],
    ru: ['Ксеркс', 'Дарий I', 'Кир Великий'],
    tr: ['Serhas', 'I. Darius', 'Büyük Kiros'],
  },
  macedon: {
    az: ['I Arxelay', 'II Filipp', 'İsgəndər'],
    en: ['Archelaus I', 'Philip II', 'Alexander the Great'],
    ru: ['Архелай I', 'Филипп II', 'Александр Македонский'],
    tr: ['I. Arkhelaos', 'II. Filip', 'Büyük İskender'],
  },
  rome: {
    az: ['Trayan', 'Avqust', 'Sezar'],
    en: ['Trajan', 'Augustus', 'Julius Caesar'],
    ru: ['Траян', 'Октавиан Август', 'Юлий Цезарь'],
    tr: ['Traianus', 'Augustus', 'Jül Sezar'],
  },
  mughal: {
    az: ['Babur', 'Əkbər', 'Şah Cahan'],
    en: ['Babur', 'Akbar', 'Shah Jahan'],
    ru: ['Бабур', 'Акбар', 'Шах-Джахан'],
    tr: ['Babür', 'Ekber Şah', 'Şah Cihan'],
  },
  maratha: {
    az: ['Sambhaji', 'I Baji Rao', 'Şivaji'],
    en: ['Sambhaji', 'Baji Rao I', 'Shivaji'],
    ru: ['Самбхаджи', 'Баджи Рао I', 'Шиваджи'],
    tr: ['Sambhaji', 'I. Baji Rao', 'Şivaji'],
  },
  france: {
    az: ['Şarlman', 'XIV Lüdovik', 'Napoleon'],
    en: ['Charlemagne', 'Louis XIV', 'Napoleon'],
    ru: ['Карл Великий', 'Людовик XIV', 'Наполеон'],
    tr: ['Şarlman', 'XIV. Louis', 'Napolyon'],
  },
  prussia: {
    az: ['Fridrix Vilhelm', 'I Vilhelm', 'Böyük Fridrix'],
    en: ['Frederick William', 'William I', 'Frederick the Great'],
    ru: ['Фридрих Вильгельм', 'Вильгельм I', 'Фридрих Великий'],
    tr: ['Friedrich Wilhelm', 'I. Wilhelm', 'Büyük Friedrich'],
  },
  russia: {
    az: ['IV İvan', 'II Yekaterina', 'I Pyotr'],
    en: ['Ivan IV', 'Catherine the Great', 'Peter the Great'],
    ru: ['Иван IV', 'Екатерина II', 'Пётр I'],
    tr: ['IV. İvan', 'II. Katerina', 'I. Petro'],
  },
  china: {
    az: ['Han Vudi', 'Tan Taizong', 'Qin Şi Huanq'],
    en: ['Emperor Wu of Han', 'Taizong of Tang', 'Qin Shi Huang'],
    ru: ['У-ди', 'Тай-цзун', 'Цинь Шихуанди'],
    tr: ['Han Wudi', 'Tang Taizong', 'Qin Shi Huang'],
  },
  japan: {
    az: ['Hideyoşi', 'İeyasu', 'Nobunaqa'],
    en: ['Hideyoshi', 'Ieyasu', 'Nobunaga'],
    ru: ['Хидэёси', 'Иэясу', 'Нобунага'],
    tr: ['Hideyoşi', 'İeyasu', 'Nobunaga'],
  },
  mongols: {
    az: ['Çingiz Xan', 'Ögedey', 'Xubilay'],
    en: ['Genghis Khan', 'Ögedei', 'Kublai Khan'],
    ru: ['Чингисхан', 'Угэдэй', 'Хубилай'],
    tr: ['Cengiz Han', 'Ögeday', 'Kubilay Han'],
  },
  spain: {
    az: ['I İzabella', 'II Filipp', 'V Karl'],
    en: ['Isabella I', 'Philip II', 'Charles V'],
    ru: ['Изабелла I', 'Филипп II', 'Карл V'],
    tr: ['I. Isabel', 'II. Felipe', 'V. Karl'],
  },
  england: {
    az: ['Böyük Alfred', 'Viktoriya', 'I Elizabet'],
    en: ['Alfred the Great', 'Victoria', 'Elizabeth I'],
    ru: ['Альфред Великий', 'Виктория', 'Елизавета I'],
    tr: ['Büyük Alfred', 'Victoria', 'I. Elizabeth'],
  },
};

/** The three rulers of a state in a language (Azerbaijani if the language is missing) */
export function rulersOf(civ: CivId, lang: string): Three {
  const r = RULERS[civ];
  return r[(lang in r ? lang : 'az') as RulerLang];
}
