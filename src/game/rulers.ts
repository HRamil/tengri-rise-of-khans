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
  akkoyunlu: {
    az: ['Qara Yuluq Osman', 'Sultan Yaqub', 'Uzun Həsən'],
    en: ['Qara Yuluk Osman', 'Sultan Yaqub', 'Uzun Hasan'],
    ru: ['Кара Юлук Осман', 'Султан Якуб', 'Узун-Хасан'],
    tr: ['Kara Yülük Osman', 'Sultan Yakub', 'Uzun Hasan'],
  },
  karakoyunlu: {
    az: ['Qara Yusif', 'İsgəndər bəy', 'Cahan şah'],
    en: ['Qara Yusuf', 'Iskander Beg', 'Jahan Shah'],
    ru: ['Кара Юсуф', 'Искандер-бек', 'Джаханшах'],
    tr: ['Kara Yusuf', 'İskender Bey', 'Cihan Şah'],
  },
  afshar: {
    az: ['Şahrux şah', 'Adil şah', 'Nadir şah'],
    en: ['Shahrokh Shah', 'Adil Shah', 'Nader Shah'],
    ru: ['Шахрух-шах', 'Адиль-шах', 'Надир-шах'],
    tr: ['Şahruh Şah', 'Adil Şah', 'Nadir Şah'],
  },
  ghaznavid: {
    az: ['Səbüktəkin', 'Qəznəli Mahmud', 'I Məsud'],
    en: ['Sabuktigin', 'Mahmud of Ghazni', 'Mas\'ud I'],
    ru: ['Себук-тегин', 'Махмуд Газневи', 'Масуд I'],
    tr: ['Sebüktegin', 'Gazneli Mahmud', 'I. Mesud'],
  },
  khazar: {
    az: ['Xaqan Bulan', 'Barjik Xaqan', 'Yosef Xaqan'],
    en: ['Khagan Bulan', 'Barjik', 'Khagan Joseph'],
    ru: ['Каган Булан', 'Барджиль', 'Каган Иосиф'],
    tr: ['Bulan Kağan', 'Barçik', 'Yusuf Kağan'],
  },
  uyghur: {
    az: ['Qutluq Bilgə Kül Xaqan', 'Moyun Çor', 'Bögü Xaqan'],
    en: ['Qutlugh Bilge Kul Qaghan', 'Bayanchur', 'Bogu Qaghan'],
    ru: ['Кутлуг Бильге Кюль-каган', 'Моюн-чур', 'Бёгю-каган'],
    tr: ['Kutluk Bilge Kül Kağan', 'Moyun Çor', 'Bögü Kağan'],
  },
  karakhanid: {
    az: ['Satuq Buğra xan', 'Yusif Qədir xan', 'Tamğac Buğra xan'],
    en: ['Satuq Bughra Khan', 'Yusuf Qadir Khan', 'Tamghach Bughra Khan'],
    ru: ['Сатук Богра-хан', 'Юсуф Кадыр-хан', 'Тамгач Богра-хан'],
    tr: ['Satuk Buğra Han', 'Yusuf Kadir Han', 'Tamgaç Buğra Han'],
  },
  khwarazm: {
    az: ['Atsız', 'Əlaəddin Təkiş', 'Cəlaləddin Məngüberdi'],
    en: ['Atsiz', 'Ala ad-Din Tekish', 'Jalal ad-Din Mingburnu'],
    ru: ['Атсыз', 'Ала ад-Дин Текиш', 'Джелал ад-Дин Манкбурны'],
    tr: ['Atsız', 'Alaeddin Tekiş', 'Celaleddin Harezmşah'],
  },
  mamluk: {
    az: ['Qutuz', 'Sultan Baybars', 'Qalavun'],
    en: ['Qutuz', 'Baibars', 'Qalawun'],
    ru: ['Кутуз', 'Бейбарс', 'Калаун'],
    tr: ['Kutuz', 'Baybars', 'Kalavun'],
  },
  hephthalite: {
    az: ['Axşunvar', 'Toramana', 'Mihirakula'],
    en: ['Akhshunwar', 'Toramana', 'Mihirakula'],
    ru: ['Ахшунвар', 'Торамана', 'Михиракула'],
    tr: ['Ahşunvar', 'Toramana', 'Mihirakula'],
  },
  eldiguzid: {
    az: ['Şəmsəddin Eldəniz', 'Məhəmməd Cahan Pəhləvan', 'Qızıl Arslan'],
    en: ['Shams al-Din Eldiguz', 'Muhammad Jahan Pahlavan', 'Qizil Arslan'],
    ru: ['Шамс ад-Дин Эльдегиз', 'Мухаммед Джахан Пехлеван', 'Кызыл-Арслан'],
    tr: ['Şemseddin İldeniz', 'Cihan Pehlivan', 'Kızıl Arslan'],
  },
  egypt: {
    az: ['Xufu', 'III Tutmos', 'II Ramses'],
    en: ['Khufu', 'Thutmose III', 'Ramesses II'],
    ru: ['Хуфу', 'Тутмос III', 'Рамсес II'],
    tr: ['Keops', 'III. Thutmose', 'II. Ramses'],
  },
  poland: {
    az: ['I Boleslav', 'III Kazimir', 'III Yan Sobieski'],
    en: ['Bolesław I', 'Casimir III', 'John III Sobieski'],
    ru: ['Болеслав I', 'Казимир III', 'Ян III Собеский'],
    tr: ['I. Bolesław', 'III. Kazimierz', 'III. Jan Sobieski'],
  },
  hungary: {
    az: ['Arpad', 'I İştvan', 'Matyaş Korvin'],
    en: ['Árpád', 'Stephen I', 'Matthias Corvinus'],
    ru: ['Арпад', 'Иштван I', 'Матьяш Корвин'],
    tr: ['Arpad', 'I. István', 'Matyas Korvin'],
  },
  ayyubid: {
    az: ['əl-Adil', 'əl-Kamil', 'Səlahəddin'],
    en: ['al-Adil', 'al-Kamil', 'Saladin'],
    ru: ['аль-Адиль', 'аль-Камиль', 'Салах ад-Дин'],
    tr: ['el-Adil', 'el-Kâmil', 'Selahaddin Eyyubi'],
  },
  byzantium: {
    az: ['I Yustinian', 'II Vasili', 'XI Konstantin Paleoloq'],
    en: ['Justinian I', 'Basil II', 'Constantine XI Palaiologos'],
    ru: ['Юстиниан I', 'Василий II', 'Константин XI Палеолог'],
    tr: ['I. Justinianus', 'II. Basileios', 'XI. Konstantinos Palaiologos'],
  },
  sassanid: {
    az: ['I Ərdəşir', 'I Şapur', 'I Xosrov Ənuşirəvan'],
    en: ['Ardashir I', 'Shapur I', 'Khosrow I Anushirvan'],
    ru: ['Ардашир I', 'Шапур I', 'Хосров I Ануширван'],
    tr: ['I. Erdeşir', 'I. Şapur', 'I. Hüsrev Nuşirevan'],
  },
  babylon: {
    az: ['Nabonid', 'II Navuxodonosor', 'Hammurapi'],
    en: ['Nabonidus', 'Nebuchadnezzar II', 'Hammurabi'],
    ru: ['Набонид', 'Навуходоносор II', 'Хаммурапи'],
    tr: ['Nabonidus', 'II. Nebukadnezar', 'Hammurabi'],
  },
  assyria: {
    az: ['II Sarqon', 'Aşşurbanipal', 'III Tiqlatpalasar'],
    en: ['Sargon II', 'Ashurbanipal', 'Tiglath-Pileser III'],
    ru: ['Саргон II', 'Ашшурбанипал', 'Тиглатпаласар III'],
    tr: ['II. Sargon', 'Asurbanipal', 'III. Tiglat-Pileser'],
  },
  hittite: {
    az: ['I Şuppiluliuma', 'II Muvatalli', 'III Hattuşili'],
    en: ['Suppiluliuma I', 'Muwatalli II', 'Hattusili III'],
    ru: ['Суппилулиума I', 'Муваталли II', 'Хаттусили III'],
    tr: ['I. Şuppiluliuma', 'II. Muvatalli', 'III. Hattuşili'],
  },
  austria: {
    az: ['I Maksimilian', 'Frans İosif', 'Mariya Tereza'],
    en: ['Maximilian I', 'Franz Joseph', 'Maria Theresa'],
    ru: ['Максимилиан I', 'Франц Иосиф', 'Мария Терезия'],
    tr: ['I. Maximilian', 'Franz Joseph', 'Maria Theresia'],
  },
  sweden: {
    az: ['XI Karl', 'XII Karl', 'Qustav Adolf'],
    en: ['Charles XI', 'Charles XII', 'Gustavus Adolphus'],
    ru: ['Карл XI', 'Карл XII', 'Густав II Адольф'],
    tr: ['XI. Karl', 'XII. Karl (Demirbaş Şarl)', 'II. Gustav Adolf'],
  },
  portugal: {
    az: ['I Afonso', 'II Juan', 'I Manuel'],
    en: ['Afonso I', 'John II', 'Manuel I'],
    ru: ['Афонсу I', 'Жуан II', 'Мануэл I'],
    tr: ['I. Afonso', 'II. João', 'I. Manuel'],
  },
  netherlands: {
    az: ['Oranjlı Moris', 'II Vilhelm', 'III Vilhelm'],
    en: ['Maurice of Orange', 'William II', 'William III'],
    ru: ['Мориц Оранский', 'Вильгельм II', 'Вильгельм III'],
    tr: ['Oranjlı Maurits', 'II. Willem', 'III. Willem'],
  },
  georgia: {
    az: ['IV David', 'V Georgi', 'Kraliça Tamara'],
    en: ['David IV', 'George V', 'Queen Tamar'],
    ru: ['Давид IV', 'Георгий V', 'Царица Тамара'],
    tr: ['IV. David', 'V. Giorgi', 'Kraliçe Tamar'],
  },
  zulu: {
    az: ['Mpande', 'Setşivayo', 'Şaka Zulu'],
    en: ['Mpande', 'Cetshwayo', 'Shaka Zulu'],
    ru: ['Мпанде', 'Кечвайо', 'Чака'],
    tr: ['Mpande', 'Cetshwayo', 'Şaka Zulu'],
  },
  mali: {
    az: ['Mansa Süleyman', 'Sundiata Keyta', 'Mansa Musa'],
    en: ['Mansa Suleyman', 'Sundiata Keita', 'Mansa Musa'],
    ru: ['Манса Сулейман', 'Сундиата Кейта', 'Манса Муса'],
    tr: ['Mansa Süleyman', 'Sundiata Keita', 'Mansa Musa'],
  },
  inca: {
    az: ['Atahualpa', 'Tupak İnka Yupanki', 'Paçakuti'],
    en: ['Atahualpa', 'Tupac Inca Yupanqui', 'Pachacuti'],
    ru: ['Атауальпа', 'Тупак Инка Юпанки', 'Пачакутек'],
    tr: ['Atahualpa', 'Tupac Inca Yupanqui', 'Pachacuti'],
  },
  aztec: {
    az: ['İtskoatl', 'I Montesuma', 'II Montesuma'],
    en: ['Itzcoatl', 'Moctezuma I', 'Moctezuma II'],
    ru: ['Ицкоатль', 'Монтесума I', 'Монтесума II'],
    tr: ['Itzcoatl', 'I. Moctezuma', 'II. Moctezuma'],
  },
};

/** The three rulers of a state in a language (Azerbaijani if the language is missing) */
export function rulersOf(civ: CivId, lang: string): Three {
  const r = RULERS[civ];
  return r[(lang in r ? lang : 'az') as RulerLang];
}

/** A ruler index the civ really has (0…2), or undefined */
export function validRuler(r: unknown): number | undefined {
  const n = Number(r);
  return Number.isInteger(n) && n >= 0 && n <= 2 ? n : undefined;
}
