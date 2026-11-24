# Google Play — buraxılış

## Hazır olanlar (bu repoda)
- `app.json`: paket adı `net.ocaq.tengri`, versionCode 1, ikonlar, splash
- `eas.json`: `production` profili Play üçün `.aab` yığır
- `store/icon-512.png`, `store/feature-graphic-1024x500.png`
- Məxfilik siyasəti: https://api.ocaq.net/ramilisaugur/privacy (server yenilənəndən sonra)
- Hesab silmə: tətbiqdə (Əsas ekran → Hesabı sil) və https://api.ocaq.net/ramilisaugur/delete-account

> Paket adı (`net.ocaq.tengri`) Play-ə ilk yükləmədən sonra **dəyişmir**. Başqa ad istəyirsənsə, ilk build-dən əvvəl `app.json`-da dəyiş.

## Addımlar
1. **Server-i yenilə** (yeni araşdırmalar, bina səviyyələri, hesab silmə, /privacy). `server/deploy.sh` ilə.
2. **Expo hesabı:** https://expo.dev — qeydiyyat, sonra kompüterdə:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init          # layihəni Expo hesabına bağlayır (app.json-a projectId yazır)
   npx eas-cli@latest build -p android --profile production
   ```
   İmza açarını (keystore) EAS özü yaradır və saxlayır. Build bitəndə `.aab` faylının linki verilir.
3. **Google Play Console:** https://play.google.com/console — birdəfəlik 25$ ödəniş.
   - "Create app" → ad: *Tengri: Rise of Khans*, Oyun, Pulsuz
   - İlk `.aab` faylını **əl ilə** yüklə (Google API ilk yükləməni qəbul etmir): Testing → Closed testing → Create release
4. **Şəxsi hesab (2023-cü il 13 noyabrdan sonra açılıbsa):** production-dan əvvəl **12 testçi 14 gün ardıcıl** qapalı testdə olmalıdır. Təşkilat (şirkət) hesabında bu şərt yoxdur.
5. Sonrakı versiyalar: `npx eas-cli@latest submit -p android` (Play Console → Setup → API access → service account açarını `google-play-key.json` kimi layihə qovluğuna qoy; bu fayl git-ə düşmür).

## Mağaza mətni

**Ad (30):** Tengri: Rise of Khans

**Qısa təsvir (80):**
- AZ: Türk xaqanlıqları və dünya imperiyaları ilə növbəli strategiya oyunu
- EN: Turn-based strategy with Turkic khaganates and world empires

**Tam təsvir (AZ):**
Tengri: Xaqanların Yüksəlişi — türk xaqanlıqları və dünya imperiyaları haqqında növbəli strategiya oyunu.

• 22 xalq və tarixi hökmdar: Atilla, Mete Xan, Fatih Sultan Mehmet, Şah İsmayıl, Bilgə Xaqan, Alp Arslan, Əmir Teymur, Tomris, İsgəndər, Sezar, Napoleon və başqaları
• Hər xalqın öz xüsusi əsgəri: Yeniçəri, Qızılbaş, Börü atlısı, Legioner, Samuray...
• 6 qollu, 63 araşdırmalı ağac: Torpaq, At, Meşə, Dağ, Dəniz, Dövlət — casuslarla düşməni izlə
• İqtisadiyyat: tarla, ovçu daxması, odunçu, daş ocağı, qızıl mədəni — binaları və limanları 3 səviyyəyə yüksəlt, gəmiləri böyüt, kəndliləri işə göndər
• Hamı eyni anda planlaşdırır, tur sonunda hər şey canlı oynanır
• Müharibə dumanı, sərkərdələr, kral ölümü və üsyan
• Kompüterə qarşı, bir telefonda 2–8 nəfər və ya dostlarla online

**Full description (EN):**
Tengri: Rise of Khans is a turn-based strategy game about the Turkic khaganates and the great empires of the world.

• 22 civilizations with historical rulers — Attila, Modu Chanyu, Mehmed the Conqueror, Shah Ismail, Bilge Khagan, Alp Arslan, Timur, Tomyris, Alexander, Caesar, Napoleon and more
• Unique units for every nation: Janissary, Qizilbash, Legionary, Samurai…
• A 63-tech research tree in six branches — follow your rivals with spies
• Build farms, hunting lodges, lumber camps, quarries and gold mines, upgrade them and your ports to level 3, upgrade your ships and put your villagers to work
• Everyone plans at the same time; each round plays out live
• Fog of war, generals, and rebellion when your king falls
• Play against the computer, pass-and-play with 2–8 players, or online with friends

**Kateqoriya:** Oyun → Strategiya · **Teqlər:** strategiya, növbəli, tarix

## Data safety (Məlumat təhlükəsizliyi) cavabları
- Məlumat toplanır? **Bəli** (yalnız online hesab üçün)
  - Şəxsi məlumat → **E-poçt ünvanı**, **İstifadəçi adı (User IDs)**: toplanır, paylaşılmır, məqsəd: *Hesab idarəsi*
  - Tətbiq fəaliyyəti → *Digər istifadəçi məzmunu* (online oyun əmrləri): toplanır, paylaşılmır, məqsəd: *Tətbiqin funksionallığı*
- Məlumat ötürülərkən şifrələnir? **Bəli** (HTTPS)
- İstifadəçi məlumatın silinməsini istəyə bilər? **Bəli** — link: https://api.ocaq.net/ramilisaugur/delete-account
- Reklam: **yoxdur** · Tətbiqdaxili ödəniş: **yoxdur**

## Digər formalar
- **Content rating (IARC):** Zorakılıq → "fantastik/cizgi zorakılığı" (fiqurlar döyüşür, qan yoxdur). İstifadəçilər bir-biri ilə ünsiyyət qurur? → online oyunda yalnız adlar görünür, söhbət yoxdur.
- **Target audience:** 13+ (uşaqlar üçün olmasa, Families siyasəti tətbiq olunmur)
- **Ads:** Yox
- **App access:** online hissə hesab tələb edir → test hesabının istifadəçi adı və şifrəsini Google-a ver

## Lazım olan, amma hələ olmayan
- **Ən azı 2 telefon ekran görüntüsü** (16:9 və ya 9:16, 1080px+). Oyunu aç, xəritə, araşdırma ağacı və xalq seçimi ekranlarının şəklini çək.
