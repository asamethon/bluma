# Bluma 4.0.0 · Mağaza gönderimi (17 Aralık 2026 akşamı)

Bu akşam **yalnız gönderiyoruz**; yayın elle yapılacak (App Store "Manually release this version", Play
"Managed publishing"). Komutların hepsini Samet çalıştırır. Bu belge `v4/native`'e sürüm PR'ıyla girdi
(4.0.0, iOS build 32, Android versionCode 25); 18 Aralık'ta ana ikon Karlı Çiçek olunca numaralar **iOS 34, Android 27** oldu
(33/26 TestFlight/dahili testte kullanıldı). 19 Aralık'ta Android'den ön plan hizmeti izinleri çıkarıldı (Play
beyanı gerekmesin): Android **28**, iOS **34** aynı kaldı (`EAS-OTA.md` › v4 4.0.0). Sırayla git; bir adımı atlama.

Kaynaklar: `V4-YAYIN-ONCESI.md` (tek liste), ASO metinleri bu belgede §6b, `GIZLILIK-POLITIKASI-V4.md`, `EAS-OTA.md`, `V4-FAZ4-KAPANIS.md`.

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
  yazmaz, ağaç temiz kalır. Numara commit'teki değer: iOS **4.0.0 (34)**, Android **4.0.0 (28)**. Android
  çıktısı AAB'dir.
- Build bitince expo.dev'de build sayfasında **Runtime version** şu olmalı (Claude birleşmiş commit'te
  ölçtü, 34/27 ikon PR'ı, temiz `yarn install`): iOS `8ee9e651347a45ab48efbe28fa39dfbe82319658`, Android `e55572d6971326f73f4d183ed647468375edf245`
  (Android 28, izin PR'ı; iOS fingerprint.config.js dondurmasıyla 34'teki değerinde kaldı). iOS 34 yeniden alınmaz;
  Android build'i yalnız `-p android` ile.
  33/26'nın kayıtlı runtime'larından (`303f4f88…` / `b7ea766f…`) farklı: ikon ve build numarası native girdi.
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

## 6b. ASO metinleri 4.0.0 (Promotional Text, Description, Keywords · 13 yerel ayar)

18 Aralık 2026'da yazıldı. Bütün sayılar python ile ölçüldü; aşan alan, alan içi tekrar, Ad/Alt başlık
tekrarı, kategori adı ve rakip marka yok. Uygulamadaki gerçek özellik adları (`i18n/locales/*.json`,
`origin/v4/native`) kullanıldı. **Name ve Subtitle değişmiyor** (Ağustos'taki ASO'nun asıl kazancı onlardı;
değiştirmek sıralamayı sıfırdan kurdurur). Tek istisna: yeni eklenecek **English (U.K.)**.

### Önce bil: hangi ülke hangi alanı indeksliyor

Apple'ın resmi tablosuna göre (App Store Connect Help › App Store localizations) her ülke mağazası
birden fazla yerel ayarı arar. **Türkiye'nin varsayılan dili English (U.K.)'dir, Türkçe ikinci dildir;
en-US Türkiye'de indekslenmez.** 3.0.0 belgesindeki "en-US alanı Türkiye'de de indekslenir" varsayımı
yanlıştı. Türkiye için bedava ikinci keyword alanı **en-GB**'dir ve şu an Bluma'da en-GB yoksa boş duruyor.

| Ülke mağazası | Aranan yerel ayarlar | Bu belgedeki karşılığı |
|---|---|---|
| **Türkiye** | English (U.K.) + Turkish | `tr` + **`en-GB` (Türkçe taşma kelimeleri)** |
| ABD | English (US) + Spanish (Mexico), Portuguese (Brazil), Korean, Arabic, Chinese (Trad.) ve diğerleri | `en-US`, `es-MX`, `pt-BR`, `ko`, `ar`, `zh-Hant` |
| Meksika, Arjantin, Kolombiya, Şili, Peru | Spanish (Mexico) + English (U.K.) | `es-MX` |
| İspanya | Spanish (Spain) + Catalan + English (U.K.) | `es-ES` |
| Brezilya | Portuguese (Brazil) + English (U.K.) | `pt-BR` |
| Portekiz | Portuguese (Portugal) + English (U.K.) | `pt-PT` |
| Endonezya | English (U.K.) + Indonesian | `id` |
| Almanya, Avusturya | German + English (U.K.) | `de-DE` |
| Suudi Arabistan, BAE, Mısır | English (U.K.) + Arabic | `ar` |
| Japonya | Japanese + English (US) | `ja` |
| Kore | Korean + English (U.K.) | `ko` |
| Tayvan, Hong Kong | Chinese (Traditional) + English (U.K.) | `zh-Hant` |

en-GB birçok ülkede indekslendiği için tek bir pazara hizmet edebilir; kullanıcıların büyük çoğunluğu
Türkiye'de olduğu için en-GB keyword alanını Türkçe taşma kelimelerine verdik. Diğer ülkelerde bu
kelimeler zararsızdır, yalnız işe yaramaz.

### Uygulanan kurallar

- iOS'ta sıralamayı Name (30) + Subtitle (30) + Keywords (100) belirler; **Description ve Promotional
  Text indekslenmez** (Apple bunu açıkça söylüyor). Bu ikisi yalnız dönüşüm metnidir.
- Name, Subtitle **ve kategori adı** keyword'de tekrar edilmez. Kategori Books olduğu için `kitap`,
  `books`, `libros`, `livros`, `buku`, `buch` gibi kelimeler bilerek yok.
- Aynı ülkenin iki yerel ayarı arasında da tekrar yok (`tr` ile `en-GB` kesişimi boş).
- Rakip marka yok: 3.0.0 listelerindeki `webnovel` (es, pt-BR, pt, id) ve `chapters` (en) çıkarıldı,
  Kore'deki `웹툰` (alakasız tür, 2.3.7 riski) çıkarıldı.
- Apple ön ek eşler: `öyküler` hem "öykü" hem "öyküler" aramasını, `yazarlık` "yazar" aramasını yakalar.
- Türkçe dışındaki her açıklamada "hikâyelerin çoğu şu an Türkçe" cümlesi var. Boş kütüphaneye düşen
  kullanıcının 1 yıldızı Türkiye puanını da düşürür; beklentiyi baştan doğru kuruyoruz.

### Nereye, nasıl

**App Store Connect** (4.0.0 sürüm sayfası, her dil için sağ üstteki dil menüsünden seç):
Promotional Text, Description, Keywords alanlarını aşağıdakilerle değiştir. Name/Subtitle'a dokunma.
What's New metinleri yukarıda §6'da.

**English (U.K.) ekleme (bir kere, 5 dk):**
1. App Information › sağ üstteki dil menüsü › **Add Localization** › **English (U.K.)**.
2. Name ve Subtitle'ı aşağıdaki en-GB bloğundan yapıştır, Privacy Policy URL'yi en-US'den kopyala.
3. 4.0.0 sürüm sayfasında English (U.K.)'yi seç: Promotional Text, Description, Keywords, What's New
   (en-US §6 metni) gir.
4. Ekran görüntüleri ve önizleme videoları: **en-US setini (`goldie/out/v4-gece/*/en-US`) yükle.** Boş
   bırakırsan Apple birincil dilin (Türkçe) görsellerini gösterir.

