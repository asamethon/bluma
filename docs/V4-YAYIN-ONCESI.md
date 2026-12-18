# Bluma v4 · Mağazaya göndermeden önce

Tek liste: v4 binary'si App Store'a ve Play'e gitmeden önce bitmesi gereken her şey. 11 Aralık 2026'da Faz 3
kapanışıyla yazıldı (`V4-FAZ3-KAPANIS.md`); takvim `V4-KODLAMA-PLANI.md` "Fazlar"dan. Bir madde bitince
**Durum** sütununa tarih yaz, maddeyi silme.

**Sahip:** *Samet* = deploy, sunucu, mağaza konsolu, cihaz (Claude bunları çalıştırmaz, komutu hazırlar).
*Claude Code* = kod, test, belge, komut hazırlığı.

Sabit tarihler: **20 Ara** Wrapped push'u (o güne kadar push-worker'a dokunulmaz) · **28 Ara** son native build ·
**11–16 Ara** Faz 4 (üç şerit, 16 Ara tampon + regresyon; `V4-FAZ4-PLANI.md` §8) · **6–12 Oca** Faz 5 · **13–31 Oca** Faz 6 (beta, mağaza).

## 1. Hemen (Aralık, 21'inden önce)

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 1.1 | **Akış hesap silmesi deploy'u** (PR 3.16): `server/feed/scripts/deploy.sh origin/v4/native`; ardından bir kez `purge-user.js --orphans` (önce sayar, sonra `--yes`) | Samet | PR birleşince | — | |
| 1.2 | **Hesap silme doğrulaması** (Apple 5.1.1(v), KVKK): canlıda atılabilir bir hesap aç → gönderi, yanıt, beğeni, anket oyu, bölüm anketi oyu, Hatırlat, şu an okuyor üret → uygulamadan hesabı sil → aşağıdaki "Doğrulama sorgusu" 0 dönmeli, `journalctl -u bluma-feed-sync` içinde `[users] hesap silindi` satırı görünmeli | Samet (Claude komutları verir) | 1.1'den hemen sonra | 1.1 | |
| 1.3 | Gizlilik politikasına "Akış verisi hesapla silinir" cümlesi (`GIZLILIK-POLITIKASI-V4.md` metnine eklenecek; Faz 4 cümlesi hazır: aynı belge "Faz 4 eki" madde 7) | Claude Code | 1.2 geçince | 1.2 | |

## 2. 21 Aralık sonrası: push-worker (`V4-FAZ3-PLANI.md` §7 "21 Aralık sonrası")

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 2.1 | `server/push-worker/` rsync + `systemctl restart bluma-push-worker` (tür eşlemesi servis açılışında yüklenir) | Samet | 21 Ara | Wrapped push'u bitmiş olmalı | |
| 2.2 | **Sayaç mutabakatı:** `reconcile-counters.js --paragraph-only --dry-run` → çıktı okunur → yazan koşu; bölüm yorum sayısı (`chapterStats.commentsCount`) ilk kez dolar | Samet (Claude çıktıyı okur) | 21–22 Ara | 2.1 | |
| 2.3 | **Yetim yanıt temizliği:** tam `reconcile-counters.js --dry-run`, `[budama]` satırları onaylanınca yazan koşu (geri alınamaz) | Samet (Claude çıktıyı okur) | 2.2'den sonra | 2.1 | |
| 2.4 | Gece cron'u: `cron/install.sh` (04:45 `--paragraph-only`) | Samet | 2.2'den sonra | 2.2 | |
| 2.5 | **Bildirim türü eşlemesi** canlıda: "Hikâye bildirimleri" kapalı bir hesapta `chapter_reminder` / `poll_result` push'u GELMEMELİ | Samet (cihaz) | 2.1'den sonra | 2.1 | |

