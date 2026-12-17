# Bluma Wrapped 2026: UI/UX tasarımı

## 1. Görevin

Kıdemli bir mobil ürün tasarımcısı olarak Bluma'nın yıl sonu özetini tasarla: kullanıcının Bluma'daki 2026'sını anlatan, Instagram hikâyesi gibi kaydırılan ve her kartı tek başına paylaşılabilen bir deneyim.

**Son tarih sıkı:** Wrapped 20 Aralık'ta uygulama güncellemesiyle (OTA) yayında olmalı. Tasarım en geç 10 Aralık'ta bitmeli. Tek tur çalış, ama sonunda dur ve geri bildirimimi bekle; küçük düzeltmeler için bir kısa tur daha olacak.

Çıktın doğrudan React Native (Expo) ile kodlanacak. Güzel olduğu kadar uygulanabilir olsun: gerçek boyutlar, gerçek durumlar, gerçek Türkçe metinler. Her kararın yanına kısa bir gerekçe yaz.

Ekte bugünkü uygulamanın ekran görüntüleri var: Ana Sayfa, profil, bildirimler ve bugünkü paylaşım kartı ekranı. Wrapped'in uygulamaya nereden girdiğini ve paylaşım akışını bunlara göre çiz.

## 2. Bluma nedir

- Türkçe hikâye okuma ve yazma topluluğu. Wattpad kültüründen gelen okur ve yazarlar için kuruldu. Ücretsiz, reklamsız, jetonsuz.
- 2026'da yayına çıktı. Yaklaşık 1.500 kayıtlı kullanıcı, 135 yayında hikâye. Kitle genç, okumaların önemli bir kısmı gece yarısından sonra.
- İlk 1.000 üyeye "Kurucu 1000" rozeti verildi. Topluluk küçük ama sıcak; insanlar birbirini tanıyor.
- Wrapped'in iki işi var:
  1. **Kullanıcıya kendini görülmüş hissettirmek:** "Bluma'da benim de bir yılım vardı."
  2. **Instagram'da Bluma'yı tanıtmak:** paylaşılan her kart güzel olmalı ve Bluma'yı bilmeyen birine ne olduğunu anlatmalı.

## 3. Kartlar ve veriler

**Bağlayıcı kural: yalnızca aşağıdaki veriler var.** Veri kontrol edildi. Listede olmayan bir veriye dayanan kart tasarlama. Özellikle şunlar **yok ya da güvenilmez**, kullanma: okuma süresi, okunan bölüm sayısı, okuma serisi, alıntılar, en çok okunan saat, XP, rütbe, haftalık görev geçmişi.

6-8 kart. Sıra ve gruplama senin kararın; önerin gerekçeli olsun.

**Her kullanıcı için:**
- **Bluma'ya katıldığı gün** ("İlk gününden beri X gün"). Bazı eski hesaplarda tarih yok; o zaman bu kart atlanır.
- **Uğradığı hikâye sayısı.** Dikkat: bu "okuduğu" değil "açtığı" hikâye sayısı (hikâye sayfasını açmak da sayılıyor). Metinde "okudun" deme; "X hikâyenin kapağını araladın", "X hikâyeye uğradın" gibi dürüst bir dil kur.
- **En sevdiği tür:** en çok uğradığı tür. Tür rengini kullan.
- **En çok uğradığı yazar:** adı ve avatarı (kullanıcının kendi hikâyeleri hariç).
- **Takip ettiği yazar sayısı** (bu yıl takip ettikleri).
- **Bıraktığı beğeni sayısı** (hikâye, bölüm ve yorum beğenileri toplamı).
- **Yazdığı yorum sayısı.**
- **Kurucu 1000 rozeti:** üye numarası 1-1000 arasındaysa. Bu kart özel olsun: "Bluma'nın ilk 1000 kişisinden birisin. #347" gibi, üye numarasıyla. Rozeti olmayanlar bu kartı görmez.

**Yazarsa ek olarak:**
- Yayınladığı hikâye sayısı ve toplam bölüm sayısı.
- Okur sayısı (hikâyelerini açan farklı kişi sayısı, kendisi hariç).
- Takipçi sayısı (bu yıl kazandıkları).

