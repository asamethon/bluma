# Akış API sözleşmesi (Faz 2 + Faz 3 okuyucu + Faz 4 yazar)

Son gözden geçirme: 11 Aralık 2026, PR 3.15 (`server/feed/routes/*.js` ile uç uca karşılaştırıldı); 12 Aralık: şarkı bildirimi doğrulaması, Yazara Sor (PR 4.10); 21 Aralık: gönderi etkileşim bildirimleri ve beğenenler/yeniden paylaşanlar.

Sunucu: `server/feed` (Express + Postgres). Kurulum ve VPS adımları:
[server/feed/README.md](../server/feed/README.md), [VPS-KURULUM-FEED.md](VPS-KURULUM-FEED.md) §8.
Kök adres `https://blumaapi.d4tecompany.com`; istemcide `EXPO_PUBLIC_FEED_API_URL` (`constants/config.ts → FEED_API_URL`).

## Genel

- **Kimlik:** `Authorization: Bearer <Firebase ID token>`. "Misafir" yazan uçlar
  token'sız da çalışır; bozuk ya da süresi geçmiş token misafir sayılmaz → `401`
  (istemci token'ı yenileyip tekrar dener).
- **Admin:** token'da `admin: true` custom claim'i (`firestore.rules → isAdmin()` ile aynı).
- **Hata gövdesi:** `{ "error": "<kod>" }`. Kodlar: `unauthorized` 401, `forbidden` 403,
  `post_not_found` 404, `profile_private` 403, `reply_not_allowed` 403, `not_owner` 403,
  `story_unavailable` 422, `chapter_unavailable` 422, `not_a_poll` 422, `poll_closed` 409,
  `already_voted` 409, `rate_limited` 429, doğrulama hataları 400 (`bad_input`, `bad_cursor`,
  `body_too_long`, `empty_post`, `attachments_exclusive`, `poll_needs_question`, `bad_poll`,
  `bad_media`, `bad_song`, `reply_attachment`, `bad_option`, `cannot_mute_self`, `cannot_report_self`).
  Okuyucu uçlarında ayrıca: `bad_id` / `bad_track` 400, `story_not_found` / `poll_not_found` /
  `no_next_chapter` / `no_match` 404, `own_story` / `poll_has_votes` / `chapter_conflict` 409,
  `upstream` 502, `youtube_disabled` 503. Yazara Sor kodları kendi bölümünde. Bilinmeyen yol `404 not_found`.
- **Sayfalama:** `?limit=` (varsayılan 20, en fazla 50) ve `?cursor=`. Yanıtta
  `nextCursor` (opak metin; `null` = son sayfa). İmleç başka uca taşınmaz.
- **Kimlikler** metindir (`"id": "123"`). Zamanlar ISO 8601.
- **Hız sınırları** (kişi başına; misafirde IP; `server/feed/limits.js`): okuma 120/dk (bütün `/v1`
  ve `/config`), gönderi+yanıt 5/dk ve 30/sa (bölüm anketi yazma da `postBurst`), beğeni/paylaşım/oy
  60/dk (bölüm anketi oyu, "Haber ver" ve "Hatırlat" da `react`), "şu an okuyor" sinyali 10/dk,
  sessize alma 60/sa, şikâyet 30/gün, "video çalınmıyor" bildirimi 10/sa.

## Görünürlük kuralları (sunucu uygular)

| Kural | Nerede |
|---|---|
| Silinmiş / moderasyonla kaldırılmış gönderi yok | her yer |
| Engel iki yönlü (Firestore `users/*/blocked` aynası) | her yer |
| Gizli hesap: yalnız onaylı takipçiler ve kendisi | Takip, detay, yanıtlar, profil. Senin İçin, etiket, Gündem sayıları ve misafirde **hiç** yok |
| Sessize alınan kişi / etiket | akış listeleri, yanıtlar, etiket, Teoriler. Doğrudan açılan gönderide uygulanmaz |
| Pano gönderisi | yalnız Takip'te; yazarını **ya da** pano sahibini takip ediyorsan |
| Olay kartı | hikâyesi yayında ve gizli değilse |

Spoiler örtüsü **istemcide**: sunucu `chapterLink.chapterNumber`'ı döner; istemci cihazdaki
okuma ilerlemesiyle karşılaştırır. Okuma ilerlemesi sunucuya gitmez.

## Liste öğesi (bütün listelerde aynı zarf)

```json
{ "type": "post",   "key": "p:42", "post": Post }
{ "type": "repost", "key": "r:42:uidIsik", "by": User, "others": 2, "at": "2026-12-09T18:00:00.000Z", "post": Post }
{ "type": "board",  "key": "b:convId", "board": {
    "id": "convId", "author": User, "owner": User, "title": "", "content": "Adanın Defteri'ni bitirdim…",
    "image": null, "likesCount": 3, "commentsCount": 17, "createdAt": "…" } }
```

`key` FlashList anahtarıdır. Takip'te aynı gönderi bir kez gelir, en yeni olayıyla (gönderinin
kendisi ya da en son yeniden paylaşımı); `others` = gönderiyi yeniden paylaşan diğer takip
edilenlerin sayısı ("Işık ve 2 kişi daha yeniden paylaştı"). İstemci sayfalar arasında aynı
post id'yi ayrıca süzer. Pano gönderisinin beğeni/yorumları Firestore'da kalır (mevcut
`conversations` servisleri). `owner.id === author.id` ise "A ▸ B" gösterilmez.

## Post

```json
{
  "id": "42", "kind": "post", "eventType": null,
  "author": { "id": "uidEce", "username": "eceokur", "displayName": "Ece", "profileImage": "https://…" },
  "body": "Üçüncü durakta inen kadın makinistin kızı. #sontren",
  "tags": ["sontren"],
  "mentions": [{ "id": "uidMert", "username": "mertyazar" }],
  "media": { "kind": "image", "items": [{ "url": "https://blumaimg…/a.webp", "width": 1080, "height": 1350, "alt": "Çalışma masası" }] },
  "story": { "id": "s1", "title": "Son Tren", "coverImage": "https://…", "category": "mystery", "chaptersCount": 12,
             "viewsCount": 640, "readingTime": 54, "isCompleted": false, "isAdult": false, "author": User },
  "chapter": null,
  "quote": null,
  "song": null,
  "poll": null,
  "chapterLink": { "storyId": "s1", "chapterId": "kZ3…", "chapterNumber": 7, "chapterTitle": "Gece Yarısı",
                   "storyTitle": "Son Tren", "storyAuthorId": "uidMert", "storyAuthor": User },
  "spoiler": true, "theory": true, "authorLiked": true,
  "quotedPost": null,
  "parentId": null, "rootId": null, "depth": 0,
  "replyPolicy": "everyone", "canReply": true,
  "counts": { "likes": 88, "replies": 27, "reposts": 6, "quotes": 2 },
  "viewer": { "liked": true, "reposted": false },
  "createdAt": "2026-12-09T19:14:00.000Z"
}
```

- `kind: "event"`: sistemin ürettiği olay kartı (yazar adına). `eventType`:
  `new_story` | `new_chapter` | `story_completed`. `story` olayın hikâyesi; yeni bölümde
  `chapter: { id, number, title }` (eski istemcinin yazdığı hikâyede `id`/`number` null olabilir).
  Olay kartı normal aksiyonları taşır (beğeni, yanıt, paylaşım). Bu fazda olay kartında yazar notu yok.