## 3. 28 Aralık native build

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 3.1 | SDK 57 (`v4/sdk57`) `v4/native`'e birleşir; soğuk açılışta beyaz ekran donması (Sentry + dyld) cihazda denenir | Claude Code (birleştirme), Samet (cihaz) | 27–28 Ara | — | |
| 3.2 | **Tek seçilebilir metin** (PR 3.11.2, `v4/faz3-11-2-tek-metin`) **ve okuyucu VoiceOver düzeltmesi birlikte:** paragraf başına erişilebilirlik öğeleri tek metin işinin parçası; aynı PR'da okuyucuyu saran `Pressable` iç düğmeleri ("Tekrar dene", bölüm sonu) ekran okuyucudan gizlemeyecek şekilde açılır. VoiceOver ve TalkBack ile cihazda denenir | Claude Code (kod), Samet (cihaz) | 28 Ara'dan önce | 3.1 (aynı build) | |
| 3.3 | MusicKit `resume()` (`V4-KODLAMA-PLANI.md` §5 #1) | Claude Code | 28 Ara'dan önce | — | |
| 3.4 | §5 listesi boş mu kontrol; preview build: `LANG=en_US.UTF-8 npx eas-cli build ... --no-wait` (temiz ağaçtan) | Claude Code (komut), Samet (build) | 28 Ara | 3.1–3.3 | |

## 4. Faz 4 (11–16 Ara)

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 4.1 | **Hatırlat uçtan uca:** yazar planlama ekranından gerçek bir bölüm planla → okur "Hatırlat"a basar → yayın zamanı Akış servisi bölümü yayınlar (`V4-FAZ4-PLANI.md` §3) → okura TEK bildirim gider, izleyici satırı silinir; prömiyerli ve prömiyersiz iki tur | Claude Code (sim, demo), Samet (cihaz, canlı) | PR 4.7 (Paz 13 Ara akşamı, birleşmiş hâlden) | PR 4.2 deploy'u + kural deploy'u; push ayarı süzgeci için 2.1 | |
| 4.2 | Planlı bölümün eski sürümlerde (3.0.x) yayında GÖRÜNMEDİĞİ doğrulanır | Samet (eski sürüm cihaz) | 4.1 ile | Faz 4 | |

## 5. Faz 6 (13–31 Oca): cihaz turu ve mağaza

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 5.1 | **Android cihaz test turu:** seçim menüsü (tasarım kipi, tutamaç sürükleme, paragraf sonu işareti), ambiyans + YouTube karışımı, tek metin + TalkBack, bildirimler, çevrimdışı bölüm (`V4-SPIKE-NOTLARI.md` §1) | Samet (cihaz), Claude Code (liste, hata düzeltme) | Faz 6 ilk hafta | 3.4 build'i | |
| 5.2 | **Gerçek uçak kipi:** hiç açılmamış bölüm → "Bu bölüm internet olmadan açılamıyor", Tekrar dene, kipi kapatınca kendiliğinden yükleme; daha önce okunmuş bölüm önbellekten açılıyor; indirilmiş hikâye açılıyor (iOS + Android) | Samet (cihaz) | Faz 6 | 3.4 build'i | |
| 5.3 | Apple Music gerçek abone hesapla (izin, çalma, duraklat/sürdür) | Samet (cihaz) | `appleMusic` bayrağından önce | 3.3 | |
| 5.4 | Bayrak açılışı sırası: önce 6.1–6.3 (metinler yayında), sonra `chapterSong`, `appleMusic`; `ambience` ses dosyalarından sonra | Samet | Faz 6 | 6.1–6.3, 7.x | |
| 5.5 | Toplulukla beta (TestFlight + Play dahili test), bir haftalık maliyet ölçümü | Samet | Faz 6 | 3.4 | |
| 5.6 | Mağaza: "Yenilikler", yeni ekran görüntüleri (goldie), 11 dil | Claude Code (metin, görüntü), Samet (konsol) | Faz 6 son hafta | 5.5 | |

## 6. Gizlilik ve mağaza beyanları

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 6.1 | **Google Sites gizlilik politikası** güncellemesi: `GIZLILIK-POLITIKASI-V4.md`'deki İngilizce metin (1.3'teki ek cümleyle) yapıştırılır, "Last updated" tarihi | Samet | `chapterSong` açılmadan ve binary gönderilmeden önce | 1.3 | |
| 6.2 | **App Store › App Privacy:** Identifiers › User ID ekle (kimlikle bağlı, App Functionality); Usage Data › Product Interaction kimlikle bağlı + App Functionality; Other User Content işaretli; Akış'ta görsel → Photos or Videos; YouTube oynatıcısı için karar (temkinli: üçüncü taraf Product Interaction + Device ID, tracking değil). Ayrıntı: `GIZLILIK-POLITIKASI-V4.md` | Samet (konsol) | binary gönderiminden önce | 6.1 | |
| 6.3 | **Play › Veri güvenliği** formu: 6.2 ile aynı değişiklikler | Samet (konsol) | binary gönderiminden önce | 6.1 | |
| 6.4 | App Review notu: hesap silme yolu (Ayarlar › Yardım › Hesap Yönetimi › Hesabı Sil) ve demo hesabı @bluma_test | Claude Code (metin), Samet | binary gönderiminde | 1.2 | |