**Son kart, herkes için: topluluk kartı.** "Bluma'nın 2026'sı": toplam üye (yaklaşık 1.500, kesin sayı yayından önce girilecek), yayınlanan hikâye (135). Kullanıcıya bu hikâyenin parçası olduğunu söylesin.

**Kartlar sayılardan ibaret olmasın.** Her sayıya bir yorum eşlik etsin, sıcak ve hafif esprili: "128 beğeni. Cömertsin." gibi. Yorum metinlerini de yaz; sayı aralıklarına göre değişen 2-3 varyant öner.

## 4. Az etkileşimli kullanıcı da utanmasın

Kullanıcıların çoğu az etkileşimde bulundu. Wrapped bu kişileri küçük düşürmemeli:
- **Az veri:** tek hikâyeye uğramış birine "Sadece 1 hikâye" değil, "Bluma'daki ilk yılın" tonu. Değeri sıfır olan kartı gösterme, atla.
- **Yazar olmayan:** yazar kartları hiç görünmez. Yazar olmayan biri eksik bir şey olduğunu hissetmemeli.
- **Bu ay katılan:** kısa ve sıcak bir sürüm, "Hoş geldin, 2027 senin yılın olabilir" tonu.
- **Okuru olmayan yazar:** "0 okur" yazma. "İlk hikâyeni yayınladın, çoğu insan bunu hiç yapmaz" tonu.

Bu dört durumun hepsini çiz. Kart sayısı 3'e kadar düşebilir; az kartlı akış da eksik değil, bütün görünmeli.

## 5. Deneyim

- **Giriş:** Ana Sayfa'da "Okumaya Devam Et"in üstünde bir Wrapped giriş kartı. Yayın günü bir bildirim: "2026'n hazır." İkisini de çiz.
- **Gezinme:** tam ekran, Instagram hikâyesi gibi. Üstte kart sayısı kadar ilerleme çubuğu; sağa dokun ileri, sola dokun geri, basılı tut duraklat, aşağı kaydır kapat. Kartlar kendiliğinden ilerlesin (yaklaşık 6 sn), sayı ve yazı belirmesi animasyonlu olabilir.
- **Paylaşım:** her kartta "Paylaş". Instagram Story (9:16) ve kaydet. Paylaşılan görselde Bluma logosu, kullanıcı adı ve "Bluma'da oku" çağrısı olsun.
- **Bilinen kısıt:** Instagram hikâyeye uygulamanın bağlantı etiketi koymasına izin vermiyor. Bağlantı panoya kopyalanıyor, kullanıcı "Bağlantı" etiketine yapıştırıyor. Paylaşım anında bunu tek satırla, nazikçe anlat.
- **Gizlilik:** "En çok uğradığın yazar" kartında başka bir kullanıcının adı ve avatarı var. Paylaşım görselinde bu kişinin adını gösterip göstermeme seçeneği olsun (varsayılan gösterilir). Gizli hesaplı yazarlar bu kartta yer almaz.
- **Kapanış:** son karttan sonra "Tekrar izle" ve "Tümünü paylaş" (kartları tek tek kaydetme).
- **Misafir:** giriş yapmamış kullanıcı giriş kartını görür, dokununca "Kendi yılını görmek için giriş yap" kapısı açılır.
- **Erişilebilirlik:** "Hareketi azalt" açıksa animasyonlar yerine sade geçiş. Kartlar kendiliğinden ilerlemesin isteyen için duraklatma her zaman mümkün.

## 6. Görsel dil

**Marka değişmiyor:** logo, ikon, renkler ve yazı tipleri aynı. Ama Wrapped, uygulamanın en ifadeli yeri olabilir: kartlar tam ekran renk blokları kullanabilir, büyük serif rakamlar, cesur tipografi. Ölçü şu: ekran görüntüsü Instagram'da tek başına durduğunda bile Bluma olduğu anlaşılmalı.

