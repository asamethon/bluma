# Bluma v4 · Faz 4 kapanış raporu

17 Aralık 2026, PR 4.13 ile. Plan: `docs/V4-FAZ4-PLANI.md`. Durum etiketleri: **bitti** · **28 Aralık build'i**
(native) · **21 Aralık sonrası** (push-worker) · **lansman** (v4 yayın günü kararı) · **Faz 6** (cihaz, mağaza) ·
**Samet** (deploy, konsol, karar).

Yayın öncesi yapılacakların tek listesi: `V4-YAYIN-ONCESI.md`.

Canlı durum (17 Ara): `v4/native` = 41285ff + bu PR. 4.7–4.12c canlıda. `questions`, `loyalReaders`, `milestones`
bayrakları açık; `NOTICE_ALLOWLIST` devrede (Sadık Okur, dönüm noktası, `premiere_started`, `question_received`
bildirimleri yalnız test hesaplarına, plan §12-13/14).

## PR'lar

| # | Kapsam | Durum | Açık kalan |
|---|---|---|---|
| 4.0n | datetimepicker + expo-media-library, izin metinleri | `v4/sdk57`'de | `v4/native`'e birleşme ve preview build → **28 Aralık build'i** (`V4-YAYIN-ONCESI.md` 3.1, 3.4). O güne kadar "Başka" gizli, Kaydet paylaşım sayfasına düşer. |
| 4.1 | veri + kurallar, `nativeCapabilities`, yazar demo verisi (#41) | **bitti** | — |
| 4.2 | sunucu A, `004_author.sql`, planlı yayın işi (#42) | **bitti** | — |
| 4.3 | editör ekleri (#50) | **bitti** | — |
| 4.4 | kart ailesi, CelebrationScreen (#43, #46) | **bitti** | Galeriye kayıt → **28 Aralık build'i**. |
| 4.5 | PublishSheet · Şimdi (#51) | **bitti** | — |
| 4.6 | hikâye sayfası (#49) | **bitti** | — |
| 4.7 | Planla + Stüdyo, "Şimdi yayınla" sunucuda (#58, #71, #74) | **bitti** | Faz 3 devri (Hatırlat uçtan uca, 3.0.x'te görünmezlik) cihazda → **Samet** (`V4-YAYIN-ONCESI.md` 4.1, 4.2). |
| 4.8 | sunucu B, prömiyer odası, `005_premiere.sql` (#48, #52) | **bitti** | — |
| 4.9 | prömiyer istemcisi (#57) | **bitti** | — |
| 4.10 | Yazara Sor sunucu + istemci (#56, #59, #73, #75, #76) | **bitti** | Gizlilik politikası metni bu PR'da; yapıştırma → **Samet**. |
| 4.11 | Sadık Okur sunucu + istemci, `008_loyal.sql`, backfill (#72, #78) | **bitti** | — |
| 4.12 | dönüm noktaları, birleşik admin şikâyet listesi, `009_milestones.sql` (#77) | **bitti** | — |
| 4.12b/c | `NOTICE_ALLOWLIST` (#79, #80) | **bitti** | Listeyi kaldırma ve birikmiş bildirimleri gönderip göndermeme → **lansman** (plan §12-13, sorgular orada). |
| 4.13 | metinler + kapanış | **bitti** (bu PR) | Aşağıda. |
| 4.14 | push-worker: tür eşlemesi, hikâye susturma süzgeci, `questionNotifications` | yapılmadı | → **21 Aralık sonrası**. Yeni türler (`loyal_reader`, `milestone`, `question_*`, `premiere_*`) push kategorisine o zamana kadar eşlenmiyor. |

## 4.13'ün kendisi

- **Gizlilik politikası** (`GIZLILIK-POLITIKASI-V4.md` "Faz 4 eki"): bölüm bitirme kaydı, herkese açık Sadık
  Okurlar listesi ve rozetler, prömiyer sohbeti, Yazara Sor'da **anonim soruda da kimliğin saklandığı ve yalnız
  kural ihlali incelemesinde ve yasal zorunlulukta kullanıldığı**, hikâye bildirim tercihi, dönüm noktaları;
  saklama süreleri; hesap silme cümlesi (1.2 doğrulamasından sonra yapıştırılır). App Store / Play'de yeni
  kategori yok.
- **AKIS-API.md:** admin claim şartı, birleşik `GET /v1/admin/reports` (öğe türleri ve kartları), sohbet kararı
  ucu `POST /v1/admin/premiere-messages/:id/resolve`, Dönüm noktaları bölümü (eşikler, tespit, bildirim, kimlik),
  Sadık Okur ve dönüm noktasında `NOTICE_ALLOWLIST`, `/config` durumu. Eski "şikâyet sonucu sunucuda yok" notu
  kalktı (sunucu `report_resolved` yazıyor).
- **Analitik son kontrolü (§9):** 22 olayın hepsi kodda. Sapmalar plana yazıldı: `chapter_publish` `scheduled`
  istemciden gelmez (sunucu yayınlar; oran `scheduled_releases`'ten), `chapter_schedule` `picker: test` (iç
  derleme çipi, raporda süzülmeli), `premiere_join` `banner` hiç kullanılmıyor.
- **`V4-YAYIN-ONCESI.md` doğrulama sorgusu:** Faz 4 tabloları eklendi (004–007'ler de eksikti): `chapter_finishes`,
  `story_mutes`, `premiere*`, `question*`, **008** `loyal_readers` / `reader_badges`, **009** `milestones_reached`
  (`user_id` ya da `subject_id`).
- **`premiere.room.loyal`** 11 dilden silindi (kullanılmıyordu; sohbetteki rozet `loyal.badge`).
- **`loyal_readers_open` kararı: kutlama kaynağı kaldırıldı.** Tasarımda "Sadık Okur oldun" ekranı yalnız
  Story'de paylaş · Kaydet taşıyor (plan §6.5); listeye bağlantı eklemek tasarım dışı bir düğme olurdu.
  `LoyalOpenSource` artık `story_page · stats`, §9 tablosu güncel. Olay iki gerçek kaynağıyla duruyor.
- **Kendini gizleyen okur:** Sadık Okurlar ekranında "Okudukça listeye yaklaşırsın" yerine "Listede
  görünmüyorsun · Ayarlar › Gizlilik'ten açabilirsin." (11 dil). Sunucu değişikliği yok: istemci kendi
  `showInLoyalReaders` alanından biliyor (`Standing` türüne `hidden`; hikâye sayfası satırı yalnız "En çok
  okuyan 5 kişi." der). Test `__tests__/loyalStanding.test.ts`.
- **Admin yetkisi:** `VPS-KURULUM-FEED.md` §12 (tek satır komut, `<UID>`, çıkış/giriş). `KESFET-ALGORITMASI.md`'deki
  soru kapandı: Samet'in hesabında claim var (17 Ara).

## Backfill sayım farkı (8757 sayıldı, 7399 yazıldı)

Kod düzeltmesi gerekmiyor; yazılan sayı doğru olandır. Kuru çalıştırmanın "YENİ" sayısı (`countNew`) planlanan
satırları tek tek sayar, yalnız tabloda zaten olanları düşer; **aynı toplu işin içindeki tekrarları
(`chapter_id` + `user_id`) birleştirmez**. Yazan koşu ise `ON CONFLICT DO NOTHING` ile her çifti bir kez
ekler. Tekrar şu durumlarda çıkar: bir hikâyenin `chapter_ids` listesinde aynı kimliğin iki kez geçmesi ya da
aynı bölüm kimliğinin iki hikâyede bulunması (kopyalanmış/eski bölüm kimlikleri) ve okurun ikisini de okumuş
olması. Ayrıca iki koşu arasında okurların gerçek bitirmeleri (`POST /finish`) eklenmişse onlar da çakışıp
düşer. Hangisinin ağır bastığı VPS'te tek sorguyla görülür (salt okuma):

```sql
SELECT count(*) - count(DISTINCT c) AS tekrar_eden_bolum_kimligi
  FROM (SELECT unnest(chapter_ids) AS c FROM stories) x;
```

Tekrar düzeltilecekse kuru çalıştırmada `count(DISTINCT (k.c, k.u))` yeterli; betik bir kez koştuğu için şart değil.

## Açık işler ve riskler

1. **Bitiş kaydı hikâye silinince kalıyor.** Plan §10 "hikâye silinince silinir" diyor; kodda bu yol yok (yalnız
   hesap silmede gidiyor). Politika metni bu yüzden "hesabın durduğu sürece" diyor. Düzeltme sync'in hikâye
   silmesine `DELETE FROM chapter_finishes WHERE story_id = …` eklemek (sunucu PR'ı, deploy ister).
2. **Gizli hesaplı okur** da Sadık Okurlar ekranında hâlâ "Okudukça listeye yaklaşırsın" görüyor (gizli hesaplar
   listeye girmez). Bu PR yalnız "listelerde görün" kapalı olanı kapsadı; gizli hesap için aynı satırın ikinci
   metni gerekirse küçük bir istemci PR'ı.
3. **push-worker (4.14)** yapılmadan Faz 4 türlerinin push kategorisi ve hikâye susturma süzgeci yok
   (uygulama içi liste susturmayı zaten süzüyor) → **21 Aralık sonrası**.
4. **`NOTICE_ALLOWLIST` kaldırma kararı** → **lansman** (§12-13). Unutulursa v4 yayınında Sadık Okur ve dönüm
   noktası bildirimleri test hesapları dışında hiç gitmez.
5. **Hesap silme doğrulaması** (`V4-YAYIN-ONCESI.md` 1.2) Faz 4 tablolarıyla genişledi; gizlilik politikasının
   hesap silme cümlesi bu doğrulamaya bağlı → **Samet**.
6. Faz 3'ten devreden riskler (`V4-FAZ3-KAPANIS.md`) aynen sürüyor.
