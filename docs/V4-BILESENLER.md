# Bluma v4: yeni bileşenler

Kaynak: Claude Design, "Bluma v4 · Tur 4" tuvalinin "Dört tur: bütün bileşenler" sayfası (2 Aralık 2026). 74 bileşen; birden fazla turda geçenler tek satırda.

Tasarım tuvalleri (özel, yalnızca Samet açabilir):

- Tur 1 · Akış ve gezinme: https://claude.ai/artifact/DtqYpPfH36bM4ujp7CTCBX
- Tur 2 · Okuyucu: https://claude.ai/artifact/GZtTxMi2XhueQWPQsHZMAU
- Tur 3 · Yazar tarafı ve prömiyer: https://claude.ai/artifact/Xaei83KyaGRzvSHMXeYFhd
- Tur 4 · Paylaşım, alışkanlık, büyüme: https://claude.ai/artifact/RmngTPzF2Tqkke7oyGY6NX

"Dayandığı mevcut parça" sütunu `components/ui/` karşılığıdır. Bileşen olmayan ama koda girecek karar: okuyucu paletine (`getReadingPalette`, `store/preferencesStore.ts`) `accent`, `accentSoft`, `onAccent` alanları. Vurgu: Aydınlık `#7057D9`, Sepya `#5138B5`, Koyu ve Siyah `#BCAAF6`.

