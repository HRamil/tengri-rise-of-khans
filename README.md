# 🐺 Tengri: Rise of Khans
**Xaqanların Yüksəlişi** — türk xaqanlıqları haqqında telefon üçün strategiya oyunu (React Native + Expo).

Polytopia kimi növbəli xanalı xəritə, Age of Empires kimi iqtisadiyyat və tarixi hökmdarlar.

## İşə salmaq

```bash
npm install
npx expo start        # telefonda Expo Go ilə QR kodu oxut
npm run simulate      # kompüter vs kompüter oyunlar: xəta yoxlaması və xalq balansı
npm run typecheck
```

## Oyun rejimləri

- **Kompüterə qarşı**
- **Bir telefonda (hotseat):** 2-8 oyunçu bir telefonda; hər oyunçu öz növbəsində telefonu götürür, ancaq öz dumanını və öz tur nəticəsini görür
- **Online:** öz serverində (bax [`server/`](server/README.md)) — oyun yarat, 6 rəqəmli kodu dostlarına göndər, tur vaxtı (1 dəq … 24 saat, limitsiz), turu server həll edir, hər kəs ancaq gördüyünü alır

## Versiya 0.1-də olanlar

- **8 xalq:** Avropa Hunları (Atilla), Böyük Hun (Mete Xan), Osmanlı (Fatih), Səfəvi (Şah İsmayıl), Göytürk (Bilgə Xaqan), Səlcuqlu (Alp Arslan), Teymurilər (Əmir Teymur), Qızıl Orda (Batu Xan) — hər birinin öz vahid göstəriciləri, başlanğıc və xüsusi araşdırmaları, xüsusi vahidi (Yeniçəri, Qızılbaş, Börü atlısı, Qulam, Döyüş fili, Qıpçaq atlısı)
- **Dünya imperiyaları:** Massagetlər (Tomris), Əhəmənilər (Kir II), Makedoniya (İsgəndər), Roma (Yuli Sezar), Fransa (Napoleon) — xüsusi vahidlər: Saka atlı oxçusu, Ölümsüzlər, Falanqa, Legioner, İmperator qvardiyası
- **Yeni imperiyalar:** Babur İmperiyası (Baburlular), Maratha (Şivaji), Rusiya (I Pyotr), İspaniya (V Karl), Prussiya (Böyük Fridrix), İngiltərə (I Elizabet), Çin (Qin Şi Huanq), Monqollar (Çingiz Xan), Yaponiya (Oda Nobunaqa) — xüsusi vahidlər: Kazak, Konkistador, Qrenadir, Bargir, Uzun yaylı oxçu, Çukonu, Keşik, Samuray
- Hər hökmdarın öz SVG portreti var (cəmi 22 xalq)
- Hər oyunda 3 təsadüfi rəqib
- **Tur sistemi:** hamı eyni anda planlaşdırır; tur bitəndə əmrlər oyunçu ardıcıllığı ilə icra olunur və canlı göstərilir. Ardıcıllıq hər raund fırlanır
- **Kəndlər:** boş kəndə əsgər apar, növbəti tur "Tut" bas (Hunlar gəldiyi turda tutur)
- **Limitlər:** hər şəhər `səviyyə + 1` kəndli və ayrıca `səviyyə + 1` əsgər yeri verir (bütün şəhərlər toplanır). Kəndli binalardan az olur, hansı binada işləyəcəyini sən seçirsən. Kral və sərkərdələr sayılmır
- **Resurslar:** 🍖 ət, 🪵 taxta, 🪨 daş, 🪙 qızıl. Heyvan və meyvə öz-özünə heç nə vermir: öz ərazində bina tikirsən (ovçu daxması, meyvə bağı, tarla, odunçu, daş ocağı, qızıl mədəni, balıqçılıq) və binaya **kəndli göndərirsən**. Kəndlisiz bina qazanc vermir. Kəndlilər bütün imperiyanın ortaq hovuzudur: şəhərdə hazırlanır və istənilən boş kəndli öz torpağındakı istənilən binaya göndərilə bilər. Tarla 2 turda yetişir
- **Araşdırma** qızılla: 6 qol (Torpaq, At, Meşə, Dağ, Dəniz, Dövlət), 53 araşdırma, hökmdarın ətrafında dairəvi ağac. Qiymət: səviyyə × 2 + (şəhər − 1) + hər 2 araşdırmaya +1; Yazı və Mədrəsə ucuzlaşdırır
- **Bina səviyyələri:** hər iqtisadi bina 3 səviyyəlidir; araşdırma səviyyəni açır, hər binanı ayrıca resursla yüksəldirsən (tarla 2→3→5 ət, qızıl mədəni 3→4→6 qızıl...)
- **Şəkillər:** 20 hökmdarın rəsm portreti və xəritədə bina/heyvan şəkilləri (`assets/portraits`, `assets/map`); şəkli olmayanlar vektorla çəkilir
- **Hesab silmə** tətbiqdə və serverin `/delete-account` səhifəsində, məxfilik siyasəti `/privacy`-də
- **Play Market:** bax [`store/PLAY_STORE.md`](store/PLAY_STORE.md)
- **Yollar:** yolda hərəkət 2 qat sürətli; paytaxta yolla bağlı şəhər əlavə qızıl verir
- **Kral:** öləndə 3 tur üsyan — heç bir əmr, qazanc, tikinti yoxdur; sonra paytaxtda (paytaxt yoxdursa ən güclü şəhərdə) qayıdır
- **Sərkərdələr:** şəhər 4-cü səviyyəyə çatanda tarixi sərkərdə gəlir (Bleda, Ellak, Barbaros, Allahverdi Xan...). Ölən sərkərdə qayıtmır
- **Döyüş:** Polytopia düsturu, nizəçi atlıya, atlı oxçuya, oxçu piyadaya üstün; şəhərdə müdafiə bonusu, divar 3 qat
- **Müharibə dumanı:** xəritə buludla örtülüdür, vahidlər və şəhərlər ətrafı görür. Görünməyən rəqib vahidləri və onların sakit hərəkətləri (tikinti, araşdırma) gizlidir; döyüş, şəhər tutma və kral ölümü hamıya bəlli olur. Kompüter də ancaq gördüyünü bilir və kəşf edir
- Oyun ancaq kralla başlayır: kəndliləri (🍖2) və əsgərləri şəhərdə özün hazırlayırsan
- Xəritə vektor qrafika ilə çəkilir (3D xana blokları, ağaclar, dağlar, heyvanlar, binalar, şəhərlər, bulud dumanı, hər vahid növü üçün Polytopia tərzli fiqurlar, binalarda işləyən kəndlilər və can zolaqları); barmaqla sürüşdürmə, iki barmaqla böyütmə, ＋/－ və 🎯 (paytaxta qayıt) düymələri
- **Qələbə:** hamını məğlub et və ya 30 turdan sonra ən çox xal

## Struktur

```
src/game/      oyun mühərriki (təmiz TypeScript, UI-dan asılı deyil)
  types.ts     məlumat tipləri
  civs.ts      xalqlar, hökmdarlar, sərkərdələr, səviyyələr
  techs.ts     araşdırma ağacı
  rules.ts     hərəkət, döyüş, ərazi, gəlir
  turn.ts      turun həlli (eyni vaxtda plan → ardıcıl icra)
  ai.ts        kompüter rəqib
  mapgen.ts    xəritə yaradılması
src/app/       ekranlar (Expo Router)
src/components izometrik xəritə
```

## Növbəti addımlar

- Qalan xalqlar (Nadir Şah, Ağqoyunlu, Qaraqoyunlu, Hannibal, Səlahəddin, Osmanlıdan əvvəlki bəyliklər)
- Səviyyələr (2-ci və 3-cü səviyyə qəhrəmanları, pullu açılış)
- Reytinqli online oyunlar, bildirişlər, kampaniyalar (Çaldıran, Ankara, Malazgird)
- Animasiyalar (vahid hərəkəti, döyüş effektləri), səs və musiqi