- `story` null ise ek yok **ya da** hikâye artık yayında değil (gönderide hikâye kimliği varsa
  istemci "Hikâye artık yok" gösterebilir — şu an ayırt edilmiyor).
- `story.isAdult`: kapak örtülür, 18+ işareti görünür.
- `quote`: `{ "text": "…" }`; kaynağı `story`.
- `song`: `{ "provider": "itunes", "trackId": 1, "title": "Gece Treni", "artist": "Kuzey Sesi",
  "artworkUrl": "https://is1-ssl.mzstatic.com/…", "durationMs": 222000, "appleMusicUrl": "https://music.apple.com/…" }`.
- `poll`: `{ "options": [{ "label": "Nehir", "votes": 59 }], "totalVotes": 128, "endsAt": "…", "closed": false, "myVote": null }`.
- `quotedPost`: bir seviye açılmış Post; görünmüyorsa `{ "id": "41", "unavailable": true }`.
- `authorLiked`: teoriyi bağlı hikâyenin yazarı beğenmiş.
- `canReply`: izleyici yanıtlayabilir mi (kökün `replyPolicy`'si + engel). Misafirde false.

## Uçlar

### Akış

| Uç | Kimlik | Açıklama |
|---|---|---|
| `GET /v1/feed/for-you?cursor=&limit=` | misafir | Herkese açık kök gönderiler ve olay kartları; skor `(b + 2y + p + 1) / (yaş_sa + 2)^1.5`, olay kartında `EVENT_WEIGHT` (0,25) ile çarpılır; hikâye başına yalnız en yeni olay kartı gelir. Önce son 72 saat skor sırasıyla, ardından 30 güne kadar eskiler aynı formülle; imleç iki bölümü kesintisiz taşır. `nextCursor: null` ve az öğe = 30 günde de az içerik → istemci az içerik hâlini (Akis-AzIcerik) gösterir. Öneri kartları istemcide araya girer. |
| `GET /v1/feed/following?cursor=&limit=` | giriş | Takip ettiklerin + kendin: gönderi, yeniden paylaşım, pano. Kronolojik. |
| `GET /v1/feed/new-count?tab=for_you\|following&since=<ISO>` | giriş | `{ "count": 6, "capped": false, "authors": [{ "id": "…", "displayName": "…", "profileImage": "…" }] }`. Kendi gönderilerin sayılmaz, en fazla 99. `for_you`'da akış gibi hikâye başına tek olay kartı sayılır. İstemci yalnız ekran açık ve odaktayken 45 sn'de bir çağırır. |

### Gönderi

**`POST /v1/posts`** (giriş) → `201 { "post": Post }`

```json
{
  "body": "Bence üçüncü durakta inen kadın makinistin kızı. #sontren",
  "replyTo": null,
  "quotedPostId": null,
  "media": { "kind": "image", "items": [{ "url": "https://blumaimg.d4tecompany.com/…", "width": 1080, "height": 1350, "alt": "…" }] },
  "storyId": null,
  "quote": null,
  "song": null,
  "poll": null,
  "chapterLink": { "storyId": "s1", "chapterId": "kZ3…", "spoiler": true, "theory": true },
  "replyPolicy": "everyone"
}
```

Kurallar:
- `body` ≤ 500 karakter (kod noktası). Ek yoksa metin zorunlu. `#etiket` ve `@kullanıcı` metinden çıkarılır.
- **Ek türleri tekil:** `media`, `song`, `poll`, `quote`, `quotedPostId`'den en fazla biri.
  `storyId` (hikâye eki) yalnız görsellerle birleşir. `chapterLink` her şeyle birleşir.
- `media`: görsel 1-4 ya da tek GIF; adres medya servisinden (`/upload`, `/upload-gif`) gelmeli.
  NSFW kontrolü yüklemede yapılır (HTTP 451); "inceleniyor" hâli yok.
- `poll`: `{ "options": ["…", "…"], "durationHours": 24 | 72 | 168 }`, 2-4 seçenek (≤ 80), soru = `body`.
- `quote`: `{ "text": "…", "storyId": "s1" }`.
- `chapterLink.chapterId` bölümün **kalıcı** kimliği (`story.chapterIds`); `theory` yalnız bağlı gönderide.
- `replyPolicy`: `everyone` (Herkes) | `following` (Takip ettiklerim = yazarın takip ettikleri) | `mentioned` (Bahsettiklerim).
- **Yanıt** (`replyTo`): yalnız metin ve görsel/GIF. Bölüm bağı ve spoiler kökten miras.
  En fazla 2 seviye: 3. seviyeye yanıt 2. seviyeye yerleşir ve yanıtlanan kişi `mentions`'a eklenir
  (istemci metne `@ad` önyazabilir).

| Uç | Kimlik | Yanıt |
|---|---|---|
| `GET /v1/posts/:id` | misafir | `{ "post": Post }` |
| `GET /v1/posts/:id/replies?cursor=` | misafir | `{ "items": [{ "post": Post, "replies": [Post, Post], "moreReplies": 3 }], "nextCursor" }` — doğrudan yanıtlar eskiden yeniye, her birinin altında ilk 2 alt yanıt |
| `DELETE /v1/posts/:id` | yazar | `204`. Olay kartını yazarı silebilir. |
| `PATCH /v1/posts/:id` `{ "replyPolicy": "following" }` | yazar | `204` ("Yanıtları kimler yazabilir") |
| `POST` / `DELETE /v1/posts/:id/like` | giriş | `{ "active": true, "count": 89 }` — idempotent |
| `POST` / `DELETE /v1/posts/:id/repost` | giriş | `{ "active": true, "count": 7 }` — alıntısız paylaşım; alıntılı = `quotedPostId`'li gönderi |
| `POST /v1/posts/:id/vote` `{ "option": 1 }` | giriş | `{ "options": […], "totalVotes": 129, "myVote": 1 }`; tek oy, değişmez |
| `GET /v1/posts/:id/likes?cursor=&limit=` | yazar | Beğenenler, en yeni önce: `{ "items": [{ "user": UserRef, "at": "<ISO>", "isFollowing": false }], "nextCursor", "total": 4 }`. Başkası `403 forbidden`, misafir `401`, silinmiş/kaldırılmış gönderi `404 post_not_found`, bozuk imleç `400 bad_cursor`. |
| `GET /v1/posts/:id/reposts?cursor=&limit=` | yazar | Yeniden paylaşanlar (alıntısız); biçim ve kurallar beğenenlerle aynı. |

**Beğenenler / yeniden paylaşanlar süzgeci:** iki yönlü engel ve aynada olmayan (silinmiş) hesap listede
yok; sessize alınan kişi listede kalır. `total` aynı süzgeçle sayılır ve **yazarın kendi gönderisinde**
`counts.likes` / `counts.reposts` (detay, listeler, beğen yanıtındaki `count`) da bu sayıdır; başkasına
ham sayaç döner (değişmedi). `isFollowing`: yazar o kişiyi takip ediyor mu (FollowButton'ın ilk hâli).

### Etiket, Teoriler, profil

| Uç | Kimlik | Yanıt |
|---|---|---|
| `GET /v1/tags/trending` | misafir | `{ "items": [{ "tag": "sontren", "posts24h": 38, "totalPosts": 214, "category": "mystery" }] }` — son 24 saat, en fazla 10 |
| `GET /v1/tags/:tag?sort=popular\|new&cursor=` | misafir | İlk sayfada `"tag": { "name": "sontren", "totalPosts": 214, "posts24h": 38, "muted": false }` + `items`, `nextCursor` |
| `GET /v1/stories/:storyId/theories?filter=all\|author_liked\|most_discussed&chapterId=&cursor=` | misafir | `{ "total": 24, "chapters": [{ "number": 9, "count": 3 }], "items": […], "nextCursor" }` — `chapters`: süzgeçsiz, bölüm sırasına göre teori sayısı (istemci "sonrasına ait K teori örtülü" der) |
| `GET /v1/users/:id/posts?cursor=` | misafir | Profil "Gönderiler": kişinin gönderileri + panosuna yazılanlar. Gizli profil ve takipçi değilsen `403 profile_private` |

### Güvenlik

| Uç | Kimlik | Açıklama |
|---|---|---|
| `GET /v1/mutes` | giriş | `{ "users": [{ "user": User, "mutedAt" }], "tags": [{ "tag": "kırıkcamlarfinali", "mutedAt" }] }` |
| `POST /v1/mutes` `{ "userId": "…" }` ya da `{ "tag": "#Etiket" }` | giriş | `201`; karşı tarafa bildirilmez. Engellenenler sekmesi Firestore'dan. |
| `DELETE /v1/mutes?userId=…` ya da `?tag=…` | giriş | `204` (gövdeyle de kabul) |
| `POST /v1/reports` `{ "postId": "42", "reason": "harassment", "note": "…" }` | giriş | `201` yeni, `200` daha önce bildirilmiş. `reason`: `spam`, `harassment`, `hate`, `sexual`, `minors`, `violence_self_harm`, `untagged_spoiler`, `other`. `note` ≤ 300. Şikâyetle birlikte engelleme istemcide (Firestore). |

### Moderasyon (admin)

Bütün `/v1/admin/*` uçları Firebase Auth `admin: true` custom claim'i ister (`auth.js` `requireAdmin`,
`firestore.rules` `isAdmin()` ile aynı); yoksa `403`. Claim'i verme komutu: `docs/VPS-KURULUM-FEED.md` §12.
Admin uçları özellik bayraklarından bağımsızdır.

| Uç | Yanıt |
|---|---|
| `GET /v1/admin/reports?status=open\|removed\|dismissed&cursor=&limit=` | **Birleşik kuyruk (PR 4.12):** gönderi, Yazara Sor sorusu ve prömiyer sohbet mesajı şikâyetleri tek listede. `{ "items": [Öğe], "nextCursor" }`, hedef başına gruplu, en çok bildirilen önce (eşitlikte tür, sonra kimlik). |
| `POST /v1/admin/posts/:id/resolve` `{ "action": "remove" \| "dismiss" }` | `{ "resolved": 2 }`: gönderinin bütün açık şikâyetleri kapanır; `remove` gönderiyi her yerden kaldırır. Şikâyet edenlere `report_resolved` bildirimi (beklenmeden, yazılamazsa karar geçerli kalır). |
| `POST /v1/admin/questions/:id/resolve` `{ "action" }` | Soru kararı (aşağıda Yazara Sor). |
| `POST /v1/admin/premiere-messages/:id/resolve` `{ "action": "remove" \| "dismiss" }` | **Sohbet kararı (PR 4.12):** `{ "resolved": N }`, mesajın bütün açık şikâyetleri kapanır (`resolved_by`, `resolved_at`). `remove`: mesaj sohbetten kalkar (`deleted_at`). Oda kapanıp mesaj bölüm yorumuna taşındıysa Firestore'daki yorum ayrıca yorum moderasyonundan kaldırılır (bu uç yalnız Postgres kopyasını siler). Açık şikâyet yoksa `404 no_open_reports`; `action` geçersizse `400 bad_input`. Şikâyet edene bildirim yok. |
| `GET /v1/admin/question-reports?status=&cursor=` | Yalnız sorular (PR 4.10, geriye uyum için duruyor); birleşik kuyruk tercih edilir. |

**Öğe:** `{ "kind": "post" | "question" | "premiere_message", <kart>, "reports", "reasons", "firstAt", "lastAt",
"entries": [{ "reporterId", "reason", "note", "createdAt" }] }`. Kart türe göre:

- `post`: `"post": Post` (eski şekil aynen; eski admin istemcisi yalnız `post`'u okur). Kaldırılmış gönderi de döner.
- `question`: `"question": { "id", "body", "anonymous", "status", "createdAt", "answerPostId", "recipient": User, "askerId", "asker": User | null }` — soranın kimliği **yalnız burada** döner (anonim soruda da; plan §10).
- `premiere_message`: `"message": { "id", "chapterId", "storyId", "storyTitle", "body", "quoteText", "createdAt", "deleted", "moved", "author": UserRef | null }`; sohbet şikâyetinde `note` her zaman `null`.

Kart `null` olabilir (hedef sonradan tümden silindi). İmleç `{ reports, kind, id }`; sayfa boyu `limit` (varsayılan
Akış sayfası).

### Okuyucu (Faz 3)

Plan: `docs/V4-FAZ3-PLANI.md` §3, §7. Kimlikler (`chapterId`, `storyId`) Firestore kimlikleridir
(`[A-Za-z0-9_-]`, ≤128). Hikâye aynada değilse (yayında değil), gizliyse ya da yazarla iki yönlü engel
varsa uçlar `404` döner.

| Uç | Kimlik | Yanıt |
|---|---|---|
| `GET /v1/songs/:trackId/youtube` | giriş | `trackId` iTunes parça kimliği (pozitif tam sayı, yoksa `400 bad_track`). `200 { "videoId" }` · `202 { "status": "queued" }` (günlük arama kotası doldu; saatlik iş arar) · `404 no_match` · `404 unplayable` (hiçbir aday burada çalınamadı) · `503 youtube_disabled` (anahtar yok) · `502 upstream`. Ad ve sanatçı sunucunun iTunes lookup'ından; YouTube verisi 30 günden eski sunulmaz. Aramanın seçilebilir adayları sıralı saklanır (`song_matches.candidates`). |
| `POST /v1/songs/:trackId/youtube/unplayable` | giriş | Gövde `{ "videoId" }` (11 karakter, yoksa `400 bad_video`): oynatıcı bu videoyu çalamadı (101/150 gömme yasak, 100 kaldırılmış, bölge). Bildirim herkesin eşleşmesini değiştirdiği için video bugünkü eşleşmeyse sunucu önce `videos.list` ile doğrular (10 dk önbellek): silinmiş, gizli, gömme kapalı ya da TR'de kısıtlıysa tek bildirim yeter; API'ye göre sağlamsa (ya da doğrulanamadıysa) son 24 saatte **en az 2 farklı kullanıcı** bildirmeli. Geçerse video reddedilir, sıradaki aday herkes için seçilir; yeni arama yapılmaz. `200 { "status": "matched", "videoId" }` (yeni video) · `200 { "status": "unplayable" }` (aday kalmadı; 30 gün sonra yeniden aranır) · `200 { "status": "no_match" }`. Geçmezse ya da video artık eşleşme değilse bugünkü durum döner (aynı `videoId`; istemci yedeği gösterir). Hız: kullanıcı başına saatte 10 (`songReport`, `429 rate_limited`). Aday listesi göç `006_song_candidates.sql`. |
| `GET /v1/chapters/:chapterId/poll?storyId=` | misafir | `{ "question", "options": [{ "label", "votes"? }], "totalVotes", "closed", "myVote", "notify" }`. `votes` yalnız oy verdiysen, anket kapalıysa ya da yazarsan. `storyId` verilirse eşleşmeli. Anket yoksa, hikâye okunamıyorsa ya da `storyId` tutmuyorsa `404 poll_not_found`. |
| `POST /v1/chapters/:chapterId/poll/vote` `{ "option": 0-3 }` | giriş | Anket görünümü. `409 already_voted` (tek oy, değişmez) · `409 poll_closed` · `400 bad_option` |
| `POST` / `DELETE /v1/chapters/:chapterId/poll/notify` | giriş | `{ "notify": true\|false }` ("Haber ver"). Kapalı ankette `409 poll_closed`. |
| `PUT /v1/chapters/:chapterId/poll` `{ "storyId", "question" (≤200), "options": 2-4 (≤80, benzersiz), "revealNext"? }` | yazar | Anket görünümü (+ `revealNext`). Oy geldiyse `409 poll_has_votes`; başkasının hikâyesi `403 not_owner`; hikâye aynada yoksa `404 story_not_found`; bölüm kimliği başka hikâyenin anketindeyse `409 chapter_conflict`; bölüm yayındaysa `409 poll_locked` (Faz 4, aşağıda). Faz 3 istemcisi çağırmaz (Faz 4 editörü). |
| `DELETE /v1/chapters/:chapterId/poll` | yazar | `204`. Faz 3 istemcisi çağırmaz. |
| `GET /v1/stories/:storyId/next-chapter` | misafir | `{ "chapterId", "publishAt", "premiere", "waiting", "waitingAvatars": [User ≤3], "reminded", "now" }`. `now`: sunucu saati (ISO); istemci geri sayımı bununla karşılaştırır (3.13). `waiting < 3` ise `waiting: null` ve avatar yok; avatarlar yalnız çağıranın takip ettiklerinden. Plan yoksa `404 no_next_chapter`. |
| `POST` / `DELETE /v1/stories/:storyId/next-chapter/remind` | giriş | Aynı görünüm. Kendi hikâyene `409 own_story`. |
| `POST /v1/presence/:storyId` | giriş | `204` (hikâye aynada yoksa `404 story_not_found`). Okuyucu odakta ve uygulama ön plandayken 60 sn'de bir (ilki 15 sn sonra). Yazar ve yazarla arasında engel olan okur sayılmaz (engelliye `404`). Satır 20 sn'den sık güncellenmez. Hız sınırı kullanıcı başına dakikada 10 (POST + DELETE), fazlası `429`. |
| `DELETE /v1/presence/:storyId` | giriş | `204` (okuyucudan çıkış ya da arka plana geçiş, en iyi çaba) |
| `GET /v1/presence?storyIds=a,b` (≤50) | misafir | `{ "counts": { "a": 8 } }` — son 90 sn (sinyali kesilen okur önbellekle en geç ~105 sn'de düşer); **3'ün altındaki hikâye yer almaz** (`WAITING_THRESHOLD` ile aynı eşik). Sunucuda 15 sn önbellek, izleyiciye göre süzülmez. Kimin okuduğu hiçbir uçtan dönmez. `read` hız sınırı. |

Anket kapanışı: hikâyenin sonraki bölümü yayınlanınca (sync, `new_chapter`) ya da en geç 30 gün sonra
(saatlik iş). Yayında hatırlatma ve "Haber ver" izleyicilerine **kişi başına tek** Firestore bildirimi gider:
`chapter_reminder` (`data: { storyId, chapterId: yeni bölüm, chapterNumber }`) ya da `poll_result`
(`chapterId`: anketin bölümü, `chapterNumber` biliniyorsa); `data.i18n` anahtarları
`notifications.chapterReminderTitle/Message`, `pollResultTitle/Message`, parametreler `{ story, chapter }`.
Yazarla engelli olan izleyiciye gitmez. Doküman kimliği deterministik (3.13): `chapterReminder_<bölüm>_<alıcı>`,
`pollResult_<bölüm>_<alıcı>`; olay ikinci kez işlense de var olan doküman atlanır (ikinci bildirim yok).
İstemcinin bu önekle bildirim oluşturması `firestore.rules`'ta reddedilir.

### Yazar (Faz 4)

Plan: `docs/V4-FAZ4-PLANI.md` §2-§4, §7. Kimlik ve `404` kuralları Okuyucu (Faz 3) ile aynı. "Yayındaki
bölüm" = hikâye aynasının `chapter_ids` listesinde.

| Uç | Kimlik | Yanıt |
|---|---|---|
| `POST /v1/chapters/:chapterId/finish` `{ "storyId" }` | giriş | `{ "finishCount" }`. Okuyucu bölüm sonuna gelince (ChapterEnd görünür) bir kez, beklenmeden. Yalnız yayındaki bölüm (`404 chapter_not_found`). Yeniden okuma 6 saatte en çok +1 sayılır; yazarın kendi bölümü kaydedilmez (`finishCount: 0`). `react` hız sınırı. `premiere` bayrağı açıkken ve bölümün prömiyer penceresindeyse ilk 50'ye `"firstReaderRank": 1-50` (aynı kişi tekrar çağırırsa aynı sıra; 51. ve sonrası alanı almaz). |
| `GET /v1/stories/:storyId/soundtrack` | misafir | `{ "songs": [{ "chapterId", "number", "song": { "trackId", "title", "artist", "artworkUrl", "durationMs", "appleMusicUrl", "storefront" } }] }` yalnız yayındaki bölümler, sırayla. Kaynak `chapterExtras` aynası (sync); bozuk şarkı yansımaz. |
| `POST /v1/scheduled/:chapterId/publish-now` `{ "storyId" }` | yazar | "Şimdi yayınla" (planlı bölüm menüsü, 4.7 düzeltmesi): dakikalık işin transaction'ı plan zamanı beklenmeden, aynı duyuruyla (Hatırlat diyene tek `chapter_reminder`, takipçi/okura `new_chapter` ya da `premiere_started`, susturana yok; prömiyerse oda sync'te açılır). `{ "status": "published", "chapterNumber" }`; bölüm zaten yayındaysa (çift çağrı, iş önce davrandı) `{ "status": "already_published" }`, yeniden yayın ve duyuru yok. Başkasının hikâyesi `403 not_author`, hikâye yok `404 story_not_found`, plan yok `409 not_scheduled`, hikâye yayında değil `409 story_not_published`. `scheduledPublish` bayrağı kapalıyken `404`. `react` hız sınırı. Stüdyo menüsü ve editördeki PublishSheet bu uca gider; istemci bu yolda `announceStory` çağırmaz. |
| `PUT /v1/chapters/:chapterId/poll` | yazar | Faz 3 ucu + `"revealNext": boolean` (varsayılan `true`, "Sonucu sonraki bölümde açıkla"). Açıkken oy veren otomatik "Haber ver" listesine girer. Anket görünümünde `"revealNext"`. Bölüm yayındaysa her değişiklik `409 poll_locked` (editör seçenekleri ve soruyu kilitli gösterir). `DELETE` serbest (bölüm silinirken editör siler). |

**Planlı yayın (sunucu, `scheduledPublish` bayrağı).** İstemci (PR 4.1/4.7) planlanan bölümü
`stories/{id}/scheduledChapters/{chapterId}`'ye taşır ve `stories.nextChapter`'ı yazar. API sürecinin
dakikalık işi zamanı gelen planı Admin SDK transaction'ıyla yayınlar: `chapters/{n}` (n = o anki
`chaptersCount`), `draftChapters` + `_meta`, hikâye üstverisi (istemcinin `chapterMetadata` /
`chapterIdentityFields` hesabının kopyası, `server/feed/lib/chapterMeta.js`), `nextChapter: null`, planlı doküman
silinir, prömiyerse `chapterExtras/{id}.premiere = { startsAt }` (bu alanı yalnız sunucu yazar). Plan değiştiyse
ya da iptal edildiyse dokunmaz (`skipped`). Bayrak kapalıyken hiçbir şey yayınlanmaz (acil kapatma). Yazar
planlıyken eski sürümle başka bölüm yayınlarsa `nextChapter.number` sync'te düzeltilir ve plan
hatırlatmaları o yayında tüketilmez.

**Bildirimler (Firestore `notifications`, deterministik kimlik, Türkçe yazılı metin + `data.i18n`).**

| Tür | Kime | Kimlik | `data.i18n` anahtarları · parametreler |
|---|---|---|---|
| `new_chapter` (sunucu) | Planlı yayında takipçiler + `views.count ≥ 2` okurlar (en çok 500); Hatırlat diyenler, hikâyeyi susturanlar (`users/{uid}/storyMutes/{storyId}`), yazarla engelliler çıkar. Hemen yayında duyuruyu istemci yapar (değişmedi). | `newChapter_<bölüm>_<alıcı>` | `notifications.newChapterTitle`, `notifications.newChapterMessageNumbered` (istemcide var) · `{ author, story, chapter }`; `data: { storyId, storyTitle, chapterId, chapterNumber }` |
| `chapter_postponed` | Plan iptal edildi (sayı artmadan `nextChapter` kalktı): Hatırlat diyenler; satırları silinir. Susturma süzmez (kişinin kendi Hatırlat'ı). | `chapterPostponed_<bölüm>-<planSaniye>_<alıcı>` | `notifications.chapterPostponedTitle`, `notifications.chapterPostponedMessage` · `{ story }` |
| `schedule_failed` | Yazara: planlı bölüm 3 denemede yayınlanamadı (bölüm planlı kalır; Stüdyo'dan "Şimdi yayınla"). | `scheduleFailed_<bölüm>-<planSaniye>_<yazar>` | `notifications.scheduleFailedTitle`, `notifications.scheduleFailedMessage` · `{ story }` |

Uygulama içi bildirim listesi ve okunmamış rozeti, kişinin `storyMutes` kayıtlarındaki hikâyelerin
`new_chapter`, `premiere_started` ve `chapter_postponed` bildirimlerini göstermez (karar §12-11; istemci süzgeci
`features/notifications/utils/mutedNotifications.ts`). `chapter_reminder` ve `poll_result` susmaz.

Bu üç önek (`newChapter_`, `chapterPostponed_`, `scheduleFailed_`) `chapterReminder_`/`pollResult_` gibi
istemciye kapalı olmalı (`firestore.rules`, PR 4.1). İstemci metinleri PR 4.7'de.

`GET /health` (Faz 4): `"scheduled": { "enabled", "overdue", "failed" }`. `overdue`: zamanı 10 dakikadan fazla
geçmiş ve hâlâ bekleyen plan; bayrak açıkken > 0 ise `503` (uyarı e-postası). `failed`: 3 denemede
yayınlanamamış (sağlığı bozmaz). Sync kaynaklarına `chapterExtras` ve `storyMutes` eklendi.

### Prömiyer (Faz 4, PR 4.8)

Plan: `docs/V4-FAZ4-PLANI.md` §4. Bütün uçlar `premiere` bayrağının arkasında: kapalıyken `404
premiere_disabled` (sunucu tarafı kapı). Hepsi giriş ister. Oda prömiyerli bölüm yayına girince açılır
(sync: plan yayında ve `nextChapter.premiere` true idi; "Şimdi yayınla" da dahil) ve **1 saat** sürer. Oda yoksa,
hikâye gizliyse ya da yazarla izleyici arasında engel varsa `404 premiere_not_found` (odanın varlığı da ele
verilmez). Okurun o bölüm için bitiş kaydı yoksa oda **kilitli** (`403 locked`); yazar her zaman girer.

| Uç | Kimlik | Yanıt |
|---|---|---|
| `GET /v1/premieres/:chapterId` | giriş | `{ "chapterId", "storyId", "state": "open"\|"locked"\|"closed", "closed", "startsAt", "endsAt", "inRoom", "messageCount", "isAuthor", "firstReaderRank", "moveNoticeKey", "moved", "now" }`. `locked` yalnız bitirmeyen okura (süre dolmuşsa `closed: true`). `inRoom`: son 2 dk'da odayı yoklayan kişi, 15 sn önbellekli, 3'ün altında `null`. `moveNoticeKey`: oda açıkken `"reader.premiere.moveNotice"` (giriş alanının üstündeki sabit uyarı: "Sohbet bitince mesajlar bölümün yorumlarına taşınır."), kapalıyken `null`. `moved`: mesajlar yorumlara taşındı. |
| `GET /v1/premieres/:chapterId/messages?after=<id>` | bitirmiş / yazar | `{ "messages": [Mesaj], "removedIds": ["…"], "state", "inRoom", "messageCount" }`. `after` yoksa son 50 (eskiden yeniye), varsa ondan sonrakiler (en çok 100). Oda açıkken 4 sn'de bir yoklanır; kapalı odada da okunur (salt okunur). `removedIds`: `after` ve öncesinden son 5 dk'da silinenler (listeden çıkar). Okurlar arası engel süzülür. |
| `POST /v1/premieres/:chapterId/messages` `{ "body", "quoteText"?, "paragraphKey"? }` | bitirmiş / yazar | `201 { "message": Mesaj }`. `body` 1-500, `quoteText` ≤ 300 karakter (kırpılır); `paragraphKey` `[A-Za-z0-9_-]{1,24}`. Hatalar: `400 empty_body` · `too_long` · `bad_paragraph`, `403 locked`, `409 room_closed`. Hız: kişi başına 3 sn'de 1, dakikada 15 (`429 rate_limited`). |
| `DELETE /v1/premieres/:chapterId/messages/:id` | sahibi / yazar | `204`. Yalnız oda açıkken (`409 room_closed`); silinen mesaj yorumlara taşınmaz. Başkasının mesajı `403 not_allowed` (yazar hariç). |
| `POST /v1/premieres/:chapterId/messages/:id/report` `{ "reason" }` | bitirmiş / yazar | `201 { "ok": true }` (tekrar `200`). `reason` gönderi şikâyetiyle aynı liste; kendi mesajı `400 cannot_report_self`. `premiere_reports`; birleşik admin kuyruğunda `kind: "premiere_message"`, kararı `POST /v1/admin/premiere-messages/:id/resolve`. |
| `GET /v1/premieres/:chapterId/summary` | yazar | `{ "chapterId", "storyId", "state", "final", "startsAt", "endsAt", "finishedInWindow", "messages", "chatters", "reminded", "remindedCame", "topParagraph": { "paragraphKey", "messages" } \| null, "firstReaders": { "count", "users": [UserRef ×5] } }`. Oda açıkken canlı (`final: false`), kapanışta donar (`final: true`). Okur `403 not_author`. Bölüm yorum sayısı ve paragraf sayaçları Firestore'dan (`chapterStats`), anket mevcut uçtan istemcide. |

**Mesaj:** `{ "id", "user": UserRef, "body", "quoteText", "paragraphKey", "createdAt", "isAuthor", "isLoyalReader", "mine" }`.

**Kapanış (API'nin dakikalık işi, bayraktan bağımsız).** Süre dolunca oda kapanır (`closed_at`, özet donar),
silinmemiş mesajlar Firestore'a taşınır (karar §12-4), **bildirimsiz**:

- Kök yorum `stories/{id}/comments/premiereRoot_<bölüm>`: yazar adına, `content: "Prömiyer sohbeti · N mesaj"`,
  `parentId: null`, `chapterId`, `chapterIndex` (0 tabanlı), `premiereRoot: <bölüm>`, `premiereMessages: N`.
- Her mesaj `comments/premiere_<mesajId>`: `parentId: "premiereRoot_<bölüm>"`, mesaj sahibinin `userId`'si,
  `content` = mesaj, `quoteText` (varsa), `premiereMessageId`, `chapterId`, `chapterIndex`, `createdAt` = mesaj
  zamanı, `likesCount: 0`, `isEdited: false`. Paragraf yorumu değildir (`paragraphKey` yazılmaz).
- `stories.commentsCount` ve `chapterStats/{bölüm}.commentsCount` aynı transaction'da gerçekten oluşan doküman
  kadar `increment()`. Taşıma 100'lük parçalarla; yarıda kesilirse kaldığı mesajdan sürer, yeniden koşu sayacı
  şişirmez. Kök kimliği başka bir yorumdaysa taşıma durur (`/health` `premieres.stuck`).

**Bildirimler** (deterministik kimlik, `data.premiere: true`):

| Tür | Kime | Kimlik | `data.i18n` anahtarları · parametreler |
|---|---|---|---|
| `premiere_started` | Planlı prömiyer yayında, `new_chapter` (sunucu) yerine aynı alıcılara; bayrak kapalıyken `new_chapter` gider. Hatırlat diyen yine `chapter_reminder` alır. | `premiereStarted_<bölüm>_<alıcı>` | `notifications.premiereStartedTitle`, `notifications.premiereStartedMessage` · `{ author, story, chapter }`; `data: { storyId, storyTitle, chapterId, chapterNumber }` |
| `premiere_summary` | Yazara, oda kapanınca (bayrak açıkken) | `premiereSummary_<bölüm>_<yazar>` | `notifications.premiereSummaryTitle`, `notifications.premiereSummaryMessage` · `{ story, chapter }` |

`premiereStarted_` ve `premiereSummary_` önekleri istemciye kapalı (`firestore.rules` notifications); yorum
kimlikleri `premiereRoot_` ve `premiere_` de istemcinin oluşturmasına kapalı (istemci kimliği önceden alıp
taşımayı durduramaz). Taşınmış yoruma yanıt, beğeni ve silme sıradan yorum gibi. Test:
`scripts/tests/premierePrefixes.rules.test.cjs`. İstemci metinleri ve i18n anahtarları PR 4.9'da.

`GET /health` (PR 4.8): `"premieres": { "enabled", "open", "stuck" }`. `stuck`: süresi 15 dk'dan önce dolmuş ama
yorumlara taşınmamış oda; bayrak açıkken > 0 ise `503`.

### Yazara Sor (Faz 4, PR 4.10)

Plan: `docs/V4-FAZ4-PLANI.md` §5, §10; göç `007_questions.sql`. Kullanıcı uçları `questions` bayrağının arkasında:
kapalıyken `404 questions_disabled` (sunucu kapısı). Admin uçları bayraktan bağımsız.

**Kutu açık mı.** Ayar satırı yoksa (karar §12-10): yayında en az bir hikâyesi olanda **açık**, anonim soru
**kapalı**, yalnız takipçiler kapalı. Kutu izleyiciye kapalıdır: ayar kapalı, iki yönlü engel, gizli hesabı takip
etmiyor, "yalnız takipçiler" açık ve takip etmiyor ya da kendi kutusu. Engel kapalı kutudan ayırt edilmez.

**Gizlilik.** Soranın kimliği sunucuda saklanır (moderasyon ve şikâyet için). Anonim soruda yazara giden hiçbir
yanıtta (`inbox`, Post `question`) ve hiçbir bildirimde yoktur; sorgu kimliği hiç seçmez. Yazara giden
`question_received` bildiriminde **anonim olsun olmasın** `senderId` ve soran kimliği yoktur; adlı soruda yalnız
görünen ad metinde. Soranın kimliği yalnız admin şikâyet listesinde döner.

| Uç | Kimlik | Yanıt |
|---|---|---|
| `GET /v1/users/:userId/question-box` | misafir | Açıksa `{ "open": true, "allowAnonymous", "followersOnly", "answered" }`, kapalıysa yalnız `{ "open": false }`. `answered`: yanıtlanmış (görünen) soru sayısı. |
| `POST /v1/users/:userId/questions` `{ "body", "anonymous"? }` | giriş | `201 { "question": { "id", "anonymous", "createdAt" } }`. `body` kırpılır, 1-300 karakter (kod noktası), bağlantı yok. Hatalar: `400 empty_body` · `too_long` · `links_not_allowed` · `bad_input`, `404 user_not_found`, `403 questions_closed` (kapalı, engel, kendine) · `followers_only` · `anonymous_disabled`, `409 duplicate_question` (aynı alıcıya 24 saatte aynı metin), `429 rate_limited` (aynı alıcıya 24 saatte 5, toplam 20; ayrıca `postBurst`/`postHourly`). |
| `GET /v1/me/question-settings` | giriş | `{ "enabled", "allowAnonymous", "followersOnly", "isDefault" }` (`isDefault`: satır yok, varsayılanlar). |
| `PUT /v1/me/question-settings` `{ "enabled"?, "allowAnonymous"?, "followersOnly"? }` | giriş | Kısmi; aynı görünüm (`isDefault: false`). Boolean değilse `400 bad_input`. |
| `GET /v1/questions/inbox?status=pending\|answered&cursor=&limit=` | alıcı | `{ "items": [Soru], "nextCursor", "pendingCount" }` (`pendingCount` yalnız ilk sayfada). En yeni önce. Adlı soranı sonradan engellendiyse soru listeden düşer; anonim soru düşmez (engelden kim olduğu çıkarılmasın). |
| `POST /v1/questions/:id/answer` `{ "body" }` | alıcı | `201 { "post": Post }`: Akış gönderisi (ekler yok; `#etiket`/`@bahsetme` çıkarılır), soru `answered`. Sorana `question_answered`. `404 question_not_found` (başkasının, silinmiş, kaldırılmış) · `409 already_answered` · `400 empty_body` · `too_long` (500). |
| `DELETE /v1/questions/:id` | alıcı | `204`. Yalnız yanıt bekleyen; yanıtlanmış `409 already_answered` (yanıt gönderisi silinince soru da `deleted` olur). |
| `POST /v1/questions/:id/report` `{ "reason", "note"? }` | alıcı | `201 { "ok": true }`, tekrar `200`. `reason` gönderi şikâyetiyle aynı liste; `note` ≤ 300. |
| `GET /v1/admin/question-reports?status=open\|removed\|dismissed&cursor=` | admin | `{ "items": [{ "question": { "id", "body", "anonymous", "status", "createdAt", "answerPostId", "recipient": User, "askerId", "asker": User\|null }, "reports", "reasons", "firstAt", "lastAt", "entries" }], "nextCursor" }` — soru başına gruplu, en çok bildirilen önce. Sorular birleşik kuyrukta da (`GET /v1/admin/reports`, `kind: "question"`, PR 4.12). |
| `POST /v1/admin/questions/:id/resolve` `{ "action": "remove"\|"dismiss" }` | admin | `{ "resolved" }`. `remove`: soru `removed`, yanıt gönderisi Akış'tan kalkar. Açık şikâyet yoksa `404 no_open_reports`. |

**Soru:** `{ "id", "body", "anonymous", "asker": User | null, "status", "createdAt", "answeredAt", "answerPostId" }` — anonimde
`asker` her zaman `null`.

**Post'a eklenen alan:** `"question": null | { "id", "body", "anonymous", "asker": User | null }` (yanıt gönderisinde
QuestionBlock; Akış, profil Gönderiler, detay). Eski istemci alanı tanımaz, yanıtı düz gönderi olarak gösterir.

**Bildirimler** (Firestore `notifications`, deterministik kimlik, Türkçe metin + `data.i18n`; istemci metinleri PR 4.10 istemci):

| Tür | Kime | Kimlik | `data` · `data.i18n` |
|---|---|---|---|
| `question_received` | Yazara: günün ilk 3 sorusu ayrı ayrı | `questionReceived_<soru>_<alıcı>` | `{ questionId }` · `notifications.questionReceivedTitle`, `notifications.questionReceivedNamedMessage` `{ name }` (adlı) / `notifications.questionReceivedMessage` `{}` (anonim). `senderId` YOK. |
| `question_received` (özet) | Yazara: günün 4. ve sonraki soruları tek dokümanda, her yeni soruda üstüne yazılır ve okunmamışa döner (Europe/Istanbul günü) | `questions_<alıcı>_<YYYY-MM-DD>` | `{ digest: true, count }` · `notifications.questionsDigestTitle`, `notifications.questionsDigestMessage` `{ count }`. `senderId` YOK. |
| `question_answered` | Sorana (anonimde de); soran hesabını sildiyse ya da aralarında engel varsa gitmez | `questionAnswered_<soru>_<soran>` | `{ questionId, postId }`, `senderId` = yazar · `notifications.questionAnsweredTitle`, `notifications.questionAnsweredMessage` `{ name }` |

Üç önek (`questionReceived_`, `questions_`, `questionAnswered_`) istemciye kapalı (`firestore.rules`
notifications). Test: `scripts/tests/questionPrefixes.rules.test.cjs`. Soru metni bildirime girmez.

**Saklama (saatlik iş).** 30 günü dolan yanıtsız soru `deleted` olur ve gövdesi boşalır; silinmiş/kaldırılmış
soruların gövdesi 30 gün sonra boşalır. Açık şikâyeti olan soru beklenir. Hesap silme: alıcının soruları,
şikâyetleri ve ayarı gider; soranın yanıtsız soruları gider, yanıtlanmışlarda kimliği düşer (`asker_id` NULL,
anonim) ki yazarın yanıtı kalsın.

### Sadık Okurlar (Faz 4, PR 4.11)

Plan: `docs/V4-FAZ4-PLANI.md` §6.5, §7, karar §12-5 ve §12-6; göç `008_loyal.sql`. Uçlar `loyalReaders`
bayrağının arkasında: kapalıyken `404 loyal_readers_disabled`. Gecelik iş bayraktan bağımsız hesaplar.

**Liste (gecelik, 03:30 İstanbul).** Hikâye başına ilk 5, `chapter_finishes`'tan; yalnız hikâyenin bugün
yayındaki bölümleri sayılır. Sıra: farklı bitirilen bölüm ↓, toplam bitiş (yeniden okuma dahil) ↓, o sayıya erken
ulaşan önce. Listeye girmek için en az 3 bölüm. Listede olmayanlar: yazar, yazarla arasında engel olan (iki yön),
gizli hesaplar, "Sadık Okur listelerinde görün" kapalı olanlar (`users/{uid}.showInLoyalReaders == false`, sync
aynası `users.show_in_loyal_readers`; alan yoksa açık). **Yetişkin hikâyede liste hiç hesaplanmaz.** Uç okuma
anında da süzer (sonradan gizliye geçen / görünmeyi kapatan / izleyiciyle engelli olan gece beklenmeden düşer;
sıra numaraları gecelik kalır, arada boşluk olabilir). Listeden düşenin rozeti profilde görünmez (iz
`reader_badges`'da kalır).

| Uç | Kimlik | Yanıt |
|---|---|---|
| `GET /v1/stories/:storyId/loyal-readers` | misafir | `{ "readers": [{ "user": UserRef, "rank", "chapters", "rereads" }], "me"? }`. `rereads` = toplam bitiş − bölüm. Yetişkin hikâyede `{ "readers": [] }`. `me` yalnız girişte ve izleyici sıralamadaysa (en az 1 bölüm bitirmiş, listeye girebilir biri) ve sırası ≤ 20 ise: `{ "rank", "toGo", "listed" }`. Listedeyse gecelik sıra, `toGo: 0`, `listed: true`. Değilse canlı sıra, `listed: false` ve `toGo`: listeye girmek için daha bitirilecek bölüm (en az 3 bölüm ve bugünkü 5.'yi geçmek; bu gece girecekse 0; kalan yayındaki bölüm yetmiyorsa `null`). `me` yoksa istemci "Okudukça listeye yaklaşırsın" der. `404 story_not_found` (yok, gizli, engel). |
| `GET /v1/users/:userId/badges` | misafir | `{ "badges": [{ "kind": "loyal_reader"\|"first_reader", "story": { "id", "title", "coverImage" }, "chapterId"?, "rank" }] }` (en çok 50). `loyal_reader`: yalnız şu an listede olduğu hikâyeler, güncel sıra; kişi listelerde görünmeyi kapattıysa yok. `first_reader`: prömiyer İlk okurlarından (`chapterId` ile). Gizli/yetişkin hikâye ve izleyiciyle engelli yazarın hikâyesi yok. Gizli hesabı takip etmeyen ya da engelli izleyiciye `{ "badges": [] }`. |

Yazar istatistikleri (Okunma · Farklı okur · Yorum) için yeni uç yok: sayılar Firestore hikâye dokümanından,
"Sadık okurların" bu listeden gelir (plan §6.5).

**Bildirim** (Firestore `notifications`, Admin SDK, Türkçe metin + `data.i18n`; istemci metinleri 4.11 istemci):

| Tür | Kime | Kimlik | `data` · `data.i18n` |
|---|---|---|---|
| `loyal_reader` | Listeye yeni giren okura, okur + hikâye başına **tek** (düşüp yeniden giren ikinci kez almaz) | `loyalReader_<okur>_<hikâye>` | `{ storyId, storyTitle, rank }`, `senderId` = yazar · `notifications.loyalReaderTitle`, `notifications.loyalReaderMessage` `{ story, rank }` |

Gönderilmez: bayrak kapalıyken girenler ve **dolum gecesi** (ilk koşu ve `backfill-finishes.js --yes`'ten sonraki
koşu; `loyal_job_state.silent_next`). Bunlar duyurulmuş sayılır, sonradan da bildirim almaz. Yazım düşerse ertesi gece
yeniden denenir. Önek istemciye kapalı (`firestore.rules`); test `scripts/tests/loyalPrefixes.rules.test.cjs`.
`NOTICE_ALLOWLIST` ayarlıyken (v4 yayınına kadar, plan §12-13) yalnız listedeki okurlara yazılır; diğerleri
`announced = false` bekler, liste kalkınca o gece hâlâ ilk 5'teyse gider.

### Dönüm noktaları (Faz 4, PR 4.12)

Plan: `docs/V4-FAZ4-PLANI.md` §6.6, karar §12-7, §12-13; göç `009_milestones.sql` (tablo `milestones_reached`
004'te). **Yeni HTTP ucu yok:** tespit sync'te, bildirim API'nin dakikalık işinde; kutlama ekranı bildirimin
`data`'sından çizilir.

**Eşikler (karar §12-7):** hikâyenin farklı okuru (`story_readers`, `stories/{id}/views` doküman sayısı)
10 · 50 · 100 · 500 · 1.000; yazarın takipçisi (`followers`) 10 · 50 · 100 · 500; hikâyenin yayındaki bölümü
(`chapters`) 10 · 25 · 50 · 100.

**Tespit (sync, bayraktan bağımsız).** Geçilen eşik `milestones_reached`'e bir kez girer (konu + tür + eşik).
Bir türün ilk tam eşitlemesi (deploy sonrası) o ana kadar geçilmiş eşikleri `silent` yazar ve türü
`milestone_seeded`'a ekler: Faz 4'ten önceki geçişler kutlanmaz.

**Bildirim (dakikalık iş, `milestones` bayrağı).** Bayrak kapalıyken bekleyen satırlar `skipped` olur (sonra
açılınca da gitmez). Açıkken konu + tür başına yalnız en büyük bekleyen eşik bildirilir, küçükler `skipped`;
yazar ya da hikâye aynada yoksa (silindi, gizli) `skipped`. `NOTICE_ALLOWLIST` ayarlıyken yalnız listedeki
yazarların satırları işlenir, diğerleri `pending` bekler (plan §12-13; sayma ve kapatma sorguları orada).

| Tür | Kime | Kimlik | `data` · `data.i18n` |
|---|---|---|---|
| `milestone` | Yazara, `senderId` = kendisi | `milestone_<yazar>_<metric>_<eşik>[_<hikâye>]` (`metric`: `readers` · `followers` · `chapters`) | `{ metric, value, days, authorName, handle, storyId?, storyTitle?, coverImage? }` (`days`: ilk hikâyeden bu yana gün ya da `null`) · `notifications.milestoneReadersTitle/Message`, `milestoneFollowersTitle/Message`, `milestoneChaptersTitle/Message` `{ value, story }` (`value` ham sayı; istemci biçimler) |

Önek istemciye kapalı (`firestore.rules`); test `scripts/tests/milestonePrefixes.rules.test.cjs`. Hesap silme:
yazarın ve hikâyelerinin satırları gider (`accountPurge.js`).

### Gönderi etkileşim bildirimleri (`FEED_NOTICES=1`)

API biriminin ortamında `FEED_NOTICES=1` (`flags.conf`, /config'e girmez) iken Firestore `notifications`
dokümanı yazılır; varsayılan kapalı. Kapalıyken liste uçları yine çalışır. Push: push-worker dokümanı
olduğu gibi gönderir. Kod: `services/postNotices.js` (olay), `services/postDigest.js` (özet),
`lib/postNotices.js` (kimlik ve metin), `lib/postNoticeCopy.js` (11 dil).

| Tür | Ne zaman | Kimlik | `data` | Dokununca (v4) |
|---|---|---|---|---|
| `post_reply` | Gönderine yanıt (yanıtlanan kişiye; 3. seviyede yerleşim kaysa da) | `postReply_<yanıt>_<alıcı>` | `{ postId: <yanıt>, targetPostId }` | yanıt (`/post/<yanıt>`) |
| `post_quote` | Gönderin alıntılandı | `postQuote_<alıntı>_<alıcı>` | `{ postId: <alıntı>, targetPostId }` | alıntı gönderisi |
| `post_mention` | Gönderide `@bahsetme` | `postMention_<gönderi>_<alıcı>` | `{ postId }` | bahseden gönderi |
| `post_like` | Beğeni özeti | `postLikes_<gönderi>_<alıcı>_<tur>` | `{ postId, count }` | gönderin |
| `post_repost` | Yeniden paylaşım özeti | `postReposts_<gönderi>_<alıcı>_<tur>` | `{ postId, count }` | gönderin |

Ortak alanlar: `userId` alıcı, `senderId` (özette en yeni etkileşen), `senderName`, `senderAvatar`,
`title`/`message` **alıcının push dilinde** (`userPushTokens/{uid}.language`; yoksa Türkçe), `data.i18n`
(`notifications.post*Title/Message`, `post*TwoMessage` `{ name, other }`, `post*ManyMessage` `{ name, count }`).
Aynı kişiye tek olay bildirimi: yanıt > alıntı > bahsetme.

- **Kim almaz:** kendi gönderisine etkileşen; aynada olmayan (silinmiş) hesap; gönderiyi göremeyen
  (iki yönlü engel, takip etmediği gizli hesap); etkileşeni sessize almış kişi.
- **Tercihler** (`notificationSettings`): yanıt/alıntı `commentNotifications`, bahsetme
  `mentionNotifications`, beğeni/paylaşım `likeNotifications`. Kapalıysa doküman `pushSent: true` ile
  yazılır: listede görünür, push gitmez (bugünkü türlerle aynı anlam).
- **Özet (beğeni, yeniden paylaşım):** dakikalık iş. Etkileşim 60 sn eskimeden bildirilmez (bu sürede
  geri alınan HİÇ yazılmaz); aynı gönderiye en çok 30 dk'da bir özet; ilk turda yalnız son 15 dk.
  Yazılmış özet geri alınmaz. Yanıt, alıntı, bahsetme olay başına ve anında.
- **Eski istemciler:** `data.route` bilerek yok. 4.0.0 (OTA'sız) ve 3.0.1 türü tanımaz: genel zil
  ikonu, dokümandaki yazılı metin; dokununca bir yere gitmez (3.0.1'de `/post` rotası yok).
- Önekler istemciye kapalı (`firestore.rules`); test `scripts/tests/postNoticePrefixes.rules.test.cjs`.

### Değişmeyenler

`GET /health`, `GET /config`, `GET /v1/me`.

`GET /config` → `{ "flags": { … } }`: sunucuda varsayılan yok, değer systemd birimindeki `FEATURE_FLAGS`
JSON'unun aynısı (okunamazsa `{}` = hepsi kapalı). İstemci varsayılanları `features/flags/flags.ts`'te
(hepsi kapalı). 11 Aralık 2026'da canlı değer:
`{"feed":true,"paragraphComments":true,"selectionMenu":true,"chapterEnd":true,"presence":true}`.
Faz 3'ün diğer bayrakları (`chapterSong`, `appleMusic`, `ambience`, `premiere`) kapalı. 17 Aralık 2026 itibarıyla
Faz 4'ten `questions`, `loyalReaders`, `milestones` açık (bildirimleri `NOTICE_ALLOWLIST` ile yalnız test
hesaplarına; `flags.conf`, /config'e girmez). Kesin canlı değer için sunucuda `curl -s localhost:<port>/config`.
