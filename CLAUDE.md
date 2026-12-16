# Top Potada — Claude devir notu

Bu dosya, uygulamada hangi Claude hesabı veya oturumu çalışırsa çalışsın kaldığı yerden devam edebilmesi için tutulur.
GitHub: `sviappdeveloper-sketch/top-potada`

## Çalışma kuralları (her oturumda uy)
- Kullanıcı kodlama bilmiyor ve Türkçe yazıyor. Türkçe ve sade cevap ver.
- Kullanıcı açıkça istemedikçe son kayıtlı sürümdeki hiçbir özelliği silme veya kaybetme. Değiştirmeden önce mevcut olanı diğer dallar dahil kontrol et. Kullanıcı daha önce lig işaretleri gibi ayrıntıların sonraki sürümde kaybolmasından şikâyet etti.
- Uygulamaları birbirine karıştırma. Bir uygulamanın Firebase, giriş veya mağaza ayarı değişirken diğerlerinin ayarına dokunma.
- Geliştirici adını her yerde tam olarak **Svi App Developer** diye yaz. Site sviapp.com, iletişim adresi iletisim@sviapp.com.
- Derlemeyi teslim ederken yalnızca APK dosyasının kendisini gönder. Zip, rar veya yanında başka dosya olmasın.
- Tüm testlerde (TestFlight ve Play) sitaresivi@icloud.com test kullanıcısı olarak ekli olsun.
- Mağaza ve konsol adımlarını (AdMob, Play Console, App Store Connect, Firebase) mümkün olduğunca kendin yap.
- Derlemeler ücretsiz yoldan, GitHub Actions ile yapılıyor. Codemagic dakikaları bitti.
- **Bu dosyayı güncel tut:** Her oturumun sonunda yaptığın işi tarihiyle "Son işlemler" bölümünün en üstüne ekle, "Bekleyen işler" bölümünü güncelle, sonra commit'leyip push'la.

