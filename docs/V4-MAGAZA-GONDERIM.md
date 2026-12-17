# Bluma 4.0.0 · Mağaza gönderimi (17 Aralık 2026 akşamı)

Bu akşam **yalnız gönderiyoruz**; yayın elle yapılacak (App Store "Manually release this version", Play
"Managed publishing"). Komutların hepsini Samet çalıştırır. Bu belge `v4/native`'e sürüm PR'ıyla girdi
(4.0.0, iOS build 32, Android versionCode 25). Sırayla git; bir adımı atlama.

Kaynaklar: `V4-YAYIN-ONCESI.md` (tek liste), `GIZLILIK-POLITIKASI-V4.md`, `EAS-OTA.md`, `V4-FAZ4-KAPANIS.md`.

---

## 0. Göndermeden önce bil

**KIRMIZI (gönderimi engelleyen): yok.** Bulunan tek engel sürüm PR'ıyla kapandı: `autoIncrement` açıkken EAS,
`app.json`'daki 30/23'ü 31/24'e çıkaracaktı. 31/24'ü `release/3.0.2` kullandı, Play 24'ü reddederdi. Ayrıca
artırılmış numara commit'e girmediği için binary'nin runtime'ı hiçbir commit'ten yeniden üretilemezdi (build
numarası fingerprint'e giriyor) ve v4'e OTA hedeflenemezdi.

**Bu akşam atlanırsa gönderim yanlış olur (adım 1 ve 3):**

1. EAS `production` ortamında `EXPO_PUBLIC_FEED_API_URL` yoksa v4 binary'si bütün v4 özelliklerini kapalı
   açar (bayraklar `GET /config`'ten gelir, adres yoksa istek hiç atılmaz). Bunu derleme hatası olarak
   görmezsin; yalnız `env:list` gösterir.
2. Gizlilik politikası canlıda hâlâ **6 Temmuz 2026** sürümü (v4 metinleri yok). `presence`, `questions`,
   `loyalReaders`, `chapterSong` canlıda açık. Politika App Privacy formundan ve gönderimden önce
   güncellenmeli.

**Yayın (Release) düğmesine basmadan önce karar (gönderimi etkilemez):**

| # | Konu | Neden önemli |
|---|---|---|
| R1 | **Wrapped 2026 v4'te yok** (`app/wrapped.tsx` yalnız `release/3.0.2`'de) | v4'e güncelleyen kullanıcı Wrapped'i kaybeder. 20 Ara push'unun bağlantısı v4'te "bulunamadı" sayfasına düşer. Wrapped yalnız JS ise v4 runtime'ına OTA ile taşınabilir (`v4/wrapped-2026` dalı açık ama boş). Bunu yapmadan Wrapped sezonu bitmeden yayınlama. |
| R2 | **Hesap silme doğrulaması (1.2) yapılmadı** | Apple 5.1.1(v). Uygulamadaki silme yolu var; sunucu tarafının eksiksiz sildiği canlıda kanıtlanmadı. Politikadaki silme cümlesi (aşağıda a-7) buna bağlı. |
| R3 | **Bölüm kimliği göçü (§9) uygulandığına dair kanıt yok** | Yerelde yalnız 2 Ara kuru çalıştırması var (`applied: false`, 466 sourceId, 208 hikâye). `VPS-KURULUM-FEED.md` §9: "v4 mağazaya çıkmadan önce bir kez". Uygulanmazsa eski hikâyelerde Akış'tan bölüme bağlanma ve spoiler örtüsü çalışmaz. Sunucu işi, Samet. |
| R4 | `NOTICE_ALLOWLIST` açık kalıyor | Aşağıda "Kontroller" › 8. |
| R5 | `V4-KODLAMA-PLANI.md` §5 native listesi boş değil | SDK 57, 3.11.2 tek seçilebilir metin + VoiceOver/TalkBack düzeltmesi, tarih seçici, galeriye kaydetme, MusicKit `resume()`, kış ikonları bu binary'de **yok**. Hepsi ayrı bir native sürüm ister (OTA ile gelmez). Yedekleri çalışıyor: "Başka" çipi gizli, "Kaydet" paylaşım sayfasına düşüyor. |

---

## 1. Ortam değişkenleri (build'den önce, 2 dk)

```bash
cd /Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-magaza
```

```bash
npx eas-cli env:list production --format short
```

```bash
npx eas-cli env:list preview --format short
```

| Değişken | production | preview | Not |
|---|---|---|---|
| `EXPO_PUBLIC_FEED_API_URL` | **olmalı**: `https://blumaapi.d4tecompany.com` | olmalı (aynı) | Yoksa v4 özellikleri kapalı açılır. `scripts/ota/check-env.cjs` bunu denetlemiyor. |
| `EXPO_PUBLIC_SENTRY_DSN` | olmalı | olmalı | Yoksa hata izleme kapalı. |
| `EXPO_PUBLIC_META_APP_ID` | olmalı | olmalı | Instagram Story bağlantı etiketi. |
| `EXPO_PUBLIC_KLIPY_API_KEY` | olmalı | olmalı | Yoksa DM'de GIF seçici gizlenir. |
| `SENTRY_AUTH_TOKEN` | olmalı (sensitive, değeri görünmez) | olmalı | Native source map yüklemesi. |
| `EXPO_PUBLIC_USE_FIREBASE_EMULATORS` | **OLMAMALI** | olmamalı | `1` ise uygulama "bluma Yerel" kimliğine ve emülatöre geçer. |
| `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST`, `EXPO_PUBLIC_LOCAL_FEED_API_URL` | olmamalı | olmamalı | Yalnız yerel geliştirme. |
| `SENTRY_DISABLE_AUTO_UPLOAD` | olmamalı ya da `true` olmamalı | aynı | |

`EXPO_PUBLIC_FEED_API_URL` production'da yoksa:

```bash
npx eas-cli env:create --environment production --name EXPO_PUBLIC_FEED_API_URL --value https://blumaapi.d4tecompany.com --visibility plaintext
```

---

## 2. Build (temiz ağaçtan; build sürerken 3-5'i yap)

Klasör: `/Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-magaza`. Claude bu klasörü
`v4/native`'in sürüm PR'ı birleşmiş commit'ine **detached** olarak bıraktı (`bluma-faz3`'e dokunma).