| # | Bileşen | Tur | Görev | Varyantlar | Dayandığı mevcut parça |
|---|---|---|---|---|---|
| 1 | FeedPost | T1 | Akış’ın tek kart iskeleti | metin · görsel(1–4) · GIF · hikâye/bölüm eki · alıntı · şarkı · anket · alıntılı paylaşım · pano (A ▸ B) · teori · Soru-Cevap | Avatar, Text, IconButton, Divider, StoryCover, Badge |
| 2 | FeedEventCard | T1 | Sistem olayı; FeedPost’un avatar rozetli varyantı | yeni hikâye · yeni bölüm · tamamlandı · rozet · Sadık Okur · geri sayım · prömiyer başladı | FeedPost, StoryCover, Button, LiveReadersBadge |
| 3 | NewPostsPill | T1 | Üstte yeni gönderi balonu | avatarlı · yalnız sayı | Avatar, CountBadge dili |
| 4 | ChallengeBanner | T1 · T4 | Haftalık etkinlik şeridi | T1: ince (Akış) · geniş (Gündem) / T4: Tur 1’den | Button(rose), görev kartı dili |
| 5 | StoryAttachment | T1 | Gönderiye iliştirilmiş hikâye/bölüm | hikâye · bölüm · +18 (kapak örtülü) | StoryCover, Badge, Button |
| 6 | QuoteBlock | T1 | Hikâyeden alıntı, serif | Akış · paylaşım kartına kaynak | Text(quote), StoryCover(22) |
| 7 | SongCard | T1 · T2 | Bölüm şarkısı (Tur 2’de büyük varyant) | T1: küçük (Akış/oluşturma) · seçim satırı / T2: Apple Music · YouTube · Spotify’da aç | IconButton, StoryCover dili, Button |
| 8 | PollCard | T1 · T2 | Anket | T1: 2–4 seçenek / T2: oy yok · oy verildi | Text, ProgressBar dili, Button |
| 9 | SpoilerVeil | T1 | Bölüme bağlı içerik örtüsü | düz (varsayılan) · iOS bulanık ek katman · yanıt içi | Button, Text |
| 10 | ChapterLinkChip | T1 | Hikâye · N. bölüm künyesi | gönderide · oluşturmada (kaldırılabilir) | Chip dili |
| 11 | TheoryTag | T1 | “Teori” işareti | Tek varyant | Chip dili |
| 12 | AuthorLikedMark | T1 | Yazar teoriyi kalpledi | Tek varyant | Avatar(20) |
| 13 | LoyalReaderBadge | T1 | Sadık Okur (yalnızca o hikâyenin bağlamında) | satır içi | Badge(honey) |
| 14 | LiveReadersBadge | T1 | “N kişi şu an okuyor” | satır içi | Text |
| 15 | CountdownCard | T1 · T2 | Prömiyer geri sayımı | T1: Akış · bölüm sonu (Tur 2) / T2: Tur 1 ile aynı bileşen | StoryCover, Button, Avatar |
| 16 | QuestionBlock | T1 | Soru-Cevap kartının soru kısmı | anonim · adlı | Text |
| 17 | ChallengeResultCard | T1 | Haftanın Kalemi sonucu | Tek varyant | Badge(honey), Avatar, Button |
| 18 | TrendRow | T1 | Gündem satırı | etiket · etkinlik etiketi | ListRow, Badge |
| 19 | HashtagHeader | T1 | Etiket sayfası başlığı | normal · etkinlik | Text(title), Button, IconButton |
| 20 | ComposerToolbar | T1 | Oluşturma araç çubuğu + karakter halkası | Tek varyant | IconButton |
| 21 | SuggestionPopover | T1 | #etiket ve @kişi önerisi | etiket · kişi | ListRow |
| 22 | UndoToast | T1 | Geri alınabilir bilgi | Tek varyant | Text, Button(link) |
| 23 | FeedFab | T1 | Gönderi oluştur: etiketli hap “+ Gönderi” | tek varyant, iki platformda aynı | Button dili |
| 24 | StoryRecommendationCard | T1 | Senin İçin’de 5-6 gönderide bir hikâye önerisi | Tek varyant | StoryRow, Button |
| 25 | PostOverflowSheet | T1 | Kart taşma menüsü | başkasının gönderisi · kendi gönderin | Sheet, ListRow, Divider |
| 26 | ChapterLinkSheet | T1 | Gönderiyi bölüme bağlama | Tek varyant | Sheet, ListRow, Switch |
| 27 | ReportFlow | T1 | Üç adımlı şikâyet | sebep · açıklama · onay | Sheet, ListRow, TextField, Switch, Button |
| 28 | BlockConfirmSheet | T1 | Engelleme onayı | Tek varyant | Sheet, Button |
| 29 | MutedListScreen | T1 | Sessize alınanlar ve engellenenler | kişiler · etiketler · engellenenler | PageHeader, SegmentedControl, ListRow, Button |
| 30 | MusicBar | T2 | Apple Music “şimdi çalıyor” çubuğu, alt çubuğa yapışık | Tek varyant | IconButton |
| 31 | YouTubeMusicArea | T2 | YouTube oynatıcısının kurallara uygun yuvası | kompakt 200×200 · geniş 400×225 | Button |
| 32 | ListeningPathSheet | T2 | İlk çalmada dinleme yolu seçimi | Apple Music · YouTube · Spotify | Sheet, Button |
| 33 | AppleMusicConnect | T2 | Sistem izninden önceki açıklama | Tek varyant | Sheet, Callout |
| 34 | SoundPanel | T2 | Şarkı + ambiyans karıştırıcı | 5 ses: yağmur, şömine, kafe, gece, deniz | Sheet, Switch |
| 35 | MoodSuggestion | T2 | Bölüm ruh haline göre tek dokunuşla ambiyans | Tek varyant | Button(soft) |
| 36 | ParagraphCommentMarker | T2 | Paragraf sonu yorum sayacı; görsel 20 pt, dokunma alanı 44×44 | normal · yoğun (≥20, vurgu rengi) | CountBadge dili, hitSlop |
| 37 | SelectionMenu | T2 | Seçilen cümle için menü | Tek varyant | yüzen katman |
| 38 | ParagraphCommentsSheet | T2 | Paragrafın yorumları | Popüler · Yeni | Sheet, Avatar, LoyalReaderBadge |
| 39 | PremiereChatEntry | T2 | Prömiyer sohbetine giriş (oda Tur 3’te) | Tek varyant | Button, Avatar |
| 40 | ChapterEndActions | T2 | Beğen · yorum · paylaş satırı | Tek varyant | Button(secondary) |
| 41 | ChapterAttachments | T3 | Editörde bölüm ekleri (şarkı, anket, ruh hali) tek yerde | araç çubuğunda “Ekler” + başlık altında ek şeridi | Chip, Sheet, CountBadge |
| 42 | AttachmentsSheet | T3 | Eklerin listesi ve yönetimi | Tek varyant | Sheet, ListRow |
| 43 | SongPicker | T3 | Bluma içi şarkı arama ve seçme | editör · gönderi oluşturma | TextField, ListRow, SongCard |
| 44 | PollEditor | T3 | Bölüm sonu anketi kurma | Tek varyant | TextField, Switch |
| 45 | MoodPicker | T3 | Ruh hali tek seçim | 6 seçenek (Yok dahil) | ChoiceTile |
| 46 | PollPreviewBlock | T3 | Editörde anketin bölüm sonu önizlemesi | Tek varyant | kesikli blok |
| 47 | PublishSheet | T3 | iOS onay diyaloğunun yerine yayınlama | Şimdi · Planla | Sheet, SegmentedControl(dolu), Chip, Switch |
| 48 | ScheduledChapterRow | T3 | Stüdyoda planlı bölüm | yayında · planlandı · taslak | ListRow, Badge |
| 49 | NextChapterBanner | T3 | Hikâye sayfasında sıradaki bölüm | prömiyer · normal plan | Button, Badge |
| 50 | PremiereRoom | T3 | Yayından sonra 1 saatlik canlı sohbet | Tek varyant | Avatar, Badge, LoyalReaderBadge, TextField |
| 51 | PremiereSummary | T3 | Yazar için prömiyer özeti | Tek varyant | Text, PollCard |
| 52 | QuestionBoxEntry | T3 | Profilde “Soru sor” | Tek varyant | ListRow |
| 53 | AskSheet | T3 | Soru gönderme | anonim · adlı | Sheet, TextField, Switch |
| 54 | QuestionInboxRow | T3 | Gelen soru | anonim · adlı | Avatar, Button |
| 55 | LoyalReadersRow | T3 | Hikâye sayfasında 5 avatar | Tek varyant | Avatar(ring), Badge |
| 56 | ShareCard9x16 | T3 | Paylaşılabilir kart iskeleti | kâğıt · gece · mor | BloomMark, StoryCover |
| 57 | CelebrationScreen | T3 | Rozet ve dönüm noktası kutlaması | Tek varyant | Button, ShareCard9x16 |
| 58 | ShareScreen | T3 | Kart önizleme + paylaş / kaydet / mesaj ekranı (lansman, Soru-Cevap, kutlamalar) | Story 9:16 · Gönderi 4:5 | SegmentedControl, Button, ShareCard9x16 |
| 59 | QuoteCardTemplate | T4 | Alıntı kartı; ShareCard9x16 iskeletinde | Kâğıt · Gece · Tür rengi · Kapaktan · Mor; 9:16 ve 1:1 | ShareCard9x16, StoryCover |
| 60 | QuoteCardCreator | T4 | Şablon kaydırmalı, canlı önizlemeli oluşturucu | Story · Kare | SegmentedControl(dolu), Switch, Button |
| 61 | SongShareCard | T4 | Ailenin yeni üyeleri | gece · kâğıt · mor | ShareCard9x16 |
| 62 | StreakShareCard | T4 | Ailenin yeni üyeleri | gece · kâğıt · mor | ShareCard9x16 |
| 63 | PenShareCard | T4 | Ailenin yeni üyeleri | gece · kâğıt · mor | ShareCard9x16 |
| 64 | StreakBadge | T4 | Tek seri: gün, okuma hedefi ya da 100 kelime yazmakla sayılır | küçük · orta | Badge(honey) |
| 65 | WeekStrip | T4 | Haftanın 7 günü | etiketli · etiketsiz | köşe 8 kare |
| 66 | DailyGoalBar | T4 | Bugünkü hedef ilerlemesi | Ana Sayfa · widget | ProgressBar |
| 67 | StreakSheet | T4 | Seri ayrıntısı ve hedef ayarı | Tek varyant | Sheet, Chip, Switch |
| 68 | TurnIntoStoryAction | T4 | Etkinlik metnini hikâye taslağına çevirir | taşma menüsünde | ListRow |
| 69 | ReadingWidgets | T4 | iOS widget seti | küçük · orta · büyük · kilit (daire, dikdörtgen) | WidgetKit |
| 70 | FollowAuthorsStep | T4 | Onboarding 3/5: üç yazar seç | tür filtresi | OnboardingProgress, Avatar, Button |
| 71 | InviteProgress | T4 | Üç yapraklı davet ilerlemesi | Tek varyant | Avatar, Badge |
| 72 | InviteWelcome | T4 | Davetle gelen için karşılama | walkthrough dili | BloomMark, Button |
| 73 | NotificationRow | T4 | 13 yeni tür için ikon ve renk | kişi (avatar + rozet) · sistem (ikon karesi) | Avatar, ListRow |
| 74 | SettingsRow | T4 | Yeni satırları ilk haftada işaretler | Tek varyant | Badge |
