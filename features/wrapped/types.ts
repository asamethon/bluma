/**
 * Wrapped 2026 veri sözleşmesi. Sunucu betiği (server/push-worker/wrapped-2026.js)
 * users/{uid}/wrapped/2026 ve stats/community-2026'ya yalnız ham sayıları yazar;
 * hangi kartın, hangi metnin gösterileceğine istemci karar verir (utils/selectCards,
 * utils/wrappedCopy). config/wrapped uzaktan aç/kapa anahtarıdır.
 *
 * Bir metrik güvenilir hesaplanamıyorsa `null` gelir (0 değil): 0 "yok" demek,
 * null "bilmiyoruz" demek. Kart seçimi ikisini de boş kaynak sayar.
 */

/** Tür anahtarları uygulamadaki kategori anahtarlarıyla aynı (constants/categories). */
export type WrappedGenre = string;

export interface WrappedStoryRef {
  id: string;
  title: string;
  coverImage: string | null;
  genre: WrappedGenre | null;
  authorName: string | null;
  authorUsername: string | null;
  chapterCount: number;
  /** Hikâyenin oluşturulma tarihi (ISO); yayın tarihi alanı yok. */
  createdAt?: string | null;
}

export interface WrappedAuthorRef {
  id: string;
  displayName: string;
  username: string | null;
  profileImage: string | null;
  /** Bu yazarın hikâyelerinin açılış sayısı (hikâye başına en fazla 3; views.count). */
  visits: number;
  /** Bu yazarın uğranan farklı hikâye sayısı: favori bununla seçilir, kart için ≥ 2. */
  stories: number;
  /** Yazarın en çok açılan hikâyesinin adı (künye satırı). */
  topStoryTitle?: string | null;
}

export interface WrappedWriterStats {
  /** Yayındaki hikâye sayısı (2026'da yayınlanan değil, bugün yayında olan). */
  publishedStories: number;
  publishedChapters: number;
  /** Hikâyelerini 2026'da açan farklı kişi (yazarın kendisi hariç). */
  readers: number;
  /** 2026'da kazanılan takipçi; takip tarihi yoksa null. */
  newFollowers: number | null;
  /** İlk yayınlanan hikâye (okuru olmayan yazar varyantı için). */
  firstStory: WrappedStoryRef | null;
}

export interface WrappedUserDoc {
  version: 1;
  year: 2026;
  /** ISO tarih; eski hesaplarda yok. */
  joinedAt: string | null;
  /** Kurucu 1000 üye numarası (1-1000), rozeti yoksa null. */
  founderNumber: number | null;
  /** 2026'da açılan farklı hikâye sayısı (okunan değil). */
  visitedStories: number;
  /** Türe göre uğranan hikâye sayısı. */
  visitedByGenre: Record<WrappedGenre, number>;
  /** En çok uğranan tür (eşitlikte sabit sıra); hiç tür yoksa null. */
  topGenre: WrappedGenre | null;
  /** En sevdiği türde en çok uğradığı hikâye. */
  topGenreStory: WrappedStoryRef | null;
  /** Yalnız visitedStories === 1 iken: uğranan tek hikâye. */
  onlyStory: WrappedStoryRef | null;
  topAuthor: WrappedAuthorRef | null;
  /** 2026'da takip edilen yazar sayısı; takip tarihi yoksa null. */
  followedAuthors: number | null;
  /** Hikâye + bölüm + yorum beğenisi; tarih bilinmeyen kaynak varsa null. */
  likesGiven: number | null;
  commentsWritten: number | null;
  /** Yazar değilse null. */
  writer: WrappedWriterStats | null;
  /** Saatli anlar (okur tipi kartı); bu alan eklenmeden yazılmış dokümanlarda yok. */
  rhythm?: WrappedRhythm | null;
  computedAt: string;
}

/**
 * 2026'daki tarihli anlar, İstanbul saatiyle: hikâye açılışı (hikâye başına
 * son açılış), beğeni ve yorum. Okuma süresi DEĞİL; yalnız ne zaman uğradığı.
 */
export interface WrappedRhythm {
  moments: number;
  /** 00:00-04:59 arası. */
  night: number;
  /** Cumartesi ya da pazar. */
  weekend: number;
}

export interface WrappedCommunityDoc {
  year: 2026;
  members: number;
  publishedStories: number;
  computedAt: string;
}

/** Uzaktan aç/kapa: config/wrapped. Tarihler ISO. */
export interface WrappedConfigDoc {
  enabled: boolean;
  startsAt?: string;
  endsAt?: string;
  /** Yayından önce deneyecek hesaplar (uid): tarih penceresinden bağımsız görür. */
  testers?: string[];
  /** Akışın sonuna eklenen kapanış notu (utils/closingNote). */
  closingNote?: {
    enabled: boolean;
    title?: string;
    body: string;
    ctaLabel?: string;
    ctaUrl?: string;
    /** Görsel yön; yoksa ya da bilinmiyorsa 'tatreez'. */
    style?: string;
    /** Paylaş + "Tümünü paylaş"a girer mi; yoksa true, yalnız false kapatır. */
    shareable?: boolean;
  };
}

/** Kapanış notunun görsel yönü (design-refs/wrapped-dayanisma). */
export type WrappedNoteStyle = 'tatreez' | 'karpuz' | 'ucurtma';

/** Doğrulanmış kapanış notu: metin config'den geldiği gibi, yalnız kırpılmış. */
export interface WrappedClosingNote {
  title: string | null;
  body: string;
  /** Yalnız geçerli https bağlantısı varsa; düğme sistem tarayıcısında açar. */
  cta: { label: string | null; url: string } | null;
  style: WrappedNoteStyle;
  shareable: boolean;
}

export type WrappedCardId =
  | 'joined' | 'founder' | 'stories' | 'genre' | 'reader' | 'author' | 'traces' | 'writer' | 'community'
  /** Kapanış notu: config'den, her zaman son kart; paylaşımı `shareable` belirler. */
  | 'note';

export interface WrappedCard {
  id: WrappedCardId;
  /** Akışın ilk kartı: zemini her zaman mor ya da bal (Hikâye kartı açılışsa mor varyant). */
  opener: boolean;
}

export interface WrappedPlan {
  cards: WrappedCard[];
  /** 3 ya da daha az kartta kapalı; "hareketi azalt" ayrıca arayüzde. */
  autoAdvance: boolean;
  /** Yazar kartı yoksa takip sayısı Beğeni·Yorum kartına taşınır. */
  followsOnTraces: boolean;
  /** 0 ya da 1 hikâyeye uğradı: yıl bir "hoş geldin"; kapanış okumaya çağırır. */
  newcomer: boolean;
}