**Renkler (paletten çıkma):**
- Birincil mor `#7057D9` (koyu `#5138B5`, açık `#B9AAED`), imza gül `#DE5B88`, bal sarısı `#E7B85C` (ödül ve rozet). Koyu zeminler: `#121116`, `#1B1921`, `#272238`.
- Tür renkleri: romantik `#E0517F`, fantastik `#7355CE`, gizem `#4363D8`, dram `#B85C9E`, macera `#1F9C80`, korku `#6D4AAE`, komedi `#D99427`, şiir `#CC5A82`, bilim kurgu `#1FA3B3`, diğer `#8C8598`.
- Düz renk alanları serbest. **Gradyan, blob, ışık halesi, parlama yok.** Bu kural Wrapped'de de geçerli.
- Metin her zemin üstünde en az 4,5:1 kontrast versin, büyük rakamlar en az 3:1. Bal sarısı üstünde beyaz yazı kullanma.

**Yazı tipleri:** Spectral (serif) büyük rakamlar ve başlıklar için, Hanken Grotesk (sans) diğer her şey için. Satır yüksekliği yazı boyutunun en az 1,3 katı olmalı, yoksa İ, Ş, Ğ'nin noktaları kırpılıyor.

**Paylaşım kartları:** v4'te tasarlanan paylaşım kartı ailesiyle (kâğıt, gece, mor zeminler; ince iç çerçeve; köşede logo ve "Bluma'da oku") akraba olsun ama daha cesur.

## 7. Teknik kısıtlar

- **Yeni native modül yok.** Wrapped mevcut uygulama sürümüne güncelleme (OTA) ile gelecek. Kullanılabilenler: `react-native-reanimated` (animasyon), `react-native-view-shot` (kartı görsele çevirme), `react-native-share` (paylaşım), `expo-image`.
- Animasyonlar opaklık, kaydırma ve ölçekle sınırlı. Shader, parçacık efekti, 3D, Lottie yok.
- Veriler sunucuda önceden hesaplanıp kullanıcıya hazır gelecek. Yükleniyor durumu kısa olsun, ama çiz.
- Çerçeve: iPhone 6.9" (440×956 pt). Android'de (412×915 dp) farklılaşan bir şey varsa ayrıca göster. Paylaşım görseli 1080×1920 px.
- Dinamik ada ve güvenli alanlar hesaba katılsın; paylaşılan görselde Instagram'ın üst ve alt arayüzünün kapatacağı bantlara önemli bir şey koyma (üstten ve alttan yaklaşık 250 px).
- Kullanıcı adları uzun olabilir (20 karakter), sayılar büyük olabilir (4 hane). Taşmayı düşün.

## 8. İçerik ve dil

- Tasarımdaki bütün metinler Türkçe. "Sen" diliyle, sıcak, kısa, hafif esprili. Olumsuz, sert kelimeler (ölüm, katil gibi) kullanma.
- Örnek veriler uydurma olsun: kullanıcılar Işık, Defne, Mert, Elif gibi; hikâyeler "Son Tren" (gizem), "Adanın Defteri" (dram), "Kırık Camlar" (romantik).
- Sayılar Türkçe biçimde: `1.204`, `%45`, `1,2b`.
- Wrapped'e bir ad öner (örneğin "Bluma 2026", "Senin 2026'n"); 2-3 seçenek, gerekçesiyle.

## 9. Teslimat

- **Tam akış, dolu kullanıcı:** okur + yazar + Kurucu 1000, bütün kartlar.
- **Dört kenar durum:** az etkileşimli, yazar olmayan, bu ay katılan, okuru olmayan yazar.
- **Giriş noktaları:** Ana Sayfa kartı, bildirim, misafir kapısı, yükleniyor durumu.
- **Paylaşım akışı:** paylaş alt sayfası (yazar adını gizleme seçeneğiyle), panoya kopyalama bilgisi, paylaşılan görsel örneği (en az 3 kart için 1080×1920 hâli).
- **Bileşen listesi:** her yeni bileşenin adı, varyantları, durumları.
- Her ekranın yanında kısa not: ne, neden, hangi mevcut bileşen kullanıldı.
- Bitince dur.

## 10. Kaçınılacaklar

- Listede olmayan veriye dayanan kart; "okudun" diyerek açılan hikâyeyi okunmuş gibi göstermek.
- Az etkileşimliyi küçük düşüren dil ya da sıfır değerli kart.
- Gradyan, parlama, stok illüstrasyon hissi, Spotify Wrapped'in birebir kopyası. İlham al, Bluma'ya dönüştür.
- Gerçek kişiler, gerçek şarkılar, gerçek marka logoları.
