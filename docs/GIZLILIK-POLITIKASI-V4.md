# Gizlilik politikası · v4 güncellemesi (Faz 3, PR 3.15)

11 Aralık 2026. Kaynak: `docs/V4-FAZ3-PLANI.md` §9 (+ Faz 2 Akış, Faz 3 paragraf yorumları, hatırlatmalar).

Gizlilik politikası Firebase Hosting'de değil, Google Sites'ta (`constants/config.ts → PRIVACY_POLICY_URL`,
https://sites.google.com/view/bluma-privacy-policy) ve **İngilizce**. Bu yüzden deploy komutu yok: Samet aşağıdaki
İngilizce metni Google Sites düzenleyicisinde ilgili başlıkların altına yapıştırıp yayımlar. Uygulamanın içindeki
kısa özet (Gizlilik ekranı › "Okurken işlenen veriler", 11 dil) bu PR'da kodda; ikisi aynı şeyi söyler.

Yayından önce kontrol: bu özellikler bayrakla açıldığı ana kadar politika "kullanılabilir" diye yazabilir; bayrak
kapalı özellik veri toplamaz. `chapterSong` / `appleMusic` / `ambience` bayrakları açılmadan önce bu metin yayında
olmalı (YouTube API Hizmetleri şartı: oynatıcıyı kullanan istemcinin politikası YouTube ve Google'a atıf yapar).

## Google Sites'a yapıştırılacak metin (İngilizce)

**1. "Last updated" satırı:** `Last updated: December <yayın günü>, 2026`

**2. "Types of Data Collected" altına, "Usage Data"dan sonra yeni alt başlık:**

> **Reading activity ("Reading now").** While the reader is open and the app is in the foreground, the ID of
> the story you are reading is sent to our server together with your account identifier about once a minute,
> so that we can show how many people are reading a story right now. No one is ever shown who is reading;
> the count is hidden when fewer than 3 people are reading. These records are deleted within 24 hours.
>
> **Paragraph comments, Feed posts, polls and reminders.** Comments you write on a paragraph are stored like
> your other comments, together with the paragraph they belong to, and are visible to readers of the story.
> Your Feed posts, likes, poll votes and chapter reminders are stored on our own server (in addition to
> Firebase). Poll votes are never shown individually; only totals are shown. When you ask to be reminded about
> a chapter or notified about a poll result, we keep that request until the notification is sent and then
> delete it. People who follow you may see your profile photo among readers waiting for a chapter.

**3. Yeni başlık "Third-Party Services" ("Links to Other Websites"tan önce):**

> **YouTube.** Bluma uses YouTube API Services to play chapter songs. When you listen to a song through YouTube,
> the player is provided directly by YouTube, and YouTube and Google may collect information from your device
> (for example IP address, cookies and viewing information). This use is subject to the
> [YouTube Terms of Service](https://www.youtube.com/t/terms) and the
> [Google Privacy Policy](https://policies.google.com/privacy). To match a song with a suitable YouTube video,
> our server sends only the song title and artist to the YouTube Data API; no information about you is sent.
> Matched video IDs are stored for at most 30 days and then refreshed. Bluma does not access your YouTube
> account.
>
> **Apple Music and iTunes.** If you choose the Apple Music option, the song is played directly by Apple with
> your Apple Music account, after you grant permission. Bluma does not add anything to your library and does
> not store your listening history. Song searches go from your device directly to Apple's iTunes Search
> service. Song information is provided courtesy of iTunes.
>
> **Spotify.** "Open in Spotify" only opens the Spotify app or website with the song's name; we do not send
> any data to Spotify.
>
> **Feature analytics.** We record which reader features are used (for example "a song was played", "a poll
> vote was cast") with the story and chapter IDs but without the content you read or write, to understand which
> features are useful.

(Sayfadaki mevcut Sentry cümlesi yerinde kalır; bu paragraf onun yanına.)

**4. "Retention of Your Personal Data" sonuna:**

> Reading activity records are deleted within 24 hours. Chapter reminders and poll-result requests are deleted
> once the notification is sent. Matched YouTube video IDs (which are not personal data) are kept for at most
> 30 days.

**Bilinçli olarak yazılmayanlar:** "Hesabını silince Akış sunucusundaki verilerin de silinir." Kodda Firestore
hesap silmesinin Postgres aynasındaki gönderi/oy/hatırlatma satırlarını sildiğini doğrulayamadım (kapanış raporu
"açık riskler"). Doğrulanınca "Delete Your Personal Data" başlığına eklenmeli.

## App Store Connect › App Privacy değişiklik listesi

Mevcut beyan `docs/APP-STORE-METADATA.md` "App Privacy" tablosunda. v4 ile değişmesi gerekenler:

| # | Veri türü (Apple adı) | Değişiklik | Kullanıcıya bağlı | Amaç | Neden |
|---|---|---|---|---|---|
| 1 | **Identifiers › User ID** | **Ekle** (tabloda yok) | Evet | App Functionality | Firebase kimliği her Akış / okuyucu isteğinde kendi sunucumuza gidiyor (Bearer token, şu an okuyor sinyali). |
| 2 | **Usage Data › Product Interaction** | Var; **"bağlı" = Evet** ve amaçlara **App Functionality** ekle | Evet | Analytics + App Functionality | "Şu an okuyor": hangi hikâyeyi okuduğun hesapla birlikte sunucuya gidiyor (24 saat). Analytics'i "bağlı değil" işaretlediysen bu satır artık bağlı. |
| 3 | **User Content › Other User Content** | Var (UGC); kapsamı kontrol et | Evet | App Functionality | Paragraf yorumları, Akış gönderileri, anket oyları, hatırlatmalar. Yeni tür değil; "Other User Content" işaretli olmalı. |
| 4 | **User Content › Photos or Videos** | Akış'ta görsel paylaşımı açıksa işaretli olmalı | Evet | App Functionality | Akış gönderi görselleri (VPS görsel servisi). Kapak görselleri için zaten işaretliyse değişiklik yok. |
| 5 | YouTube gömülü oynatıcı | **Karar (Samet):** Apple, uygulamaya gömülü üçüncü taraf kodun topladığını da beyan etmeyi istiyor. YouTube oynatıcısı WebView'da Google'ın kendi sayfası; Google cihazdan IP / çerez / izleme bilgisi toplayabiliyor ve reklam gösterebiliyor. Temkinli yol: **Usage Data › Product Interaction** ve **Identifiers › Device ID** "üçüncü taraf, Third-Party Advertising" olarak ve **"Used to Track You" = Hayır** (Bluma IDFA istemiyor, ATT yok). En az yol: `chapterSong` bayrağı açılana kadar değişiklik yok; açılmadan önce karar. | — | — | Bayrak kapalıyken YouTube oynatıcısı hiç açılmaz. |
| 6 | Apple Music / iTunes / Spotify | **Değişiklik yok** | — | — | MusicKit Apple'ın kendi hizmeti; iTunes aramasına kişisel veri gitmiyor; Spotify yalnız bağlantı. |
| 7 | Konum, finansal, kişiler, sağlık | Değişiklik yok | — | — | — |

Ayrıca: **Privacy Policy URL** aynı kalır (Google Sites). Google Play "Data safety" formunda da 1-3 aynı şekilde
güncellenmeli (`docs/PLAY-STORE-METADATA.md` §"Data safety").