## 7. Dosya ve anahtarlar (Samet'ten)

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| 7.1 | `YOUTUBE_API_KEY` ve kota artışı | Samet | `chapterSong` öncesi | — | |
| 7.2 | Hosting `yt-player.html` deploy'u (`firebase deploy --only hosting`) | Samet | `chapterSong` öncesi | — | |
| 7.3 | 5 ambiyans ses dosyası (`DATA_DIR/sounds/`) | Samet | `ambience` öncesi | — | |
| 7.4 | Resmî marka rozeti görselleri (Apple Music, Spotify, YouTube) → `brandBadges.ts` eşlemesi | Samet (dosya), Claude Code (eşleme) | `chapterSong` öncesi | — | |

## Ocak: 4.0.1 / 4.1 native build'i

| # | İş | Sahip | Zaman | Bağımlılık | Durum |
|---|---|---|---|---|---|
| O.1 | **Ana ikonu Klasik'e döndür.** 4.0.0 (iOS 34 / Android 28) mağazaya ana ikon olarak Karlı Çiçek ile çıktı (yılbaşı sezonu). Ocak build'inde: `app.json` `icon`, `ios.icon` (light/dark; tinted'i kaldır) ve `android.adaptiveIcon` yeniden `assets/images/icon.png`, `icon-dark.png`, `adaptive-icon.png` + `backgroundColor: "#ffffff"` olur. `assets/app-icons/icons.json`'da `klasik` alternatifi kaldırılır, `legacy`'ye eklenir (Android'de onu seçmiş cihaz ikonsuz kalmasın; JS onu "default" sayar). Karlı Çiçek mevsimlik ikon olarak `season` koleksiyonuna döner (görselleri yerinde), `legacy`'den çıkar. `features/appIcon/previews.ts` default önizlemesi `assets/images/icon.png`, 11 dilde `appIcon.option.default` yine "Normal"/"Default"…, `appIcon.option.karli-cicek` geri gelir. `withAppIcons` `notificationIcon` seçeneği kaldırılabilir (ana ikon yine klasik olunca bildirim ikonu ondan gelir). Testler: `__tests__/appIconSeason.test.ts` "4.0.0" blokları. | Claude Code (PR), Samet (build) | Ocak build'i | — | |
| O.2 | Bilerek kabul edilen 4.0.0 davranışı: sezon sonu (7 Oca) sezon ikonundaki cihazı "default"a döndürür; 4.0.0'da default Karlı Çiçek olduğu için kullanıcı yılbaşı bittiğinde de karlı ikonda kalır. O.1 ile düzelir (Ocak build'ini alan default'taki herkes klasiğe geçer). | — | — | — | Kabul (18 Ara) |
| O.3 | **Bir sonraki iOS native build'inde (4.1, SDK 57) fingerprint.config.js'teki iOS-Android dondurması kaldırılacak.** Android 4.0.0 (28) izin değişikliği iOS 34'ün runtime'ını (8ee9e651) kaydırmasın diye `fileHookTransform` iOS hesabında `expo.android`'i 34/27 hâliyle sayıyor (`docs/EAS-OTA.md` › v4 4.0.0). Ocak build'inden ÖNCE: `fileHookTransform`, `scripts/ota/ios-frozen-android-config.json` ve `__tests__/fingerprintIosFreeze.test.ts` silinir; iOS runtime'ı o build'le yeniden kaydedilir. | Claude Code (PR), Samet (build) | Ocak build'i | — | |

## Doğrulama sorgusu (1.2)

Silinen hesabın uid'i `UID` olsun. Sunucuda:

```bash
sudo -u bluma_feed psql -h /var/run/postgresql bluma_feed -v uid="UID" <<'SQL'
SELECT 'users' t, count(*) FROM users WHERE id = :'uid'
UNION ALL SELECT 'follows', count(*) FROM follows WHERE :'uid' IN (follower_id, followee_id)
UNION ALL SELECT 'blocks', count(*) FROM blocks WHERE :'uid' IN (blocker_id, blocked_id)
UNION ALL SELECT 'boards', count(*) FROM conversations WHERE :'uid' IN (author_id, board_owner_id)
UNION ALL SELECT 'stories', count(*) FROM stories WHERE author_id = :'uid'
UNION ALL SELECT 'posts_with_content', count(*) FROM posts WHERE author_id = :'uid' AND (body <> '' OR media IS NOT NULL OR deleted_at IS NULL)
UNION ALL SELECT 'likes', count(*) FROM post_likes WHERE user_id = :'uid'
UNION ALL SELECT 'reposts', count(*) FROM reposts WHERE user_id = :'uid'
UNION ALL SELECT 'poll_votes', count(*) FROM poll_votes WHERE user_id = :'uid'
UNION ALL SELECT 'chapter_poll_votes', count(*) FROM chapter_poll_votes WHERE user_id = :'uid'
UNION ALL SELECT 'chapter_polls', count(*) FROM chapter_polls WHERE author_id = :'uid'
UNION ALL SELECT 'watchers', count(*) FROM chapter_watchers WHERE user_id = :'uid'
UNION ALL SELECT 'presence', count(*) FROM presence WHERE user_id = :'uid'
UNION ALL SELECT 'mutes', count(*) FROM user_mutes WHERE :'uid' IN (user_id, muted_id)
UNION ALL SELECT 'tag_mutes', count(*) FROM tag_mutes WHERE user_id = :'uid'
UNION ALL SELECT 'reports', count(*) FROM reports WHERE :'uid' IN (reporter_id, target_id)
-- Faz 4 (004-009; PR 4.13)
UNION ALL SELECT 'chapter_finishes', count(*) FROM chapter_finishes WHERE user_id = :'uid'
UNION ALL SELECT 'story_mutes', count(*) FROM story_mutes WHERE user_id = :'uid'
UNION ALL SELECT 'premieres', count(*) FROM premieres WHERE author_id = :'uid'
UNION ALL SELECT 'premiere_messages', count(*) FROM premiere_messages WHERE user_id = :'uid'
UNION ALL SELECT 'premiere_first_readers', count(*) FROM premiere_first_readers WHERE user_id = :'uid'
UNION ALL SELECT 'premiere_reminded', count(*) FROM premiere_reminded WHERE user_id = :'uid'
UNION ALL SELECT 'premiere_reports', count(*) FROM premiere_reports WHERE reporter_id = :'uid'
UNION ALL SELECT 'question_settings', count(*) FROM question_settings WHERE user_id = :'uid'
UNION ALL SELECT 'questions', count(*) FROM questions WHERE :'uid' IN (recipient_id, asker_id)
UNION ALL SELECT 'question_reports', count(*) FROM question_reports WHERE reporter_id = :'uid'
-- 008: Sadık Okur listesi ve rozetler (gecelik iş dolduruyor)
UNION ALL SELECT 'loyal_readers', count(*) FROM loyal_readers WHERE user_id = :'uid'
UNION ALL SELECT 'reader_badges', count(*) FROM reader_badges WHERE user_id = :'uid'
-- 009: dönüm noktaları (yazar ya da konu bu kişi)
UNION ALL SELECT 'milestones', count(*) FROM milestones_reached WHERE :'uid' IN (user_id, subject_id);
SQL
```

Hepsi 0 olmalı. Yanıtı olan gönderiler içeriği boşaltılmış iz olarak kalır (`posts_with_content`'e girmez).
Sorduğu ve yanıtlanmış sorularda kişinin kimliği düşer (`asker_id` NULL), satır kalır; `questions` satırı bu yüzden
yine 0 sayar. 008'in `users.show_in_loyal_readers` sütunu `users` satırıyla gider; `loyal_job_state` ve
`milestone_seeded` kişiye bağlı değil. Faz 4 satırları için deneme hesabıyla ayrıca: bir bölümü bitir, bir
prömiyer sohbetine yaz, bir yazara soru sor, bir hikâyenin bildirimlerini kapat.