## Uygulama durumu
- Basketbol oyunu, Android'de WebView olarak çalışıyor. Sürümler: Android üretimde **1.0.28** (kod 30, 16 Aralık'tan beri yayında), kapalı testte **1.0.30** (kod 32, Play Games kayıtlı); iOS **1.0.7** (derleme 117, TestFlight).
- **Otomatik testler (2026-12-07):** `tool/test_oyun.py` (Playwright): açılış, ana menü, menüdeki her bölüm (Kurallar, Online, Turnuva, Lig, Sıralama, İstatistik), tek oyunculu maçın açılması; sayfada JS hatası olursa kalır. `apk.yml` derlemeden önce çalıştırır; kalırsa APK/AAB üretilmez, kayıt `derleme-hatasi` dalına düşer. Yeni bölüm eklenince teste ekle.
- **Play'e otomatik yükleme (2026-12-07):** `apk.yml` (yalnız main, imzalı AAB varsa) AAB'yi Play **kapalı test (Alpha)** kanalına yükler ve incelemeye gönderir (`tool/play_yukle.py`). Anahtar dosyası YOK: Google Cloud **top-potada** projesinde Workload Identity havuzu `github` / OIDC sağlayıcı `github` (koşul `assertion.repository=='sviappdeveloper-sketch/top-potada'`), hizmet hesabı `play-yukleme@top-potada.iam.gserviceaccount.com` (yalnız bu depoya impersonation). Play Console'da bu hesap yalnız Top Potada için 'Uygulamaları test kanallarına yayınlama' izinli. Açık API'ler: androidpublisher, iamcredentials, sts. Sürüm notu `play-store/surum-notu.txt` (her sürümde güncelle). Yani **versionCode artır + main'e push = Play'e gider.** (Eskiden hafiz-kardesim deposundaki `play-yukle.yml` kullanılıyordu; artık gerek yok.)
- **Firebase Crashlytics (2026-12-07, Android 1.0.28 / iOS 1.0.6):** Firebase projesi top-potada. Android: `android/app/google-services.json` elle yazıldı (App ID 1:746866370670:android:dcfd70da61e4157cd21e7f, api_key = firebase-config.js'teki tarayıcı anahtarı, Firebase Installations ile denendi 200; oauth_client boş). Eklentiler google-services 4.4.2, crashlytics 3.0.2, firebase-bom 33.7.0; release'de `mappingFileUploadEnabled false`. iOS: `ios/Resources/GoogleService-Info.plist` elle (App ID 1:746866370670:ios:6cbea291f0c1974dd21e7f), project.yml'de SPM firebase-ios-sdk ≥11.6.0 FirebaseCrashlytics + Release'de dSYM betiği, AppDelegate `FirebaseApp.configure()`, PrivacyInfo'ya CrashData. Oyundaki JS hataları (index.html başındaki küçük betik, `error`/`unhandledrejection`) `TPAndroid.logErr` → Android `recordException`, iOS köprüsü `logErr` → `Crashlytics.record(error:)`. Raporlar: Firebase konsolu > Crashlytics. **ASC App Privacy'ye 'Crash Data' (bağlı değil, izleme yok) eklenmeli** (yapılmadıysa).
- App Store'da yayında; Çin anakarasında satıştan kaldırıldı. Google Play'de kapalı testte; kullanıcı imzalı AAB'yi Play'e telefonundan yüklüyor.
- Güncellemeler hem App Store'a hem Google Play'e gidiyor.
- AdMob reklamları ve Google ile giriş var. Yönetici hesabıyla giriş yapılınca reklam çıkmıyor. TestFlight'ta dış test grubu var.
- GitHub Actions iş akışları: `apk.yml`, `ios.yml`, `testflight.yml`, `asc-gonder.yml`, `pages.yml`.
- `test-apk.yml` (2026-12-15): `macera-harita` dalına push → testler + ekran görüntüleri + debug APK → `test-apk` dalına (TopPotada-deneme.apk, ekran/, test.log). Mağazaya hiçbir şey göndermez.
- Dallar: main, macera-harita (yeni sürüm, main'e alınmadı), test-apk (deneme APK çıktısı), takimlar (macera-harita'ya katıldı), apk, asc-gonder, dis-test, geri-tusu-reklam-yonetici, hesap-ayri-kayit, ios-surumu, oda-sirali-oyun, test-cift-pota, testflight.

## Kullanıcının önemli istekleri (kalıcı)
- Macera modu 100 level olmalı ve zorluk giderek artmalı.
- Basketpuan (BP) ve can kuralları: galibiyet 10 BP, beraberlik 3 BP, her 30 BP 1 can eder. Can **en fazla 10** olur ve hiçbir yolla 10'u geçmez. Turnuva veya ligde 1. olmak +2 can, ödüllü reklam izlemek +2 can verir.
- BP ve can sağ kenarda görünür, ☰ menüsü canın yanında durur (iPhone çentiğinin altında kalmamalı).
- Lig kademeleri Bronz, Gümüş, Altın ve Elmas. Altın ligdeki oyuncunun takma adının yanında 🥇, Elmas ligdekinin yanında 💎 görünür.
- Her hesabın canı, BP'si ve ilerlemesi ayrı tutulur.
- "Rakip bul" yalnızca gerçek oyuncuyla eşleşir. Kodla açılan online odada oyun sıralı oynanır ve herkes aynı sonucu görür.
- Online oda en fazla **5 kişi**. Lobide **"Odayı paylaş"** düğmesi var (telefonun paylaşım menüsü; bağlantı `https://sviappdeveloper-sketch.github.io/top-potada/?oda=KOD` web sürümünde kodu Katıl kutusuna yazar).
- **Tekrar oyna** da herkes yine aynı oyunda sırayla oynar: kurucu Başlat deyince sonuç ekranında kalanlar da otomatik katılır.
- Rakip oyundan ayrılırsa ya da bağlantısı **20 sn**'den uzun koparsa: 2 kişilikte kalan oyuncu hemen **kazanır**; kalabalık odada kopan oyuncu **atılır**, kalanlar devam eder. Kendi bağlantı 20 sn koparsa oyuncu oyundan çıkarılır (1 can gider).
- **Takımlar (klan):** Ana menüde "Takımlar". Üyeler takım kurar (ad + amblem, 6 haneli kod), kodla ya da listeden katılır. Lider kilitler (kilitliyken katılım lider onayıyla), istekleri kabul/ret eder, üye arayıp davet eder, üye çıkarır, çıkarılanı geri alır. En fazla 20 üye. Üyenin kazandığı her BP takım puanına eklenir. Can yardımı: üye 8 saatte bir can ister, takım arkadaşları gönderir (istek başına en fazla 5, kişi başı günde 10). Takım sohbeti; mesaja basılı tutunca küfür/hakaret şikayeti (reports koleksiyonu, 2 şikayette mesaj herkesten gizlenir), lider ya da yazan siler. Haftalık takımlar mücadelesi: 1. takım üyelerine +2, 2. takıma +1 can.
- Üst üste sayılarda yazılar çıkar: 3'te "Güzel", 4'te "Harika", 5'te "Efsane".
- Android geri tuşu ve yana kaydırma bir önceki menüye döner. Oyun içi menüde ses ve titreşim ayarları ile oyunu bitirme (puan kalmaz uyarısıyla) vardır.

## Son işlemler (en yeni en üstte)
- 2026-12-16: Play Games Hizmetleri açıldı (Play Console, Seyfullah'ın hesabıyla): proje kimliği **746866370670** (GCP top-potada), Kayıtlı oyunlar açık (yayından sonra kapatılamaz), İngilizce açıklama, kategori Spor, simge ve öne çıkan görsel yüklendi, Recall kapalı (ek şartlar kabul edilmedi). 5 Android kimlik bilgisi eklendi (paket com.toppotada.oyun; Play imzalama anahtarının SHA-1'i okunamadığı için tüm OAuth istemcileri: b8qn yükleme 9C:90, vddg debug D2:75, h921 F7:84, rjuf C5:DE, bjqm 2B:E2), proje **yayınlandı**. `build.gradle` varsayılan `gamesAppId` = 746866370670; Android 1.0.30 (kod 32) main'e push ile kapalı teste gitti. Üretimdeki 1.0.28'e dokunulmadı.
- 2026-12-16 02:35: Kullanıcı "Gönder" dedi. `macera-harita` main'e birleştirildi; apk.yml 1.0.29 (kod 31) AAB'yi Play kapalı teste (Alpha) yükleyip incelemeye gönderdi. testflight.yml elle tetiklendi: iOS 1.0.7 derleme 117 App Store Connect'e yüklendi (uyarı: Nisan 2027'den sonra iOS 27 SDK gerekecek). Üretimdeki 1.0.28 incelemesine dokunulmadı.
- 2026-12-16 (5): Bloklayıcılar atılan topa zıplar (`defenderWatch`): top 1.6 sn içinde gelecekse bakar; yetişebilecekse en az %92, biraz yüksekse (170 px'e kadar) %60 ihtimalle zıplar. Test eklendi, 44/44, sw tp-v10.
- 2026-12-16 (4): Kullanıcı bloklayıcıların "halay çeker gibi" aynı ve çok hızlı hareket ettiğini söyledi. `updateDefenders`: her bloklayıcının kendi faz kayması (`d.ph`) ve başlama zamanı var, hız 48–80 (boss 70–102), %45 ihtimalle yerinde durup ufak kıpırdıyor, sekme ve kol/bacak hareketi kendi zamanında. sw tp-v9, 43/43.
- 2026-12-16 (3): `macera-harita` dalında: bloklayıcılar atana göre rakip formalı (ben atarken Macera'da şehrin renginde, maçta rakibin renginde; rakip atarken benim formam ve karakterim; `defDress`/`dressDefenders`) ve pota ile oyuncu arasında serbest dolaşıyor (hrand ile deterministik, birbirinden 40 px uzak). 20+ farklı saha: yeni zeminler tartan, beton, mavi, iskele, karo; FLOOR_POOL'da toprak az; 7 açık gökyüzü tonu (`SKIES`, her birinin silüet rengi `T.sil`); güneş yalnız bazı sahalarda (`t.sun`, yeri değişiyor). Testler 43/43, sw tp-v8. Mağazaya gönderilmedi; kullanıcı "Gönder" deyince 1.0.29 (kod 31) / iOS 1.0.7 olarak gidecek.
- 2026-12-16: Aynı dalda (`macera-harita`) ikinci istek grubu:
  - Oyun alanı net: kullanıcı denedi, "ilk hali gibi silüet olsun" dedi. Artık tüm sahnelerde ilk sürümün krem gökyüzü (TIMES.ilk) ve güneşi var; şehir/mekân çizimleri themeBg'de tek renkli silüete (#966054, uzak .15, yakın .24) dönüyor, bulut yok. Gece levellerinin karartması ayrı katman (drawLevelFx), aynen duruyor. Oyuncu/pota/top çevresinde ince açık hale var.
  - Yeni engebeli zeminler: `yol` (çatlak asfalt, çukur, silik şerit) ve `patika` (parkta çakıllı yol). Sokak/park/meydan havuzlarına eklendi.
  - Engebeli zeminler: FLOORS'a `cim`, `toprak`, `tasli` (rough:1). FLOOR_POOL mekâna göre zemini seçer. Sekme fiziği düz kaldı (online tekrar izleme bozulmasın diye yalnız görünüş).
  - Çok uzak pota: FAR_LV (7 level) pota 380–480 px ötede; CAM önce oyuncuya yakın çekim, sonra ikisini birden gösterecek şekilde uzaklaşır (dokunmak atlatır). Atış gücü PWR, puan 1,5 kat.
  - Deniz/göl kıyısı: sahil ve park mekânlı, iki potasız, uzak olmayan Macera levellerinde potanın arkası su (`theme.water` deniz/gol, SHORE, WATER_Y). Bu levellerde zemin hep çim/toprak/taşlı. Top suya düşünce batar, halka halka dalga ve damla çıkar, `splash` sesi (ses_uret.py'ye eklendi, diğer sesler değişmedi). Su ekrana sığmazsa sahne sabit hafif uzaklaşır (camShore).
  - Oyuncu ayarları (ana menü ve hesap ekranı): 9 karakter (CHARS), forma rengi, desen (düz/şerit/çizgili/iki renk), ikinci renk, numara. `store('chr')`, `store('kit')`. Macera, bilgisayar maçları ve antrenmanda görünür; online ve aynı telefonda renk sıraya göre.
  - Düzeltme: engebeli zeminde eksi modül yüzünden negatif elips yarıçapı (çizim döngüsünü durduruyordu), `pmod` ile düzeldi.
  - Testler 37/37. sw.js tp-v7.
- 2026-12-15/16: Kullanıcının büyük güncelleme isteği `macera-harita` dalında yapıldı (main'e push EDİLMEDİ; main'e push Play Alpha'ya yükler). Takımlar dalı bu dala katıldı. Yapılanlar:
  - Macera dünya haritasına döndü: 20 şehir × 5 level (CITIES), uçak geçişi, her levelde şehir silueti/zemin/pota/gün saati değişiyor (makeTheme/levelTheme). 20 levelde 3 sn'de yer değiştiren pota (`jump`), bazılarında tek topla en çok basket (`oneBall`, süre boyunca top geri gelir).
  - Lig 10 takım (LG_TEAMS, 9 hafta, son 2 düşer; başlamamış 8'lik lig 10'a çevrilir), her maçta farklı saha (matchTheme).
  - Can dolumu 10'da durur; şampiyonluk canları 10'u aşabilir (addLives(n,true), üst sınır 99). Macerada 3★ +10 BP, 2★ +5, 1★ 0.
  - Sesler: `tool/ses_uret.py` ile üretilen örnek sesler `public/sesler.js` (base64 mp3), yoksa eski sentez sesler. sw.js tp-v4.
  - Bulut kayıt: Android Play Games Saved Games (`games_app_id` boşsa kapalı; `-PgamesAppId=` ile verilir), iOS iCloud KVS (testflight.yml/ios_signing.py ICLOUD yeteneğini açar). Çıkışta önce buluta yaz, sonra cihazdaki kaydı sil. Android allowBackup=false.
  - Test kancası `?test=1` → `window.__tpEval`. test_oyun.py 28/28 geçti.
- 2026-12-15: Kullanıcı "üretim kabul edildi, yayınla" dedi. Play Console'dan (Seyfullah'ın hesabıyla): üretim kanalına 178 ülke/bölge (tümü) eklendi, kitaplıktaki 30 (1.0.28) AAB ile üretim sürümü oluşturuldu (sürüm notu surum-notu.txt ile aynı), Yayın özeti'nden 3 değişiklik incelemeye gönderildi. Önce API ile denendi (`play-uretim` dalı, `tool/play_uretim.py`): hizmet hesabı üretime commit edemedi (403); o dal artık gereksiz, silinebilir.
- 2026-12-07: Gemini işçi düzeni kuruldu: `AGENTS.md`, `GEMINI.md`, `docs/ARCHITECTURE.md` eklendi. Claude mimar; işler `gemini-task` etiketli issue olarak (İngilizce) açılır, Gemini/Jules `gemini/` ile başlayan dalda PR açar, Claude inceler, kullanıcı birleştirir. Mimari değişince `docs/ARCHITECTURE.md` de güncellenir.
- 2026-12-07 14:50: Gizlilik beyanları kontrol edildi: App Store'da 'Crash Data' ve Play Veri güvenliği'nde 'Kilitlenme günlükleri' zaten vardı; değişiklik gerekmedi.
- 2026-12-07: Kullanıcı (Bulmaca Sayfası oturumundan) "diğer uygulamaları da sırayla kur" dedi: Top Potada'ya otomatik testler, Play'e otomatik yükleme (Workload Identity, yukarı bak) ve Crashlytics (Android + iOS) eklendi. Sürüm Android 1.0.28 (kod 30), iOS 1.0.6. Oyunun kendisinde değişiklik yok (yalnız hata yakalayıcı betik ve sw.js tp-v3).
- 2026-12-01: Kullanıcı isteğiyle mağazalara gönderildi. Play: 1.0.27 (kod 29) kapalı test (alpha) kanalına yüklendi (hafiz-kardesim deposundaki `play-yukle.yml`, uygulama=top-potada). iOS: whatsNew metni ve açıklamadaki "5 kişiye kadar online oda" güncellendi, main'e push ile `asc-gonder.yml` çalıştı, 1.0.5 (derleme 115) **Apple incelemesine gönderildi**. Uygulama bilgileri (ad/alt başlık) 409 verdi; yayındaki sürümde değiştirilemediği için zararsız.
- 2026-11-30: **Takımlar** eklendi (`takimlar` dalında, main'e alınmadı). Kod `public/index.html` içinde "TAKIMLAR (klan)" bölümü. Veri: `teams/{KOD}` (yalnız lider yazar; ban/ok/inv haritaları, değer >0 etkin), `teams/{KOD}/msg`, `teams/{KOD}/help/{uid}`, `reports`; oyuncu kaydında `tm` {id, at, p}, `treq`, `tw`/`tw0` (haftalık katkı). `firestore.rules` güncellendi ama **Firebase'e yüklenmedi** (tarayıcı eklentisi bağlı değildi, emülatör indirilemedi).
- 2026-11-29: Lobide iki kurucu hatası düzeltildi: kurucu daveti paylaşırken uygulamadan çıkınca 20 sn sonra diğeri kurucu oluyordu, geri dönünce ikisi de kurucu görünüyordu. Artık odaya önce giren kurucu kalır, diğeri sıradan oyuncuya döner. Aynı hesap aynı odaya ikinci cihaz/sekmeden giremez. Not: uygulama ile tarayıcı ayrı oyuncu sayılır; kendi davet bağlantını tarayıcıda açıp Katıl'a basarsan ikinci oyuncu olarak girersin.
- 2026-11-29: Online oda (Android 1.0.27, iOS 1.0.5):
  - Kasma: skor tablosu her karede yeniden hesaplanıyordu (150 ms önbellek), izleme kaydı her karede çözülüyordu; ekran yoğunluğu en fazla 2 kat, oyun sırasında kareler yavaşsa kendiliğinden düşer (telefonda `atmaya-devam-dprcap` olarak hatırlanır); gökyüzü geçişi önbellekte.
  - Tekrar oyunda kurucu tek başına başlıyordu (diğeri sonuç ekranındayken) → artık Başlat herkesi dahil eder, sonuç ekranındakiler otomatik katılır. Oyuncunun `pg` alanı hangi oyunda olduğunu gösterir; eski oyunun skoru sayılmaz.
  - `backend.js` FsRoom: kalp atışı 4 sn, 20 sn haber gelmeyen düşer (her saniye kontrol). Kendi yazmalarımız sunucudan onay almıyorsa (`linkDownMs`) kimse düşürülmez; 20 sn'yi geçerse biz oyundan atılırız.
  - Rakip ayrılınca hemen galibiyet (`walkover`), kalabalıkta kopan atılır (`onGone`), oda 5 kişi, Odayı paylaş (Android `TPAndroid.share`, iOS `share` köprüsü, yoksa navigator.share / panoya kopyala), `?oda=` davet bağlantısı.
- 2026-11-24: Can en fazla 10 oldu ve hiçbir yolla 10'u geçmiyor (Android 1.0.26).
- 2026-11-24: Can 10'a çıkarıldı. Bronz bilgisayar ligindeki rakip 130–220 puan atıyor (Android 1.0.25).
- 2026-11-23: Güvenlik: takma ad uzunluğu, lig seviyesi ve oda adı için sınırlar eklendi.
- 2026-11-23: Android'de dikey ekran zorunluluğu kaldırıldı (Play'in tablet/PC uyarısı yüzünden).
- 2026-11-23: Mağaza sürümleri iOS 1.0.4 ve Android 1.0.24 oldu. Online odada sıralı oyun ve ortak sonuç geldi. App Store gönderimi, incelemedeki eski gönderimi geri çekip yenisini gönderiyor.
- 2026-11-21: Her hesabın kendi canı/BP'si, reklamla +2 can, Güzel/Harika/Efsane yazıları eklendi. iOS 1.0.3 çıktı.

## Bekleyen işler / kontrol edilecekler
- 1.0.30 (kod 32) Play kapalı test incelemesi ve iOS 1.0.7 (derleme 117) TestFlight işlemesi: sonucu konsollardan kontrol et. Kapalı testte Play Games kaydını dene (Ayarlar'dan giriş, kaydet/geri yükle). Onaylanınca üretime de 1.0.30 çıkarılabilir (kullanıcı isterse).
- **iCloud:** ilk TestFlight derlemesinde ICLOUD_OK=1 olduğunu kontrol et; olmazsa developer.apple.com'da com.toppotada.oyun için iCloud'u elle aç.
- iOS 1.0.5 incelemede (1 Aralık'ta gönderildi); sonucu App Store Connect'ten kontrol et. `app-store/metadata.json` içindeki whatsNew'i şu metinle güncelleyip main'e push'lamak asc-gonder'i tetikler: "• Online oda artık 5 kişilik; “Odayı paylaş” ile davet gönder. • Tekrar oyunda herkes yine aynı oyunda, sırayla oynuyor. • Rakip oyundan ayrılırsa ya da bağlantısı 20 saniyeden uzun koparsa oyunu sen kazanırsın; kalabalık odada kopan oyuncu atılır. • Online oyunda bazı telefonlardaki kasma giderildi." Açıklamadaki "4 kişiye kadar online oda" → 5.
- **Takımlar:** `takimlar` dalındaki `firestore.rules`'u Firebase konsolunda (top-potada → Firestore → Kurallar) önce Kurallar Deneme Alanı ile test et, sonra yayınla; dal artık macera-harita'ya katıldı.
- Davet linkinin uygulamayı açması (Android App Links + iOS Universal Links, sviapp.com'a doğrulama dosyaları) — kullanıcı istedi, takımlardan sonra yapılacak.
- Android 1.0.26'nın Play'e, iOS güncellemesinin App Store'a gönderilme durumunu konsollardan kontrol et.