**Google Play:** Play'de çapraz indeksleme yok; her dil yalnız o dildeki cihazlara gösterilir ve
**tam açıklama indekslenir**. Her dilde: Kısa açıklama aşağıdaki "Play kısa açıklama", tam açıklama
aynı dilin Description metni. **Türkçe için ayrı, anahtar kelime yoğun Play tam açıklaması var**, onu
kullan. en-GB Play'e eklenmez.

**Ölçüm:** keyword değişikliğinden sonra Apple sıralamayı yeniden hesaplar; ilk 2-3 gün düşüş normal.
Yayından 14 gün sonra App Store Connect › Analytics › Sources › App Store Search, ülke filtresi
Türkiye: gösterim ve indirme, yayın öncesi 14 günle karşılaştır.

> **Çince notu:** mağaza metni Geleneksel Çince, ama uygulamanın `zh` arayüzü Basitleştirilmiş Çince
> (`忠实读者`, `设置`). Tayvan/Hong Kong kullanıcısı için ayrı bir `zh-Hant` arayüzü 4.1'e not.

### Türkçe · `tr`

İndekslendiği yer: Türkiye (en-GB ile birlikte), Kıbrıs.

Name `Bluma: Hikaye Oku ve Yaz` · Subtitle `Ücretsiz aşk romanı, fanfic` (değişmiyor)

**Keywords** (100/100)
```
hikayeler,öyküler,romantik,fantastik,fanfik,okuma,yazarlık,korku,gizem,mafya,vampir,macera,dram,lise
```

