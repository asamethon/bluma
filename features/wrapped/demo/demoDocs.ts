import type { WrappedCommunityDoc, WrappedConfigDoc, WrappedStoryRef, WrappedUserDoc } from '../types';

/**
 * YALNIZ GELİŞTİRME: simülatörde tasarım durumlarını görmek için sahte özetler
 * (`bluma:///wrapped?demo=defne`). Üretim Firestore'una hiçbir şey yazılmaz;
 * veri doğrudan store'a konur. Örnek adlar tasarım brief'inden.
 */
export const DEMO_KEYS = ['defne', 'elif', 'mert', 'can', 'arda', 'eski', 'yeni'] as const;
export type DemoKey = (typeof DEMO_KEYS)[number];
/** Veri yerine ekran durumu gösteren demolar. */
export const DEMO_STATES = ['yukleniyor', 'hata'] as const;
export type DemoState = (typeof DEMO_STATES)[number];

/**
 * Demo kapanış notu, config/wrapped.closingNote biçiminde: gerçek ayrıştırıcıdan
 * geçer. Yalnız demo metni; canlı metin Console'dan config'e yazılır.
 */
export const DEMO_CLOSING_NOTE: NonNullable<WrappedConfigDoc['closingNote']> = {
  enabled: true,
  title: 'Bir de şu var',
  body: "Bu yıl burada birlikte yüzlerce hikâye okuduk. Gazze'de nice çocuğun hikâyesi yarım kaldı. 2027'ye onları da yanımıza alarak girelim.",
  ctaLabel: 'Yardım etmek istersen',
  ctaUrl: 'https://www.kizilay.org.tr',
};

const story = (title: string, genre: string, chapterCount: number, authorName = 'Işık', createdAt?: string): WrappedStoryRef => ({
  id: `demo-${title}`, title, coverImage: null, genre, authorName, authorUsername: 'isikyazar', chapterCount, createdAt: createdAt ?? null,
});
const isik = { id: 'demo-isik', displayName: 'Işık', username: 'isikyazar', profileImage: null, topStoryTitle: 'Son Tren' };

export function demoWrapped(key: DemoKey, now: number): { doc: WrappedUserDoc; community: WrappedCommunityDoc } {
  const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const base: WrappedUserDoc = {
    version: 1, year: 2026, joinedAt: daysAgo(288), founderNumber: null, visitedStories: 0, visitedByGenre: {},
    topGenre: null, topGenreStory: null, onlyStory: null, topAuthor: null, followedAuthors: 0, likesGiven: 0,
    commentsWritten: 0, writer: null, computedAt: new Date(now).toISOString(),
  };
  const docs: Record<DemoKey, Partial<WrappedUserDoc>> = {
    defne: {
      founderNumber: 347, visitedStories: 23, visitedByGenre: { mystery: 11, drama: 4, romance: 3, fantasy: 2, horror: 2, comedy: 1 },
      topGenre: 'mystery', topGenreStory: story('Son Tren', 'mystery', 31), topAuthor: { ...isik, visits: 9, stories: 4 },
      followedAuthors: 12, likesGiven: 312, commentsWritten: 47,
      writer: { publishedStories: 2, publishedChapters: 19, readers: 1204, newFollowers: 86, firstStory: story('Adanın Defteri', 'drama', 4, 'Defne') },
    },
    elif: {
      visitedStories: 9, visitedByGenre: { romance: 6, fantasy: 3 }, topGenre: 'romance', topGenreStory: story('Kırık Camlar', 'romance', 12, 'Elif'),
      topAuthor: { ...isik, visits: 5, stories: 3 }, followedAuthors: 3, likesGiven: 128, commentsWritten: 9,
      // Okur tipi: Gece Kuşu (%62). Defne 6 türle Tür Kâşifi, Can Hikâye Avcısı.
      rhythm: { moments: 42, night: 26, weekend: 11 },
    },
    mert: {
      founderNumber: 812, visitedStories: 1, visitedByGenre: { romance: 1 }, topGenre: 'romance',
      onlyStory: story('Kırık Camlar', 'romance', 12, 'Elif'), topAuthor: { ...isik, visits: 1, stories: 1 },
    },
    // Gerçek verideki çoğunluk: bu ay katıldı, hiç hikâye açmadı → Katılım + Topluluk (2 kart).
    yeni: { joinedAt: daysAgo(9) },
    can: { joinedAt: daysAgo(18), visitedStories: 4, visitedByGenre: { horror: 2, comedy: 2 }, topGenre: 'horror' },
    arda: {
      founderNumber: 640, visitedStories: 5, visitedByGenre: { drama: 3, mystery: 2 }, topGenre: 'drama', topGenreStory: story('Son Tren', 'mystery', 31),
      topAuthor: { ...isik, visits: 4, stories: 2 }, followedAuthors: 2, likesGiven: 6, commentsWritten: 1,
      writer: { publishedStories: 1, publishedChapters: 4, readers: 0, newFollowers: 0, firstStory: story('Adanın Defteri', 'drama', 4, 'Arda', '2026-10-12T10:00:00.000Z') },
    },
    eski: {
      joinedAt: null, founderNumber: 12, visitedStories: 7, visitedByGenre: { fantasy: 4, other: 3 }, topGenre: 'fantasy',
      topGenreStory: story('Gece Postası', 'fantasy', 8, 'Mert'), topAuthor: { ...isik, visits: 3, stories: 2 }, followedAuthors: 1, likesGiven: 40, commentsWritten: 12,
    },
  };
  return {
    doc: { ...base, ...docs[key] },
    community: { year: 2026, members: 1500, publishedStories: 135, computedAt: new Date(now).toISOString() },
  };
}
