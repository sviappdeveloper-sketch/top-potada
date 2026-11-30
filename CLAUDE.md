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
- Basketbol oyunu, Android'de WebView olarak çalışıyor. Sürümler: Android **1.0.27** (kod 29), iOS **1.0.5** (mağazada şu an 1.0.4).
- App Store'da yayında; Çin anakarasında satıştan kaldırıldı. Google Play'de kapalı testte; kullanıcı imzalı AAB'yi Play'e telefonundan yüklüyor.
- Güncellemeler hem App Store'a hem Google Play'e gidiyor.
- AdMob reklamları ve Google ile giriş var. Yönetici hesabıyla giriş yapılınca reklam çıkmıyor. TestFlight'ta dış test grubu var.
- GitHub Actions iş akışları: `apk.yml`, `ios.yml`, `testflight.yml`, `asc-gonder.yml`, `pages.yml`.
- Dallar: main, apk, asc-gonder, dis-test, geri-tusu-reklam-yonetici, hesap-ayri-kayit, ios-surumu, oda-sirali-oyun, test-cift-pota, testflight.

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
- **Takımlar:** `takimlar` dalındaki `firestore.rules`'u Firebase konsolunda (top-potada → Firestore → Kurallar) önce Kurallar Deneme Alanı ile test et, sonra yayınla; ardından dalı main'e al, sürümü artır (Android 1.0.28, iOS 1.0.6), APK ve TestFlight derle.
- Davet linkinin uygulamayı açması (Android App Links + iOS Universal Links, sviapp.com'a doğrulama dosyaları) — kullanıcı istedi, takımlardan sonra yapılacak.
- iOS 1.0.5 TestFlight'a yüklendi; kullanıcı iki telefonda deneyip onay verince App Store incelemesine gönder. `app-store/metadata.json` içindeki whatsNew'i şu metinle güncelleyip main'e push'lamak asc-gonder'i tetikler: "• Online oda artık 5 kişilik; “Odayı paylaş” ile davet gönder. • Tekrar oyunda herkes yine aynı oyunda, sırayla oynuyor. • Rakip oyundan ayrılırsa ya da bağlantısı 20 saniyeden uzun koparsa oyunu sen kazanırsın; kalabalık odada kopan oyuncu atılır. • Online oyunda bazı telefonlardaki kasma giderildi." Açıklamadaki "4 kişiye kadar online oda" → 5.
- Android 1.0.27 AAB'sini kullanıcı Play'e yükleyecek.
- Android 1.0.26'nın Play'e, iOS güncellemesinin App Store'a gönderilme durumunu konsollardan kontrol et.