```bash
cd /Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-magaza && git status --short && git log --oneline -1
```

Çıktıda `git status` satırı **boş** olmalı; commit, rapordaki merge commit'i olmalı. Boş değilse build alma.

```bash
cd /Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-magaza && LANG=en_US.UTF-8 npx eas-cli build -p ios --profile production --no-wait
```

```bash
cd /Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-magaza && LANG=en_US.UTF-8 npx eas-cli build -p android --profile production --no-wait
```

- Profil `production` → kanal `production`, ortam `production`, `autoIncrement: false`: EAS `app.json`'a
  yazmaz, ağaç temiz kalır. Numara commit'teki değer: iOS **4.0.0 (32)**, Android **4.0.0 (25)**. Android
  çıktısı AAB'dir.
- Build bitince expo.dev'de build sayfasında **Runtime version** şu olmalı (Claude birleşmiş commit'te
  ölçtü): iOS `e4bd1ba8594aede016aa43a498baf019f90baaff`, Android `9c086ac9f28fa3bd5a15663409bf4e143d62b84c`.
  Farklıysa göndermeden önce Claude'a söyle (EAS ile yerel fingerprint sapması; OTA o binary'ye inmez).
- Bu runtime'lar telefondaki preview build'inden (iOS `705b15b`) farklı: izin metinleri ve build numarası
  değişti. `v4/native`'den preview OTA'sı yeni bir preview build alınana kadar koruma tarafından durdurulur.

---

## 3. a. Google Sites gizlilik politikası (İngilizce, tamamı)

Sayfa: https://sites.google.com/view/bluma-privacy-policy → Google Sites düzenleyicisinde aç. Her parçayı
belirtilen başlığın altına yapıştır, sonra **Publish**. Aşağıdaki metin `GIZLILIK-POLITIKASI-V4.md`
(Faz 3 + Faz 4 eki) ile birebir.

**a-1. "Last updated" satırını değiştir:**

> Last updated: December 17, 2026

**a-2. "Types of Data Collected" altında, "Usage Data"dan sonra yeni alt başlık olarak:**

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
>
> **Chapters you finish.** When you reach the end of a chapter, we record on our server, with your account,
> which chapter you finished and when. We use this to open a chapter's premiere chat to readers who have
> finished it, to award the "First readers" badge and to compute the "Loyal Readers" list. Other people never
> see which chapters you finished; they only see the result (your rank on a Loyal Readers list or a badge).
>
> **Loyal Readers lists and reader badges.** Each story may show the up to 5 people who have read it the most,
> with their name, profile photo and number of chapters read. These lists and your "Loyal Reader" and "First
> readers" badges are public, including on your profile. Private accounts are never listed, and you can remove
> yourself from all lists at any time in Settings › Privacy › "Appear in Loyal Reader lists". Stories for
> adult audiences have no Loyal Readers list.
>
> **Premiere chat.** Messages you write in a chapter's premiere chat are visible to readers who have finished
> that chapter. When the chat closes, its messages are kept as replies under the chapter's comments and are
> treated like your other comments (you can delete them, others can report them).
>
> **Questions to authors ("Ask the author").** When you ask an author a question, we store the question
> together with your account identifier, **also when you ask anonymously**. For an anonymous question, your
> identity is never shown to the author or to any other user, and it is not included in the notification the
> author receives. We use it only to review reports of rule violations and when we are required to by law.
> If the author answers, the question and the answer are published in the Feed and on the author's profile
> (anonymous questions without your name).
>
> **Notification preferences for a story.** If you turn off notifications for a story, we store that choice
> with your account (not only on your device) so that our server does not notify you about that story.
>
> **Milestones.** We count a story's readers, an author's followers and a story's chapters to congratulate the
> author when a milestone is reached (for example 100 readers). We store only that the milestone was reached.