**Promotional Text** (158/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0 geldi: her bölümün bir şarkısı var, yeni bölümü okurlarla aynı anda okuyorsun. Akış, Sadık Okurlar ve Yazara Sor da burada. Hâlâ ücretsiz, jetonsuz.
```

**Description** (2027/4000) · *App Store*
```
Ücretsiz. Reklamsız. Jetonsuz. Bluma'da bir hikâyeye başladıysan sonuna kadar okursun: kilitli bölüm yok, bekleme yok, "bölümü aç" ekranı yok.

Bluma, okumayı ve yazmayı sevenlerin Türkçe hikâye topluluğu. Aşk romanları, fanfic, fantastik, gizem, korku ve daha fazlası. İstersen kendi hikâyeni yaz, bölüm bölüm yayınla, ilk okurunla bugün tanış.

YENİ: HER BÖLÜMÜN BİR ŞARKISI VAR
Yazar bölümüne bir şarkı ekler, sen okurken dinlersin. Bluma'dan çıkmadan dinle ya da Apple Music, YouTube veya Spotify'da aç. Yağmur, şömine, kafe, gece ve deniz sesleriyle okuma ortamını sen kur.

YENİ: OKURLARLA AYNI ANDA OKU
Yazar yeni bölümü prömiyerle yayınlar: geri sayım başlar, sen Hatırlat'a basarsın. Bölüm açılınca bitirenler bir saatlik canlı sohbette buluşur. Spoiler yok: sohbete yalnız bölümü bitirenler girer.

YENİ: SEVDİĞİN CÜMLEYE YORUM BIRAK
Bir satır sana dokunduysa tam oraya yorum yaz. Diğer okurların hangi cümlelere yorum bıraktığını gör.

YENİ: AKIŞ
Yazarlar ve okurlar tek yerde: yeni bölümler, alıntılar, teoriler ve anketler. Takip ettiklerinden ve gündemden.

YENİ: SADIK OKURLAR VE YAZARA SOR
Bir hikâyeyi en çok okuyan beş kişi o hikâyenin Sadık Okuru olur ve rozetini taşır. Sevdiğin yazara soru sor, istersen adını gizle, cevabı Akış'ta oku.

KENDİ HİKÂYENİ YAZ
Dikkat dağıtmayan bir yazı stüdyosunda bölüm bölüm yaz. Taslak olarak sakla, hazır olunca tek dokunuşla yayınla ya da yayın saatini planla. Yayınlamak için takipçi sayısına ya da onaya gerek yok.

KALDIĞIN YERDEN DEVAM ET
Okuma ilerlemen hesabına kaydedilir; telefonunu değiştirsen bile bıraktığın satırdan devam edersin. Hikâyeleri indirip internetsiz de okuyabilirsin.

SENİN OKUMA AYARLARIN
Yazı boyutu, satır aralığı ve tema sana kalmış. Gece okumak için tasarlanmış karanlık tema.

11 DİLDE ARAYÜZ
Türkçe, İngilizce, İspanyolca, Portekizce, Endonezce, Arapça, Almanca, Japonca, Korece ve Çince.

Bluma yeni ve hızla büyüyen bir topluluk. Eksik bulduğun ya da olmasını istediğin bir şey varsa Ayarlar > Yardım & Destek'ten yaz. Hepsini okuyoruz.
```

**Play tam açıklama** (2414/4000) · *Play'de indekslenir, anahtar kelime yoğun*
```
Bluma: ücretsiz hikaye oku, kendi hikayeni yaz.

Bluma, hikaye okumayı ve hikaye yazmayı sevenler için yapılmış Türkçe hikaye uygulaması. Aşk romanı, fanfic, fantastik kurgu, korku, gizem, gerilim ve gençlik hikayeleri tamamen ücretsiz. Reklam yok, jeton yok, bölüm kilidi yok.

YENİ: BÖLÜM ŞARKILARI VE OKUMA SESLERİ
Yazar her bölüme bir şarkı ekleyebilir. Hikaye okurken şarkıyı uygulamadan çıkmadan dinlersin ya da Apple Music, YouTube veya Spotify'da açarsın. Yağmur, şömine, kafe, gece ve deniz sesleriyle kitap okuma keyfini kendin kur.

YENİ: PRÖMİYER VE CANLI SOHBET
Sevdiğin yazar yeni bölümü prömiyerle yayınlar: geri sayım başlar, sen Hatırlat'a basarsın. Bölüm yayınlanınca okuyup bitirenler bir saatlik canlı prömiyer sohbetinde buluşur. Sohbete yalnız bölümü bitirenler girer, spoiler yok.

YENİ: PARAGRAF YORUMLARI
Romanda bir cümle seni vurduysa tam o satıra yorum yaz, diğer okurların neler yazdığını gör.

YENİ: AKIŞ
Yazarlar ve okurlar tek yerde: yeni bölümler, alıntılar, teoriler ve anketler. Takip ettiklerin ve gündemdeki hikayeler.

YENİ: SADIK OKURLAR VE YAZARA SOR
Bir hikayeyi en çok okuyan 5 kişi Sadık Okur rozetini taşır. Sevdiğin yazara soru sor, istersen adını gizle, cevabı Akış'ta oku.

ÜCRETSİZ HİKAYE OKU
Romantik hikayeler, aşk romanları, fanfik, fantastik, korku, gerilim, gizem, macera, polisiye, bilim kurgu, mafya ve vampir hikayeleri, şiir ve öyküler. Başladığın hikayeyi sonuna kadar oku; bölüm açmak için ödeme yapmazsın, reklam izlemezsin.

KENDİ HİKAYENİ YAZ VE YAYINLA
Bluma aynı zamanda bir hikaye yazma ve yazarlık uygulaması. Dikkat dağıtmayan yazı stüdyosunda bölüm bölüm yaz, taslak olarak sakla, tek dokunuşla yayınla ya da yayın saatini planla. Hikaye yazmaya başlamak için takipçi sayısına ya da editör onayına gerek yok.

KALDIĞIN YERDEN DEVAM ET
Okuma ilerlemen hesabına kaydedilir; telefon değiştirsen bile bıraktığın satırdan devam edersin. Hikayeleri indir, internetsiz oku.

OKUMA DENEYİMİ SENİN
Yazı boyutu, satır aralığı ve tema senin tercihine göre. Gece hikaye okumak için tasarlanmış karanlık tema.

11 DİLDE ARAYÜZ
Türkçe, İngilizce, İspanyolca, Portekizce, Endonezce, Arapça, Almanca, Japonca, Korece ve Çince.

Ücretsiz hikaye okumak, aşk romanı okumak, fanfic okumak ya da kendi romanını yazıp yayınlamak istiyorsan Bluma tam sana göre.

Eksik bulduğun ya da olmasını istediğin bir şey varsa Ayarlar > Yardım & Destek'ten yaz. Hepsini okuyoruz.
```

**Play kısa açıklama** (73/80) · *Play'de indekslenir*
```
Ücretsiz aşk romanı, fanfic ve hikaye oku; kendi hikâyeni yaz ve yayınla.
```


### English (U.K.) · `en-GB` · **YENİ YEREL AYAR, Türkiye için**

İndekslendiği yer: **Türkiye'nin varsayılan dili**; ayrıca Endonezya, Suudi Arabistan, BAE, Mısır'da varsayılan, Brezilya, Meksika, İspanya, Almanya, Kore, Tayvan'da ikinci dil.

**Name (App Information)** (27/30)
```
Bluma: Read & Write Stories
```

**Subtitle (App Information)** (28/30)
```
Free romance, fanfic, novels
```

**Keywords** (96/100) · *Türkçe, bilerek. Türkiye'de tr alanının devamı*
```
kurgu,gerilim,polisiye,bilimkurgu,gençkurgu,gençlik,romanlar,şiir,edebiyat,yazma,okumak,kurtadam
```

**Promotional Text ve Description:** en-US ile aynı (aşağıda). What's New: §6 English.

### English (U.S.) · `en-US`

İndekslendiği yer: ABD, Japonya (ikinci dil), Kanada, Avustralya ve İngilizce varsayılan diğer ülkeler.

Name `Bluma: Read & Write Stories` · Subtitle `Free romance, fanfic, novels` (değişmiyor)

**Keywords** (97/100)
```
fanfiction,werewolf,vampire,mafia,billionaire,romantasy,fantasy,mystery,horror,teen,drama,fiction
```

**Promotional Text** (166/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0 is here: every chapter has a song, and you read new chapters live with other readers. Plus the Feed, Loyal Readers and Ask the Author. Still free, no coins.
```

**Description** (2180/4000) · *App Store + Play tam açıklama*
```
Free. No ads. No coins. On Bluma, if you start a story you finish it: no locked chapters, no waiting, no "unlock this part" screen.

Bluma is a community for people who love reading and writing stories. Romance, fanfic, fantasy, mystery, horror and more. Have a story of your own? Write it here, publish it chapter by chapter, and meet your first reader today.

NEW: EVERY CHAPTER HAS A SONG
The author adds a song to the chapter and you listen while you read. Play it without leaving Bluma, or open it in Apple Music, YouTube or Spotify. Set the mood with rain, fireplace, café, night or sea sounds.

NEW: READ WITH OTHER READERS, LIVE
Authors can release a chapter as a premiere, with a countdown and a reminder. When it drops, everyone who finishes it meets in a one-hour live chat. No spoilers: only readers who finished the chapter can join.

NEW: COMMENT ON THE LINE THAT GOT YOU
If a sentence hits you, comment right there. See which lines other readers are commenting on.

NEW: THE FEED
Writers and readers in one place: new chapters, quotes, theories and polls from the people you follow and what's trending.

NEW: LOYAL READERS AND ASK THE AUTHOR
The five people who read a story the most become its Loyal Readers and carry the badge. Ask your favorite author a question, with your name hidden if you like, and read the answer in the Feed.

WRITE YOUR OWN STORY
Write chapter by chapter in a quiet, distraction-free studio. Save drafts, publish with one tap or schedule the time. No follower count and no approval needed.

PICK UP WHERE YOU LEFT OFF
Your reading progress is saved to your account, so you continue from the same line on a new phone. Download stories and read offline.

READING, YOUR WAY
Font size, line spacing and theme are yours to set. A dark theme built for reading at night.

11 LANGUAGES
Turkish, English, Spanish, Portuguese, Indonesian, Arabic, German, Japanese, Korean and Chinese. Most stories on Bluma are in Turkish for now; the English community is just starting, and your story could be one of the first.

Bluma is young and growing fast. If something is missing or broken, write to us from Settings > Help & Support. We read every message.
```

**Play kısa açıklama** (74/80) · *Play'de indekslenir*
```
Read free romance, fanfic and novels, or write and publish your own story.
```


### Español (México) · `es-MX` (Play: `es-419`)

İndekslendiği yer: Meksika, Arjantin, Kolombiya, Şili, Peru ve diğer Latin Amerika; **ABD'de de indekslenir**.

Name `Bluma: Lee y Escribe Historias` · Subtitle `Novelas románticas y fanfic` (değişmiyor)

**Keywords** (97/100)
```
romance,amor,gratis,lobos,mafia,vampiros,millonario,juvenil,fantasía,terror,misterio,cuentos,leer
```

**Promotional Text** (166/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: cada capítulo tiene su canción y los estrenos se leen en vivo con otros lectores. Además: Feed, Lectores fieles y Pregúntale al autor. Gratis, sin monedas.
```

**Description** (2275/4000) · *App Store + Play tam açıklama*
```
Gratis. Sin anuncios. Sin monedas. En Bluma, si empiezas una historia la terminas: nada de capítulos bloqueados, esperas ni pantallas de "desbloquear".

Bluma es una comunidad para quienes aman leer y escribir historias. Novelas románticas, fanfic, fantasía, misterio, terror y mucho más. Y si tienes una historia propia, escríbela aquí, publícala capítulo a capítulo y conoce hoy a tu primer lector.

NUEVO: CADA CAPÍTULO TIENE SU CANCIÓN
El autor añade una canción al capítulo y tú la escuchas mientras lees. Escúchala sin salir de Bluma o ábrela en Apple Music, YouTube o Spotify. Crea el ambiente con sonidos de lluvia, chimenea, café, noche o mar.

NUEVO: LEE EN VIVO CON OTROS LECTORES
El autor puede lanzar un capítulo como estreno, con cuenta regresiva y recordatorio. Cuando sale, quienes lo terminan se reúnen en un chat en vivo de una hora. Sin spoilers: solo entra quien terminó el capítulo.

NUEVO: COMENTA LA FRASE QUE TE ATRAPÓ
Si una línea te llega, coméntala justo ahí. Mira qué frases comentan los demás lectores.

NUEVO: FEED
Autores y lectores en un solo lugar: capítulos nuevos, citas, teorías y encuestas de la gente que sigues y de lo que es tendencia.

NUEVO: LECTORES FIELES Y PREGÚNTALE AL AUTOR
Las cinco personas que más leen una historia se convierten en sus Lectores fieles y llevan la insignia. Hazle una pregunta a tu autor favorito, con tu nombre oculto si quieres, y lee su respuesta en el Feed.

ESCRIBE TU PROPIA HISTORIA
Escribe capítulo a capítulo en un estudio tranquilo y sin distracciones. Guarda borradores, publica con un toque o programa la hora. No necesitas seguidores ni aprobación.

CONTINÚA DONDE LO DEJASTE
Tu progreso se guarda en tu cuenta: cambia de teléfono y sigue desde la misma línea. Descarga historias y léelas sin conexión.

LEER A TU MANERA
Tamaño de letra, interlineado y tema a tu gusto. Tema oscuro pensado para leer de noche.

11 IDIOMAS
Turco, inglés, español, portugués, indonesio, árabe, alemán, japonés, coreano y chino. Por ahora la mayoría de las historias de Bluma están en turco; la comunidad en español está empezando y tu historia puede ser de las primeras.

Bluma es joven y crece rápido. Si falta algo o algo no funciona, escríbenos desde Configuración > Ayuda y soporte. Leemos todos los mensajes.
```

**Play kısa açıklama** (79/80) · *Play'de indekslenir*
```
Lee novelas románticas, fanfic e historias gratis. O escribe y publica la tuya.
```


### Español (España) · `es-ES`

İndekslendiği yer: İspanya.

Name `Bluma: Lee y Escribe Historias` · Subtitle `Novelas románticas y fanfic` (değişmiyor)

**Keywords** (97/100)
```
romance,amor,gratis,lobo,mafia,vampiros,juvenil,fantasía,terror,misterio,relatos,cuentos,escribir
```

**Promotional Text** (166/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: cada capítulo tiene su canción y los estrenos se leen en vivo con otros lectores. Además: Feed, Lectores fieles y Pregúntale al autor. Gratis, sin monedas.
```

**Description:** es-MX ile aynı (yukarıda). Play `es-ES` tam açıklaması da aynı metin.

**Play kısa açıklama** (79/80) · *Play'de indekslenir*
```
Lee novelas románticas, fanfic e historias gratis. O escribe y publica la tuya.
```


### Português (Brasil) · `pt-BR`

İndekslendiği yer: Brezilya; **ABD'de de indekslenir**.

Name `Bluma: Ler e Escrever Romance` · Subtitle `Histórias, fanfics e contos` (değişmiyor)

**Keywords** (100/100)
```
gratis,amor,lobisomem,vampiro,máfia,bilionário,juvenil,drama,fantasia,terror,mistério,ficção,leitura
```

**Promotional Text** (162/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: cada capítulo tem sua música e as estreias são lidas ao vivo com outros leitores. E mais: Feed, Leitores fiéis e Pergunte ao autor. Grátis, sem moedas.
```

**Description** (2224/4000) · *App Store + Play tam açıklama*
```
Grátis. Sem anúncios. Sem moedas. No Bluma, se você começa uma história, vai até o fim: nada de capítulos bloqueados, espera ou telas de "desbloquear".

O Bluma é uma comunidade para quem ama ler e escrever histórias. Romance, fanfic, fantasia, mistério, terror e muito mais. E se você tem uma história sua, escreva aqui, publique capítulo por capítulo e conheça hoje o seu primeiro leitor.

NOVO: CADA CAPÍTULO TEM SUA MÚSICA
O autor adiciona uma música ao capítulo e você ouve enquanto lê. Ouça sem sair do Bluma ou abra no Apple Music, no YouTube ou no Spotify. Monte o clima com sons de chuva, lareira, café, noite ou mar.

NOVO: LEIA AO VIVO COM OUTROS LEITORES
O autor pode lançar um capítulo como estreia, com contagem regressiva e lembrete. Quando ele sai, quem termina de ler entra num chat ao vivo de uma hora. Sem spoilers: só entra quem terminou o capítulo.

NOVO: COMENTE A FRASE QUE TE PEGOU
Se uma linha mexeu com você, comente bem ali. Veja quais frases os outros leitores estão comentando.

NOVO: FEED
Autores e leitores num só lugar: capítulos novos, citações, teorias e enquetes de quem você segue e do que está em alta.

NOVO: LEITORES FIÉIS E PERGUNTE AO AUTOR
As cinco pessoas que mais leem uma história viram seus Leitores fiéis e ganham o selo. Mande uma pergunta para o seu autor favorito, com o nome oculto se quiser, e leia a resposta no Feed.

ESCREVA SUA PRÓPRIA HISTÓRIA
Escreva capítulo por capítulo num estúdio tranquilo e sem distrações. Salve rascunhos, publique com um toque ou agende o horário. Não precisa de seguidores nem de aprovação.

CONTINUE DE ONDE PAROU
Seu progresso fica salvo na sua conta: troque de celular e continue da mesma linha. Baixe histórias e leia offline.

LEITURA DO SEU JEITO
Tamanho da letra, espaçamento e tema do seu jeito. Tema escuro pensado para ler à noite.

11 IDIOMAS
Turco, inglês, espanhol, português, indonésio, árabe, alemão, japonês, coreano e chinês. Por enquanto a maioria das histórias do Bluma está em turco; a comunidade em português está começando, e a sua história pode ser uma das primeiras.

O Bluma é novo e cresce rápido. Se faltar algo ou algo não funcionar, escreva para nós em Configurações > Ajuda e suporte. Lemos todas as mensagens.
```

**Play kısa açıklama** (79/80) · *Play'de indekslenir*
```
Leia romances, fanfics e contos de graça. Ou escreva e publique a sua história.
```


### Português (Portugal) · `pt-PT`

İndekslendiği yer: Portekiz.

Name `Bluma: Ler e Escrever Romance` · Subtitle `Histórias, fanfics e contos` (değişmiyor)

**Keywords** (95/100)
```
grátis,amor,lobisomem,vampiro,máfia,juvenil,jovem,drama,fantasia,terror,mistério,ficção,leitura
```

**Promotional Text** (165/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: cada capítulo tem a sua música e as estreias leem-se em direto com outros leitores. E ainda: Feed, Leitores fiéis e Pergunta ao autor. Grátis, sem moedas.
```

**Description** (2236/4000) · *App Store + Play tam açıklama*
```
Grátis. Sem anúncios. Sem moedas. No Bluma, se começas uma história, chegas ao fim: nada de capítulos bloqueados, esperas ou ecrãs de "desbloquear".

O Bluma é uma comunidade para quem gosta de ler e escrever histórias. Romance, fanfic, fantasia, mistério, terror e muito mais. E se tens uma história tua, escreve-a aqui, publica-a capítulo a capítulo e conhece hoje o teu primeiro leitor.

NOVO: CADA CAPÍTULO TEM A SUA MÚSICA
O autor junta uma música ao capítulo e tu ouves enquanto lês. Ouve-a sem sair do Bluma ou abre-a no Apple Music, no YouTube ou no Spotify. Cria o ambiente com sons de chuva, lareira, café, noite ou mar.

NOVO: LÊ EM DIRETO COM OUTROS LEITORES
O autor pode lançar um capítulo como estreia, com contagem decrescente e lembrete. Quando sai, quem o termina entra num chat em direto de uma hora. Sem spoilers: só entra quem acabou o capítulo.

NOVO: COMENTA A FRASE QUE TE PRENDEU
Se uma linha te tocou, comenta mesmo ali. Vê que frases os outros leitores estão a comentar.

NOVO: FEED
Autores e leitores num só sítio: capítulos novos, citações, teorias e sondagens de quem segues e do que está em destaque.

NOVO: LEITORES FIÉIS E PERGUNTA AO AUTOR
As cinco pessoas que mais leem uma história tornam-se os seus Leitores fiéis e recebem o distintivo. Faz uma pergunta ao teu autor favorito, com o nome oculto se quiseres, e lê a resposta no Feed.

ESCREVE A TUA PRÓPRIA HISTÓRIA
Escreve capítulo a capítulo num estúdio calmo e sem distrações. Guarda rascunhos, publica com um toque ou agenda a hora. Não precisas de seguidores nem de aprovação.

CONTINUA ONDE FICASTE
O teu progresso fica guardado na tua conta: muda de telemóvel e continua na mesma linha. Descarrega histórias e lê sem ligação.

LEITURA À TUA MANEIRA
Tamanho da letra, espaçamento e tema à tua escolha. Tema escuro pensado para ler à noite.

11 IDIOMAS
Turco, inglês, espanhol, português, indonésio, árabe, alemão, japonês, coreano e chinês. Por agora a maioria das histórias do Bluma está em turco; a comunidade em português está a começar e a tua história pode ser uma das primeiras.

O Bluma é novo e está a crescer depressa. Se faltar alguma coisa ou algo não funcionar, escreve-nos em Definições > Ajuda e suporte. Lemos todas as mensagens.
```

**Play kısa açıklama** (74/80) · *Play'de indekslenir*
```
Lê romances, fanfics e contos grátis. Ou escreve e publica a tua história.
```


### Bahasa Indonesia · `id`

İndekslendiği yer: Endonezya (varsayılan dil orada en-GB; Endonezce ikinci dil).

Name `Bluma: Baca & Tulis Cerita` · Subtitle `Novel, fanfiksi, cerpen gratis` (değişmiyor)

**Keywords** (97/100)
```
romantis,cinta,remaja,fantasi,horor,misteri,serigala,vampir,mafia,ceo,penulis,drama,cerbung,kisah
```

**Promotional Text** (170/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: setiap bab punya lagunya sendiri, dan bab baru bisa dibaca langsung bareng pembaca lain. Plus Feed, Pembaca Setia, dan Tanya Penulis. Tetap gratis, tanpa koin.
```

**Description** (2353/4000) · *App Store + Play tam açıklama*
```
Gratis. Tanpa iklan. Tanpa koin. Di Bluma, cerita yang kamu mulai bisa kamu baca sampai tamat: tidak ada bab terkunci, tidak perlu menunggu, tidak ada layar "buka bab".

Bluma adalah komunitas untuk kamu yang suka membaca dan menulis cerita. Novel romantis, fanfiksi, fantasi, misteri, horor, dan banyak lagi. Punya cerita sendiri? Tulis di sini, terbitkan bab demi bab, dan temui pembaca pertamamu hari ini.

BARU: SETIAP BAB PUNYA LAGU
Penulis menambahkan lagu ke babnya, dan kamu mendengarkannya sambil membaca. Putar tanpa keluar dari Bluma, atau buka di Apple Music, YouTube, atau Spotify. Bangun suasana dengan suara hujan, perapian, kafe, malam, atau laut.

BARU: BACA LANGSUNG BARENG PEMBACA LAIN
Penulis bisa merilis bab sebagai premiere, lengkap dengan hitung mundur dan pengingat. Saat bab terbit, yang sudah selesai membaca berkumpul di obrolan langsung selama satu jam. Tanpa spoiler: hanya yang sudah menamatkan bab yang bisa masuk.

BARU: KOMENTARI KALIMAT FAVORITMU
Kalau satu kalimat bikin kamu baper, tulis komentar tepat di situ. Lihat kalimat mana yang dikomentari pembaca lain.

BARU: FEED
Penulis dan pembaca di satu tempat: bab baru, kutipan, teori, dan polling dari orang yang kamu ikuti dan yang sedang tren.

BARU: PEMBACA SETIA DAN TANYA PENULIS
Lima orang yang paling banyak membaca sebuah cerita menjadi Pembaca Setia-nya dan mendapat lencana. Kirim pertanyaan ke penulis favoritmu, sembunyikan namamu kalau mau, lalu baca jawabannya di Feed.

TULIS CERITAMU SENDIRI
Tulis bab demi bab di studio yang tenang tanpa gangguan. Simpan draf, terbitkan dengan sekali ketuk, atau jadwalkan jamnya. Tidak perlu pengikut atau persetujuan.

LANJUTKAN DARI TERAKHIR KALI
Progres bacamu tersimpan di akunmu: ganti HP pun kamu lanjut dari baris yang sama. Unduh cerita dan baca secara offline.

MEMBACA SESUAI SELERAMU
Ukuran huruf, jarak baris, dan tema bisa kamu atur. Tema gelap yang nyaman untuk membaca malam hari.

11 BAHASA
Turki, Inggris, Spanyol, Portugis, Indonesia, Arab, Jerman, Jepang, Korea, dan Mandarin. Saat ini sebagian besar cerita di Bluma masih berbahasa Turki; komunitas berbahasa Indonesia baru dimulai, dan ceritamu bisa jadi salah satu yang pertama.

Bluma masih baru dan berkembang cepat. Kalau ada yang kurang atau tidak berfungsi, tulis ke kami dari Pengaturan > Bantuan & Dukungan. Kami membaca setiap pesan.
```

**Play kısa açıklama** (78/80) · *Play'de indekslenir*
```
Baca novel romantis, fanfiksi, dan cerpen gratis. Atau tulis ceritamu sendiri.
```


### Deutsch · `de-DE`

İndekslendiği yer: Almanya, Avusturya, İsviçre.

Name `Bluma: Storys lesen, schreiben` · Subtitle `Liebesromane, Fanfiction` (değişmiyor)

**Keywords** (94/100)
```
geschichten,kostenlos,werwolf,vampir,fantasy,romantasy,jugendbuch,krimi,thriller,liebe,romanze
```

**Promotional Text** (165/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: Jedes Kapitel hat seinen Song, neue Kapitel liest du live mit anderen. Dazu der Feed, Treue Leser und Fragen an Autoren. Weiterhin kostenlos, ohne Münzen.
```

**Description** (2450/4000) · *App Store + Play tam açıklama*
```
Kostenlos. Ohne Werbung. Ohne Münzen. Wenn du auf Bluma eine Geschichte anfängst, liest du sie zu Ende: keine gesperrten Kapitel, kein Warten, kein „Kapitel freischalten“.

Bluma ist eine Community für alle, die gern Geschichten lesen und schreiben. Liebesromane, Fanfiction, Fantasy, Mystery, Horror und mehr. Du hast selbst eine Geschichte? Schreib sie hier, veröffentliche sie Kapitel für Kapitel und triff noch heute deine ersten Leser.

NEU: JEDES KAPITEL HAT SEINEN SONG
Wer schreibt, hängt einen Song an das Kapitel, und du hörst ihn beim Lesen. Hör ihn direkt in Bluma oder öffne ihn in Apple Music, YouTube oder Spotify. Dazu Klänge von Regen, Kamin, Café, Nacht oder Meer für die passende Stimmung.

NEU: LIES LIVE MIT ANDEREN
Neue Kapitel können als Premiere erscheinen, mit Countdown und Erinnerung. Sobald das Kapitel da ist, treffen sich alle, die es fertig gelesen haben, eine Stunde lang im Live-Chat. Keine Spoiler: Rein kommt nur, wer das Kapitel beendet hat.

NEU: KOMMENTIERE DEN SATZ, DER DICH PACKT
Ein Satz trifft dich? Kommentiere genau dort. Sieh, welche Sätze andere kommentieren.

NEU: FEED
Autoren und Leser an einem Ort: neue Kapitel, Zitate, Theorien und Umfragen von Leuten, denen du folgst, und aus den Trends.

NEU: TREUE LESER UND FRAGEN AN AUTOREN
Die fünf Menschen, die eine Geschichte am meisten lesen, werden ihre Treuen Leser und tragen das Abzeichen. Stell deinen Lieblingsautoren eine Frage, auf Wunsch ohne Namen, und lies die Antwort im Feed.

SCHREIB DEINE EIGENE GESCHICHTE
Schreib Kapitel für Kapitel in einem ruhigen Studio ohne Ablenkung. Speichere Entwürfe, veröffentliche mit einem Tipp oder plane die Uhrzeit. Du brauchst weder Follower noch eine Freigabe.

LIES WEITER, WO DU AUFGEHÖRT HAST
Dein Lesefortschritt wird in deinem Konto gespeichert: neues Handy, gleiche Zeile. Lade Geschichten herunter und lies offline.

LESEN, WIE DU WILLST
Schriftgröße, Zeilenabstand und Design stellst du selbst ein. Ein dunkles Design, gemacht zum Lesen bei Nacht.

11 SPRACHEN
Türkisch, Englisch, Spanisch, Portugiesisch, Indonesisch, Arabisch, Deutsch, Japanisch, Koreanisch und Chinesisch. Die meisten Geschichten auf Bluma sind derzeit auf Türkisch; die deutschsprachige Community fängt gerade erst an, und deine Geschichte kann eine der ersten sein.

Bluma ist jung und wächst schnell. Wenn dir etwas fehlt oder nicht funktioniert, schreib uns über Einstellungen > Hilfe & Support. Wir lesen jede Nachricht.
```

**Play kısa açıklama** (77/80) · *Play'de indekslenir*
```
Lies Liebesromane, Fanfiction und Kurzgeschichten gratis, oder schreib deine.
```


### العربية · `ar` (Play: `ar`)

İndekslendiği yer: Suudi Arabistan, BAE, Mısır (varsayılan dil orada en-GB; Arapça ikinci dil); **ABD'de de indekslenir**.

Name `بلوما: اقرأ واكتب القصص` · Subtitle `روايات رومانسية وقصص مجانية` (değişmiyor)

**Keywords** (94/100)
```
فانفيك,خيال,رعب,غموض,ذئب,مصاصي,قراءة,كاتب,فصول,مراهقين,حب,دراما,مغامرة,عشق,أدب,حكايات,قصة,علمي
```

**Promotional Text** (145/170) · *inceleme gerektirmez, istediğin an değiştir*
```
بلوما 4.0: لكل فصل أغنيته، والفصول الجديدة تقرؤها مباشرةً مع قرّاء آخرين. وأيضًا: Feed والقرّاء الأوفياء واسأل الكاتب. ما زال مجانيًا وبلا عملات.
```

**Description** (1856/4000) · *App Store + Play tam açıklama*
```
مجاني. بلا إعلانات. بلا عملات. في بلوما، إذا بدأت قصة فستكملها حتى النهاية: لا فصول مقفلة، ولا انتظار، ولا شاشات "افتح الفصل".

بلوما مجتمع لكل من يحب قراءة القصص وكتابتها. روايات رومانسية، فانفيك، فانتازيا، غموض، رعب وأكثر. وإن كانت لديك قصتك الخاصة، فاكتبها هنا وانشرها فصلًا بعد فصل، وتعرّف اليوم على أول قارئ لك.

جديد: لكل فصل أغنيته
يضيف الكاتب أغنية إلى الفصل وتستمع إليها وأنت تقرأ. استمع إليها دون مغادرة بلوما، أو افتحها في Apple Music أو YouTube أو Spotify. واصنع أجواءك بأصوات المطر والمدفأة والمقهى والليل والبحر.

جديد: اقرأ مباشرةً مع قرّاء آخرين
يستطيع الكاتب إطلاق الفصل كعرض أول مع عدّ تنازلي وتذكير. وعند صدوره يجتمع من أنهوا قراءته في دردشة مباشرة لمدة ساعة. بلا حرق للأحداث: لا يدخل الدردشة إلا من أنهى الفصل.

جديد: علّق على الجملة التي أسرتك
إذا لمستك جملة، فاكتب تعليقك عندها مباشرة، وشاهد الجمل التي يعلّق عليها القرّاء الآخرون.

جديد: Feed
الكتّاب والقرّاء في مكان واحد: فصول جديدة واقتباسات ونظريات واستطلاعات ممن تتابعهم ومن الأكثر رواجًا.

جديد: القرّاء الأوفياء واسأل الكاتب
الأشخاص الخمسة الأكثر قراءةً لقصة ما يصبحون قرّاءها الأوفياء ويحملون الشارة. أرسل سؤالًا إلى كاتبك المفضل، مع إخفاء اسمك إن شئت، واقرأ الإجابة في Feed.

اكتب قصتك
اكتب فصلًا بعد فصل في استوديو هادئ بلا مشتتات. احفظ المسودات، وانشر بلمسة واحدة أو حدّد موعد النشر. لا تحتاج إلى متابعين ولا إلى موافقة.

أكمل من حيث توقفت
يُحفظ تقدّمك في القراءة في حسابك: غيّر هاتفك وأكمل من السطر نفسه. نزّل القصص واقرأها دون اتصال.

القراءة على طريقتك
حجم الخط وتباعد الأسطر والمظهر كما تحب. مظهر داكن مصمم للقراءة ليلًا.

11 لغة
التركية والإنجليزية والإسبانية والبرتغالية والإندونيسية والعربية والألمانية واليابانية والكورية والصينية. معظم القصص في بلوما حاليًا باللغة التركية؛ مجتمع القرّاء والكتّاب بالعربية في بدايته، وقد تكون قصتك من أوائل القصص.

بلوما تطبيق جديد ينمو بسرعة. إن وجدت شيئًا ناقصًا أو لا يعمل، راسلنا من الإعدادات > المساعدة والدعم. نقرأ كل رسالة.
```

**Play kısa açıklama** (71/80) · *Play'de indekslenir*
```
اقرأ روايات رومانسية وفانفيك وقصصًا قصيرة مجانًا، أو اكتب قصتك وانشرها.
```


### 日本語 · `ja` (Play: `ja-JP`)

İndekslendiği yer: Japonya (en-US ikinci dil).

Name `Bluma: 小説を読む・書く` · Subtitle `恋愛小説・二次創作が無料` (değişmiyor)

**Keywords** (92/100)
```
ファンタジー,ラノベ,ホラー,ミステリー,ウェブ小説,読書,執筆,連載,青春,異世界,悪役令嬢,短編,BL,ロマンス,溺愛,夢小説,オリジナル,SF,純愛,学園,創作,ネット小説,恋愛
```

**Promotional Text** (72/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0：すべての章に一曲、新しい章はほかの読者とリアルタイムで。Feed、常連読者、作者への質問も登場。これからも無料、コインなし。
```

**Description** (1029/4000) · *App Store + Play tam açıklama*
```
無料。広告なし。コインなし。Blumaでは、読み始めた物語を最後まで読めます。ロックされた話も、待ち時間も、「この話を解放」画面もありません。

Blumaは、物語を読むのも書くのも好きな人のためのコミュニティです。恋愛小説、二次創作、ファンタジー、ミステリー、ホラーなど。自分の物語があるなら、ここで書いて一話ずつ公開し、今日最初の読者に出会いましょう。

新機能：すべての章に一曲を
作者が章に曲を添え、あなたは読みながら聴けます。Blumaから離れずに再生することも、Apple Music、YouTube、Spotifyで開くこともできます。雨、暖炉、カフェ、夜、海の環境音で読書の雰囲気も作れます。

新機能：ほかの読者とリアルタイムで読む
作者は新しい章をカウントダウンとリマインダー付きのプレミア公開にできます。公開されたら、読み終えた人同士で1時間のライブチャット。ネタバレなし：チャットに入れるのは章を読み終えた人だけです。

新機能：心に刺さった一文にコメント
響いた一文に、その場でコメント。ほかの読者がどの文にコメントしているかも見られます。

新機能：Feed
作者と読者が一つの場所に。新しい章、引用、考察、アンケートを、フォロー中の人とトレンドから。

新機能：常連読者と作者への質問
ある作品を最も多く読んだ5人が、その作品の常連読者としてバッジを持ちます。好きな作者に質問を送り（名前は隠せます）、答えはFeedで読めます。

あなたの物語を書こう
気が散らない静かなスタジオで一話ずつ執筆。下書きを保存し、ワンタップで公開、または公開時間を予約。フォロワー数も審査も必要ありません。

続きからすぐ読める
読書の進み具合はアカウントに保存。機種変更しても同じ行から続けられます。作品をダウンロードしてオフラインでも読めます。

自分好みの読書
文字サイズ、行間、テーマを自由に設定。夜の読書のためのダークテーマ。

11言語に対応
トルコ語、英語、スペイン語、ポルトガル語、インドネシア語、アラビア語、ドイツ語、日本語、韓国語、中国語。現在Blumaの作品の多くはトルコ語です。日本語のコミュニティはこれからなので、あなたの作品が最初の一つになるかもしれません。

Blumaは生まれたばかりで、急成長中です。足りない機能や不具合があれば、設定 > ヘルプとサポートからお知らせください。すべてのメッセージを読んでいます。
```

**Play kısa açıklama** (38/80) · *Play'de indekslenir*
```
恋愛小説・二次創作・短編が無料で読み放題。自分の小説を書いて公開もできます。
```


### 한국어 · `ko` (Play: `ko-KR`)

İndekslendiği yer: Kore; **ABD'de de indekslenir**.

Name `Bluma: 웹소설 읽고 쓰기` · Subtitle `로맨스·판타지·팬픽 무료` (değişmiyor)

**Keywords** (93/100)
```
소설,연재,로판,미스터리,공포,독서,글쓰기,단편,BL,현판,무협,학원물,성장물,힐링,판타지소설,이야기,책,연애소설,추리소설,창작,소설쓰기,첫사랑,로맨스판타지,회귀,빙의
```

**Promotional Text** (86/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0: 회차마다 한 곡, 새 회차는 다른 독자와 실시간으로. Feed, 단골 독자, 작가에게 질문하기도 추가됐어요. 여전히 무료, 코인 없음.
```

**Description** (1174/4000) · *App Store + Play tam açıklama*
```
무료. 광고 없음. 코인 없음. Bluma에서는 읽기 시작한 이야기를 끝까지 읽을 수 있어요. 잠긴 회차도, 기다림도, '회차 열기' 화면도 없어요.

Bluma는 이야기를 읽고 쓰는 걸 좋아하는 사람들의 커뮤니티예요. 로맨스, 팬픽, 판타지, 미스터리, 공포 등. 나만의 이야기가 있다면 여기서 쓰고, 한 회씩 연재하고, 오늘 첫 독자를 만나 보세요.

새 기능: 회차마다 한 곡
작가가 회차에 노래를 붙이면 읽으면서 들을 수 있어요. Bluma를 떠나지 않고 듣거나 Apple Music, YouTube, Spotify에서 열 수 있어요. 비, 벽난로, 카페, 밤, 바다 소리로 읽는 분위기도 만들 수 있어요.

새 기능: 다른 독자와 실시간으로 읽기
작가는 새 회차를 카운트다운과 알림이 있는 프리미어로 공개할 수 있어요. 공개되면 다 읽은 사람들이 1시간 동안 라이브 채팅에서 만나요. 스포일러 걱정 없어요: 회차를 다 읽은 사람만 들어올 수 있어요.

새 기능: 마음에 남은 문장에 댓글
와닿은 문장에 바로 댓글을 남기고, 다른 독자들이 어떤 문장에 댓글을 다는지 보세요.

새 기능: Feed
작가와 독자가 한곳에: 새 회차, 인용, 추측, 투표를 팔로우한 사람들과 인기 소식에서.

새 기능: 단골 독자와 작가에게 질문하기
한 작품을 가장 많이 읽은 5명이 그 작품의 단골 독자가 되어 배지를 달아요. 좋아하는 작가에게 질문을 보내고(이름은 숨길 수 있어요), 답은 Feed에서 읽어요.

나만의 이야기 쓰기
방해 없는 조용한 스튜디오에서 한 회씩 써 보세요. 임시저장하고, 한 번에 발행하거나 시간을 예약할 수 있어요. 팔로워 수도 승인도 필요 없어요.

읽던 곳부터 이어서
읽기 진행 상황은 계정에 저장돼요. 휴대폰을 바꿔도 같은 줄부터 이어서 읽을 수 있어요. 작품을 다운로드해 오프라인으로도 읽어요.

내 방식대로 읽기
글자 크기, 줄 간격, 테마를 원하는 대로. 밤에 읽기 좋은 다크 테마.

11개 언어 지원
터키어, 영어, 스페인어, 포르투갈어, 인도네시아어, 아랍어, 독일어, 일본어, 한국어, 중국어. 현재 Bluma의 작품은 대부분 터키어예요. 한국어 커뮤니티는 이제 막 시작했으니 당신의 작품이 첫 작품이 될 수도 있어요.

Bluma는 새롭고 빠르게 성장하고 있어요. 부족하거나 안 되는 게 있다면 설정 > 도움말 및 지원에서 알려 주세요. 모든 메시지를 읽어요.
```

**Play kısa açıklama** (42/80) · *Play'de indekslenir*
```
로맨스·판타지·팬픽 웹소설을 무료로 읽고, 내 소설도 직접 쓰고 연재하세요.
```


### 繁體中文 · `zh-Hant` (Play: `zh-TW`)

İndekslendiği yer: Tayvan, Hong Kong; **ABD'de de indekslenir**. Çin anakarası kapalı kalır (NPPA)..

Name `Bluma: 小說閱讀與寫作` · Subtitle `言情·奇幻·同人 免費看` (değişmiyor)

**Keywords** (93/100)
```
網文,連載,恐怖,懸疑,古言,現言,短篇,穿越,重生,校園,總裁,原創,輕小說,故事,愛情,虐戀,甜寵,爽文,追更,宮鬥,武俠,青春,治癒,現代言情,古代言情,言情小說,奇幻小說,同人文
```

**Promotional Text** (62/170) · *inceleme gerektirmez, istediğin an değiştir*
```
Bluma 4.0：每一章都有一首歌，新章節和其他讀者即時一起讀。還有 Feed、忠實讀者和向作者提問。依然免費、沒有代幣。
```

**Description** (799/4000) · *App Store + Play tam açıklama*
```
免費。無廣告。無代幣。在 Bluma，開始讀的故事就能讀到最後：沒有鎖住的章節、不用等待，也沒有「解鎖本章」畫面。

Bluma 是喜歡讀故事、寫故事的人的社群。言情、同人、奇幻、懸疑、恐怖等各種類型。如果你也有自己的故事，就在這裡寫下來，一章一章發表，今天就遇見你的第一位讀者。

新功能：每一章都有一首歌
作者可以為章節配上一首歌，讓你邊讀邊聽。不用離開 Bluma 就能播放，也可以在 Apple Music、YouTube 或 Spotify 開啟。還能用雨聲、壁爐、咖啡館、夜晚和海浪的聲音營造閱讀氛圍。

新功能：和其他讀者即時一起讀
作者可以用倒數計時和提醒，把新章節設為首映。章節發布後，讀完的人會在一小時的即時聊天室相聚。不怕劇透：只有讀完該章的人才能進入。

新功能：在打動你的句子留言
被某一句話打動了？就在那句留言，也能看到其他讀者在哪些句子留言。

新功能：Feed
作者和讀者都在這裡：新章節、摘句、推理和投票，來自你追蹤的人和熱門話題。

新功能：忠實讀者與向作者提問
讀某部作品最多的五個人，會成為它的忠實讀者並獲得徽章。向喜歡的作者提問（可以隱藏名字），在 Feed 看回答。

寫你自己的故事
在安靜、不受干擾的寫作室一章一章寫。儲存草稿，一鍵發表或預約時間。不需要追蹤者，也不需要審核。

從上次的地方繼續
閱讀進度會存在你的帳號裡，換手機也能從同一行繼續。下載故事，離線也能讀。

用你的方式閱讀
字體大小、行距和主題隨你調整。專為夜間閱讀設計的深色主題。

支援 11 種語言
土耳其語、英語、西班牙語、葡萄牙語、印尼語、阿拉伯語、德語、日語、韓語和中文。目前 Bluma 上的故事大多是土耳其語；中文社群才剛起步，你的故事可能是第一批。

Bluma 很新，也成長得很快。如果有缺少的功能或問題，請到「設置 › 幫助與支持」告訴我們。每則訊息我們都會讀。
```

**Play kısa açıklama** (29/80) · *Play'de indekslenir*
```
免費閱讀言情、奇幻、同人小說，也能自己寫作、一章一章發表。
```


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
3. Build işlenince (10-30 dk; e-posta gelir) sürüm sayfası › **Build** › **4.0.0 (34)** seç. Şifreleme sorusu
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
2. AAB'yi indir: expo.dev › bluma › Builds › Android 4.0.0 (28) › **Download** (ya da `npx eas-cli build:list
   --platform android --limit 1` çıktısındaki "Application Archive URL").
3. Play Console › **Test and release › Production** › **Create new release**.
4. App bundles › **Upload** › indirilen `.aab`. Play "Version code 28, 4.0.0" göstermeli. (Play App Signing
   açık; yükleme anahtarı EAS'taki.)
5. Release name: `4.0.0 (28)`. **Release notes**: adım 6'daki metinler, dil etiketleriyle:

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
| 1 | Sürüm numaraları | 4.0.0 · iOS **34** · Android **28** (18 Ara, ana ikon Karlı Çiçek → 34/27; 19 Ara Android ön plan hizmeti izinleri çıktı → Android 28; 32/25 ve 33/26 önceki build'lerde kullanıldı). Tüm dallarda en büyük: `release/3.0.2` 31/24; v4/native'de 30/23 duruyordu. | ✅ PR ile |
| 2 | `autoIncrement` + `appVersionSource: local` | `autoIncrement: true` EAS'ın `app.json`'u yerelde artırıp commit'lenmemiş bırakması demek: ağaç kirlenir, 30/23 → 31/24 çakışır, build numarası fingerprint'e girdiği için (iOS 705b15b → f744f74 ölçüldü) binary'nin runtime'ı commit'ten üretilemez. `false` yapıldı; numara elle, PR'da artırılır. | ✅ PR ile |
| 3 | EXPO_PUBLIC_* (production vs preview) | Kodda kullanılanlar: `FEED_API_URL`, `SENTRY_DSN`, `META_APP_ID`, `KLIPY_API_KEY` (olmalı); `USE_FIREBASE_EMULATORS`, `FIREBASE_EMULATOR_HOST`, `LOCAL_FEED_API_URL` (olmamalı). Değerleri yalnız `env:list` gösterir. | ⏳ Samet, adım 1 |
| 4 | Kanal ve runtime | production build → kanal `production`, runtime fingerprint (iOS `8ee9e65…`, Android `e55572d…`, 34/28). 3.0.x OTA'ları aynı kanal ve `production` dalında ama runtime'ları farklı (3.0.1 iOS `0e6c0a0…`, Android `6faea22…`); EAS güncellemeyi runtime'a göre eşlediği için çakışma yok. | ✅ |
| 5 | `scripts/ota/release.cjs` v4 için | `release/3.0.2`'deki çoklu runtime listesi (a3e6d5d) v4/native'e taşındı: `store-runtimes.json` 3.0.1 ile 4.0.0'ı birlikte tutar, v4 paketi yalnız 4.0.0'a iner, 3.0.1 OTA'larına dokunmaz. Mağaza yayınını beklemeden, TestFlight production kanalı için `record-build --runtime <hash>` ile kaydedilir, `promote/rollout/rollback --store-build 4.0.0` yanlış grubu reddeder. `ota:record-build` yarn betiği kasten yok (package.json scripts fingerprint girdisi). Komutlar: docs/EAS-OTA.md › v4 4.0.0. | ⚠️ kayıt Samet'te |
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
2. Mağazadan önce (TestFlight production OTA'sı için): `record-build` (madde 5) → PR; komutlar docs/EAS-OTA.md › v4 4.0.0.
3. `V4-YAYIN-ONCESI.md` 6.1-6.4 satırlarına tarih yaz.