**a-3. "Links to Other Websites"tan ÖNCE yeni başlık "Third-Party Services":** (sayfadaki Sentry cümlesi
yerinde kalır)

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

(İki bağlantıyı Google Sites'ta link olarak ekle: metni seç › bağlantı simgesi.)

**a-4. "Retention of Your Personal Data" sonuna:**

> Reading activity records are deleted within 24 hours. Chapter reminders and poll-result requests are deleted
> once the notification is sent. Matched YouTube video IDs (which are not personal data) are kept for at most
> 30 days. Records of the chapters you finished are kept as long as your account exists. Unanswered
> questions are deleted after 30 days; the text of deleted or removed questions is erased 30 days later
> (unless a report about the question is still being reviewed).

**a-7. ⚠️ YALNIZ 1.2 HESAP SİLME DOĞRULAMASI GEÇİNCE: "Delete Your Personal Data" altına.** Doğrulama
sorgusu (`V4-YAYIN-ONCESI.md` "Doğrulama sorgusu") her satırda 0 dönmeden yapıştırma. Bu akşam doğrulama
yapılmadıysa bu paragrafı **ekleme**; gönderim bu paragraf olmadan da doğru.

> When you delete your account, we also delete from our own server your Feed posts, likes, reposts, poll votes,
> chapter reminders and reading activity. If one of your Feed posts has replies, its content is erased and only
> an empty placeholder remains so that the conversation stays readable. We also delete your chapter-finish
> records, your places on Loyal Readers lists and your badges, your premiere chat messages, your story
> notification preferences, the questions you received and the questions you asked that were not answered. In
> questions you asked that were answered, your account identifier is removed and the question stays anonymous,
> so that the author's answer remains.

(İlk iki cümle Faz 3'ün eksik "Akış verisi hesapla silinir" cümlesi, `V4-YAYIN-ONCESI.md` 1.3; geri kalanı
Faz 4 eki madde 7, `server/feed/services/accountPurge.js` ile birebir.)

Yayımladıktan sonra sayfayı gizli pencerede aç, "Last updated: December 17, 2026" ve "Third-Party Services"
görünüyor mu bak.

---

## 4. b. App Store Connect › App Privacy

App Store Connect › Apps › Bluma › (sol menü) **App Privacy** › Data Types › **Edit**. Tüm satırlarda
"Used to track you" = **No** (Bluma IDFA istemiyor, ATT yok). Sonunda **Publish**.

| Kategori › Veri türü | Seç | Linked to user | Amaç(lar) | Not |
|---|---|---|---|---|
| Contact Info › **Email Address** | ✓ | Yes | App Functionality | Hesap, giriş |
| Contact Info › **Name** | ✓ | Yes | App Functionality | Görünen ad, kullanıcı adı |
| User Content › **Photos or Videos** | ✓ | Yes | App Functionality | Profil, kapak, sohbet ve Akış görselleri |
| User Content › **Audio Data** | ✓ | Yes | App Functionality | Sohbette sesli mesaj (3.0'da da vardı, beyanda eksikti) |
| User Content › **Emails or Text Messages** | ✓ | Yes | App Functionality | Uygulama içi DM'ler (temkinli yol) |
| User Content › **Other User Content** | ✓ | Yes | App Functionality | Hikâye, yorum, paragraf yorumu, Akış gönderisi, anket oyu, prömiyer sohbeti, Yazara Sor |
| Identifiers › **User ID** | **✓ YENİ** | Yes | App Functionality | Firebase kimliği her Akış/okuyucu isteğinde kendi sunucumuza gidiyor |
| Identifiers › **Device ID** | ✓ | Yes | App Functionality, Analytics | Push token, Firebase Analytics örnek kimliği. YouTube kararı ↓ |
| Usage Data › **Product Interaction** | ✓ | **Yes** (değişti) | Analytics, **App Functionality** (ekle) | "Şu an okuyor", bölüm bitirme kaydı, özellik analitiği. YouTube kararı ↓ |
| Diagnostics › **Crash Data** | ✓ | No | App Functionality | Sentry |
| Diagnostics › **Performance Data** | ✓ | No | App Functionality | Sentry izleme (%20 örnekleme) |
| Location, Financial Info, Health & Fitness, Contacts, Browsing History, Purchases, Sensitive Info | ✗ | — | — | |

**YouTube kararı (`chapterSong` canlıda açık, artık ertelenemez):** gömülü YouTube oynatıcısı Google'ın kendi
sayfası; Google cihazdan IP, çerez ve izleme bilgisi toplayabiliyor ve reklam gösterebiliyor. Önerim temkinli
yol: **Product Interaction** ve **Device ID** satırlarına amaç olarak **Third-Party Advertising** ekle,
"Used to track you" yine **No**. Eklemezsen beyan Apple'ın "üçüncü taraf kodun topladığı da beyan edilir"
kuralına göre eksik kalır.

Ayrıca: **Privacy Policy URL** aynı (`https://sites.google.com/view/bluma-privacy-policy`).

---

## 5. c. Play Console › Veri güvenliği

Play Console › Bluma › **Policy and programs › App content** › **Data safety** › Manage › Next.

**Genel sorular:**

- Does your app collect or share any of the required user data types? → **Yes**
- Is all of the user data collected by your app encrypted in transit? → **Yes**
- Which of the following methods of account creation does your app support? → **Username and password**,
  **OAuth** (Apple / Google ile giriş)
- Delete account URL → `https://bluma-dc10e.web.app/account-deletion.html`
- Do you provide a way for users to request that some or all of their data is deleted, without requiring
  them to delete their account? → **No**

**Veri türleri** (hepsi: Collected ✓, Shared ✗, "processed ephemerally" ✗):

| Kategori › Tür | Zorunlu / isteğe bağlı | Amaç(lar) |
|---|---|---|
| Personal info › **Name** | Required | App functionality, Account management |
| Personal info › **Email address** | Required | App functionality, Account management |
| Personal info › **User IDs** | Required | App functionality, Account management |
| Photos and videos › **Photos** | Optional | App functionality |
| Audio › **Voice or sound recordings** | Optional | App functionality (sesli mesaj) |
| Messages › **Other in-app messages** | Optional | App functionality (DM) |
| App activity › **App interactions** | Required | App functionality, Analytics ("Şu an okuyor", bölüm bitirme, özellik analitiği) |
| App activity › **Other user-generated content** | Optional | App functionality (hikâye, yorum, Akış, anket, prömiyer sohbeti, Yazara Sor) |
| App info and performance › **Crash logs** | Required | App functionality (Sentry) |
| App info and performance › **Diagnostics** | Required | App functionality (Sentry) |
| Device or other IDs › **Device or other IDs** | Required | App functionality (push), Analytics (Firebase) |
| Location, Financial info, Health, Contacts, Calendar, Files and docs, Web browsing | — (işaretleme) | |

**YouTube:** App Store'daki kararla aynı. Temkinli yol: App interactions ve Device or other IDs için
"Shared" ✓ → amaç **Advertising or marketing** (Google'ın oynatıcısı). Önizlemede "Data shared with third
parties" satırı görünür; bunu kabul etmiyorsan her iki mağazada da işaretleme, ama ikisi tutarlı olsun.

Son ekranda **Save** › Publishing overview'da değişiklik listesine girer (Managed publishing açıksa diğer
değişikliklerle birlikte gönderilir).

**Ayrıca App content › App access:** "All or some functionality is restricted" → talimat: `@bluma_test`
hesabının e-postası ve `<ŞİFRE>`; açıklama: "Sign in with email on the welcome screen."

---

## 6. d. "Yenilikler" (App Store "What's New in This Version" ve Play "Release notes")

Aynı metin iki mağazada. Hepsi 500 karakterin altında (python ile sayıldı). Mağazada açık olan dillere
yapıştır; açık olmayan dili bu akşam açma.

**Türkçe · tr / tr-TR (454)**
```
Bluma 4.0: okumak artık birlikte.

• Akış: takip ettiğin yazarların ve okurların paylaşımları tek yerde
• Paragraf yorumları: bir cümleye takıldıysan tam oraya yaz
• Prömiyer: yeni bölümü okurlarla aynı anda aç, Hatırlat'a bas, kaçırma
• Yazara Sor: sevdiğin yazara soru gönder, cevabı Akış'ta oku
• Sadık Okurlar ve rozetler: hikâyeyi en çok okuyanlar görünür
• Bölüm şarkıları ve paylaşım kartları

Bir sorun görürsen Ayarlar › Yardım & Destek'ten yaz.
```

**English · en-US (467)**
```
Bluma 4.0: reading, together.

• Feed: posts from the writers and readers you follow, in one place
• Paragraph comments: comment right on the line that got you
• Premieres: open a new chapter with other readers, tap Remind me so you don't miss it
• Ask the Author: send a question, read the answer in the Feed
• Loyal Readers and badges: a story's biggest readers get the spotlight
• Chapter songs and share cards

Something off? Tell us in Settings › Help & Support.
```

**Español · es-MX, es-ES / es-419, es-ES (492)**
```
Bluma 4.0: leer, ahora en compañía.

• Feed: lo que publican los autores y lectores que sigues, en un lugar
• Comentarios de párrafo: comenta justo en la línea que te atrapó
• Estrenos: abre un capítulo nuevo con otros lectores y activa el recordatorio
• Pregunta al autor: envía tu pregunta y lee la respuesta en el Feed
• Lectores fieles e insignias: quienes más leen, a la vista
• Canciones de capítulo y tarjetas para compartir

¿Algo falla? Escríbenos en Configuración › Ayuda y soporte.
```

**Português (Brasil) · pt-BR (487)**
```
Bluma 4.0: ler agora é junto.

• Feed: publicações dos autores e leitores que você segue, num só lugar
• Comentários de parágrafo: comente bem na linha que te pegou
• Estreias: abra um capítulo novo com outros leitores e ative o lembrete
• Pergunte ao autor: envie sua pergunta e leia a resposta no Feed
• Leitores fiéis e selos: quem mais lê uma história ganha destaque
• Músicas de capítulo e cartões para compartilhar

Algo errado? Fale com a gente em Configurações › Ajuda e suporte.
```

**Português (Portugal) · pt-PT (493)**
```
Bluma 4.0: ler passou a ser em conjunto.

• Feed: publicações dos autores e leitores que segues, num só lugar
• Comentários de parágrafo: comenta mesmo na linha que te prendeu
• Estreias: abre um capítulo novo com outros leitores e ativa o lembrete
• Pergunta ao autor: envia a tua pergunta e lê a resposta no Feed
• Leitores fiéis e distintivos: quem mais lê uma história ganha destaque
• Músicas de capítulo e cartões para partilhar

Algo errado? Escreve-nos em Definições › Ajuda e suporte.
```

**Bahasa Indonesia · id (481)**
```
Bluma 4.0: membaca kini bersama.

• Feed: postingan penulis dan pembaca yang kamu ikuti, di satu tempat
• Komentar paragraf: komentari tepat di kalimat yang bikin kamu terpaku
• Premiere: buka bab baru bareng pembaca lain, pasang pengingat agar tak ketinggalan
• Tanya Penulis: kirim pertanyaan, baca jawabannya di Feed
• Pembaca Setia dan lencana: pembaca paling setia sebuah cerita tampil
• Lagu bab dan kartu bagikan

Ada yang salah? Tulis lewat Pengaturan › Bantuan & Dukungan.
```

**Deutsch · de-DE (478)**
```
Bluma 4.0: Lesen, jetzt gemeinsam.

• Feed: Beiträge von Autoren und Lesern, denen du folgst, an einem Ort
• Absatzkommentare: kommentiere genau die Zeile, die dich gepackt hat
• Premieren: neue Kapitel gemeinsam öffnen, mit Erinnerung
• Frag den Autor: stell deine Frage, lies die Antwort im Feed
• Treue Leser und Abzeichen: die eifrigsten Leser einer Geschichte im Blick
• Kapitelsongs und Teilen-Karten

Etwas stimmt nicht? Schreib uns unter Einstellungen › Hilfe & Support.
```

**العربية · ar (398)**
```
Bluma 4.0: القراءة صارت معًا.

• Feed: منشورات الكتّاب والقرّاء الذين تتابعهم في مكان واحد
• تعليقات الفقرات: علّق على السطر الذي شدّك تمامًا
• العرض الأول: افتح الفصل الجديد مع القرّاء الآخرين وفعّل التذكير
• اسأل الكاتب: أرسل سؤالك واقرأ الإجابة في Feed
• القرّاء الأوفياء والشارات: أكثر من قرأ القصة في الواجهة
• أغاني الفصول وبطاقات المشاركة

هل من مشكلة؟ راسلنا من الإعدادات › المساعدة والدعم.
```

**日本語 · ja / ja-JP (217)**
```
Bluma 4.0：読書を、みんなで。

• Feed：フォロー中の作者や読者の投稿をひとつの場所に
• 段落コメント：心に残った一文にそのままコメント
• プレミア公開：新しい章をほかの読者と同時に開こう。リマインダーで見逃さない
• 作者に質問：質問を送って、答えはFeedで
• 常連読者とバッジ：作品をいちばん読んでいる人が見える
• 章のテーマ曲とシェアカード

不具合は「設定 › ヘルプとサポート」からお知らせください。
```

**한국어 · ko / ko-KR (233)**
```
Bluma 4.0: 이제 함께 읽어요.

• Feed: 팔로우하는 작가와 독자의 게시물을 한곳에서
• 문단 댓글: 마음에 걸린 바로 그 문장에 댓글을
• 프리미어: 새 챕터를 다른 독자와 함께 열고 알림을 설정하세요
• 작가에게 질문: 질문을 보내고 답변은 Feed에서
• 단골 독자와 배지: 작품을 가장 많이 읽은 독자가 보여요
• 챕터 노래와 공유 카드

문제가 있나요? 설정 › 도움말 및 지원에서 알려 주세요.
```

**繁體中文 · zh-Hant / zh-TW (174)**
```
Bluma 4.0：一起閱讀。

• Feed：你追蹤的作者與讀者的貼文，集中在一處
• 段落評論：在打動你的那一句旁直接留言
• 首映：與其他讀者同時打開新章節，設定提醒不錯過
• 向作者提問：送出問題，在 Feed 閱讀回答
• 忠實讀者與徽章：讀得最多的讀者會被看見
• 章節歌曲與分享卡片

遇到問題？請在「設置 › 幫助與支持」告訴我們。
```

Notlar: Apple Music, ambiyans ve widget bilerek yazılmadı (kapalı). Akış dışındaki dillerde uygulama "Feed"
diyor; metin de öyle. Çince uygulama etiketleri basitleştirilmiş (`zh.json`), metin onları geleneksele çevirdi.

---

## 7. e. App Review notu (İngilizce)

App Store Connect › 4.0.0 sürüm sayfası › **App Review Information**: "Sign-in required" ✓, User name =
`@bluma_test` hesabının e-postası, Password = `<ŞİFRE>`. **Notes** alanına:

```
Thank you for reviewing Bluma 4.0.

DEMO ACCOUNT
Sign in with email on the welcome screen using the demo account above (@bluma_test). It has no followers, so the Feed fills as you follow writers from Discover.

ACCOUNT DELETION (Guideline 5.1.1(v))
Profile tab > gear icon (Settings, top right) > Help & Support > Account Management > Delete Account. Deletion is permanent and removes the account together with its content. A web form is also available at https://bluma-dc10e.web.app/account-deletion.html.

WHAT'S NEW IN 4.0
- Feed (Feed tab): posts, polls and updates from the writers and readers you follow.
- Paragraph comments: select text in a chapter and choose Comment to comment on that paragraph.
- Premieres and scheduled chapters: writers schedule a chapter; readers tap "Remind me" and can join a short chat after finishing it.
- Ask the Author: readers send a question (optionally anonymous to the author); answered questions appear in the Feed and on the author's profile.
- Loyal Readers and badges on story pages; share cards for Instagram Stories.
- Chapter songs: writers can attach a song; it plays through the embedded official YouTube player (YouTube API Services). We do not download or modify YouTube content.

USER-GENERATED CONTENT (Guideline 1.2)
- Terms of Use prohibit objectionable content; explicit sexual content is not allowed and the app is intended for ages 16+.
- Report: stories, comments, paragraph comments, Feed posts, questions, premiere chat messages, direct messages and user profiles all have a Report option ("..." menu) with reasons (spam, harassment, hate, sexual content, minors, violence/self-harm, spoiler).
- Block: users can block any account from its profile or from a post menu; blocked users cannot see the blocker or message them. Users can also mute accounts. Blocking and muting can be undone in Settings > Muted and blocked.
- Moderation: all reports go to a single moderation queue reviewed by our team within 24 hours; content can be removed and the reporter is notified of the outcome. Uploaded images are automatically screened on our server and explicit images are rejected before publishing.

Contact: asamethon@gmail.com
```

Göndermeden önce `<ŞİFRE>` ve e-postayı doldur; parolayı Claude'la paylaşma.

---

## 8. f. Gönderim

### iOS (App Store)

1. Build bitince yükle (Apple ID girişi ya da App Store Connect API anahtarı ister; `ascAppId` eas.json'da):

```bash
cd /Users/sametbalci/Desktop/fantasy/bluma_LATEST/.claude/worktrees/v4-magaza && LANG=en_US.UTF-8 npx eas-cli submit -p ios --profile production --latest
```

2. App Store Connect › Apps › Bluma › sol üst **+** (iOS App yanında) › **4.0.0** sürümünü oluştur.
3. Build işlenince (10-30 dk; e-posta gelir) sürüm sayfası › **Build** › **4.0.0 (32)** seç. Şifreleme sorusu
   çıkmaz (`ITSAppUsesNonExemptEncryption: false`).
4. Her açık dilde **What's New in This Version** ← adım 6.
5. **App Review Information** ← adım 7.
6. Sayfanın altı › **App Store Version Release** › **Manually release this version** seç.
   (Bunu seçmeden gönderirsen onay anında yayına girer.)
7. Sağ üst **Add for Review** › **Submit to App Review**.

### Android (Play)

`eas.json`'da Android için `submit` yapılandırması (servis hesabı anahtarı) yok; AAB elle yüklenir.

1. **Managed publishing'i önce aç:** Play Console › Bluma › **Publishing overview** › "Managed publishing" ›
   **Turn on** (açıksa geç). Açık değilken incelemeye gönderirsen onaylanınca kendiliğinden yayına girer.
2. AAB'yi indir: expo.dev › bluma › Builds › Android 4.0.0 (25) › **Download** (ya da `npx eas-cli build:list
   --platform android --limit 1` çıktısındaki "Application Archive URL").
3. Play Console › **Test and release › Production** › **Create new release**.
4. App bundles › **Upload** › indirilen `.aab`. Play "Version code 25, 4.0.0" göstermeli. (Play App Signing
   açık; yükleme anahtarı EAS'taki.)
5. Release name: `4.0.0 (25)`. **Release notes**: adım 6'daki metinler, dil etiketleriyle:

```
<tr-TR>
…Türkçe metin…
</tr-TR>
<en-US>
…English text…
</en-US>
```

   (Diğer diller: `es-419`, `es-ES`, `pt-BR`, `pt-PT`, `id`, `de-DE`, `ar`, `ja-JP`, `ko-KR`, `zh-TW`; yalnız
   mağazada açık olanlar.)
6. **Next** › uyarıları oku (hata olmamalı) › **Save**.
7. **Publishing overview** › "Changes not yet sent for review" listesinde Production sürümü ve Data safety
   değişikliği görünür › **Send changes for review**.
8. Onay gelince Publishing overview'da **Publish changes** düğmesi çıkar; buna yayın günü basılır.

---

## 9. Kontroller (17 Ara, kod ve yapılandırma)

| # | Kontrol | Sonuç | Durum |
|---|---|---|---|
| 1 | Sürüm numaraları | 4.0.0 · iOS **32** · Android **25**. Tüm dallarda en büyük: `release/3.0.2` 31/24; v4/native'de 30/23 duruyordu. | ✅ PR ile |
| 2 | `autoIncrement` + `appVersionSource: local` | `autoIncrement: true` EAS'ın `app.json`'u yerelde artırıp commit'lenmemiş bırakması demek: ağaç kirlenir, 30/23 → 31/24 çakışır, build numarası fingerprint'e girdiği için (iOS 705b15b → f744f74 ölçüldü) binary'nin runtime'ı commit'ten üretilemez. `false` yapıldı; numara elle, PR'da artırılır. | ✅ PR ile |
| 3 | EXPO_PUBLIC_* (production vs preview) | Kodda kullanılanlar: `FEED_API_URL`, `SENTRY_DSN`, `META_APP_ID`, `KLIPY_API_KEY` (olmalı); `USE_FIREBASE_EMULATORS`, `FIREBASE_EMULATOR_HOST`, `LOCAL_FEED_API_URL` (olmamalı). Değerleri yalnız `env:list` gösterir. | ⏳ Samet, adım 1 |
| 4 | Kanal ve runtime | production build → kanal `production`, runtime fingerprint (iOS `e4bd1ba…`, Android `9c086ac…`). 3.0.x OTA'ları aynı kanal ve `production` dalında ama runtime'ları farklı (3.0.1 iOS `0e6c0a0…`, Android `6faea22…`); EAS güncellemeyi runtime'a göre eşlediği için çakışma yok. | ✅ |
| 5 | `scripts/ota/release.cjs` v4 için | Çalışır, tek koşulla: `store-runtimes.json` (v4/native'de) hâlâ 3.0.1'i tutuyor, bu yüzden `publish --channel production-candidate` v4'te "mağazadaki build'le uyuşmuyor" diye durur (güvenli). Binary mağazaya çıkınca, build commit'inde temiz ağaçtan platform başına `node scripts/ota/release.cjs record-build --platform ios --build "4.0.0 (32)"` ve `--platform android --build "4.0.0 (25)"` çalıştırılır, çıkan dosyalar PR'la girer. `package.json`'da `ota:record-build` betiği yok (hata mesajı onu öneriyor). `release/3.0.2`'deki çoklu runtime sürümü (a3e6d5d) v4/native'de yok; v4'te tek kayıt 3.0.1'in üstüne yazılır, 3.0.x OTA'ları `release/3.0.2`'den çıktığı için sorun değil. | ⚠️ yayından sonra |
| 6 | Bölüm kimliği göçü (§9) | Uygulandığına dair kanıt yok (yalnız 2 Ara kuru çalıştırması, `applied: false`). Sunucuda kuru çalıştırma → uygulama → tekrar kuru (sıfırlar). | ⏳ Samet, yayından önce (R3) |
| 7 | `assetlinks.json` | Yer tutucu değil: `A4:60:C5:…:F8:7B`, `main`'deki "Play uygulama imzası" commit'iyle aynı, hosting'de canlı. Play Console › App integrity › App signing key SHA-256 ile bir kez göz kararı karşılaştır. | ✅ |
| 8 | `NOTICE_ALLOWLIST` açık kalırsa | v4 kullanıcısı (listede değilse): **Sadık Okur** ve **dönüm noktası** bildirimi almaz (satırlar bekler; liste kalkınca gönderilebilir, birikmiş toplu bildirim riski, plan §12-13). **`premiere_started`** ve **`question_received`** hiç yazılmaz, sonra da gelmez: okur prömiyer başladığında, yazar kendisine soru sorulduğunda haber almaz. Özellikler çalışır; yalnız bildirimleri yok. App Review'ı etkilemez. | ⚠️ karar (R4) |
| 9 | İzin metinleri | `NSPhotoLibraryUsageDescription` "Lansman görselini Instagram'da paylaşmak" diyordu; fotoğraf erişimi profil, kapak, sohbet ve Akış görseli için isteniyor (5.1.1 ret riski). Kamera da yalnız sohbeti anıyordu. Dört metin (kamera, fotoğraf, fotoğrafa ekleme, mikrofon) düzeltildi ve 11 dile çevrildi (`i18n/native/*.json`). `NSAppleMusicUsageDescription` 11 dilde, anlamlı. `ITSAppUsesNonExemptEncryption: false` doğru (yalnız HTTPS). | ✅ PR ile |
| 10 | Canlı bayraklar | `/config` 17 Ara: feed, paragraphComments, selectionMenu, chapterEnd, presence, shareCards, chapterAttachments, publishSheet, chapterSong, scheduledPublish, premiere, questions, loyalReaders, milestones açık; appleMusic, ambience, widgets yok (kapalı). Ayrıntı ↓ | ⚠️ 3 not |
| 11 | Gizlilik politikası | Canlı sayfa 6 Temmuz 2026; v4 metni yok. | ⏳ Samet, adım 3 |
| 12 | Hesap silme web sayfası | `account-deletion.html` canlı (200). | ✅ |
| 13 | Doğrulamalar | `npx tsc --noEmit` 0 hata, `yarn lint` temiz, `yarn test` 103 dosya / 766 test geçti, `ota:check` geçti. | ✅ |

**Bayraklar, tek tek:**

- **Açık kalmasında sorun yok:** feed, paragraphComments, chapterEnd, presence (politika metniyle),
  chapterAttachments, publishSheet, scheduledPublish ("Başka" tarih seçicisi gizli, hazır çipler var),
  premiere, questions (politikada anonim soru metniyle), loyalReaders, milestones, shareCards ("Kaydet"
  paylaşım sayfasına düşer).
- **selectionMenu:** iOS cihazda geçti, Android cihazda doğrulanmadı (`V4-SPIKE-NOTLARI.md` §1, 5.1 yapılmadı).
  Android'de sorun çıkarsa sunucudan kapatılabilir; yayından önce bir Android cihazda dene.
- **chapterSong:** iki eksik. (1) `brandBadges.ts` boş: Apple Music / YouTube / Spotify rozetleri yerine
  **kesik çizgili yer tutucu** görünüyor (7.4); App Review şarkılı bir bölüm açarsa yarım iş gibi görünür.
  Rozet dosyaları gelince eşleme OTA ile gider. (2) App Privacy YouTube kararı (adım 4) bu akşam verilmeli.
- **appleMusic, ambience kapalı kalmalı:** `resume()` binary'de yok (5.3 yapılmadı), ses dosyaları yok (7.3).
- **widgets (kapalı) ama widget binary'de:** `targets/widget` iOS widget galerisinde "Bluma" olarak görünür;
  uygulama veri yazmadığı için sürekli "0 gün" gösterir (yazıcı yalnız geliştirici panelinde; Faz 5 işi).
  Bayrak bunu gizlemez. Ret sebebi olması beklenmez ama kullanıcıya boş bir widget sunuluyor; kaldırmak
  `@bacons/apple-targets`'ı çıkaran ayrı bir native değişiklik ister.

---

## 10. Yayından sonra (bu akşam değil)

1. Release kararından önce R1-R5.
2. Binary'ler mağazada yayınlanınca: `record-build` (madde 5) → PR.
3. `V4-YAYIN-ONCESI.md` 6.1-6.4 satırlarına tarih yaz.
