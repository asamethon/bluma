/** Kartın zemini (karar 6): kâğıt, gece, mor. Gradyan ve süs yok. */
export type CardBackground = 'paper' | 'night' | 'lilac';

/** Lansmanda Story (9:16) ya da Gönderi (4:5); diğer kartlar yalnız Story. */
export type CardFormat = 'story' | 'post';

export type ShareTarget = 'instagramStory' | 'instagramPost' | 'message';

export type MilestoneMetric = 'readers' | 'followers' | 'chapters';

/** Kartta görünen hikâye künyesi (kapak + başlık). */
export type CardStory = {
  id: string;
  title: string;
  coverImage?: string;
};

/**
 * Bir kartın bütün içeriği. Rota parametresi olarak taşınır (JSON), bu yüzden
 * yalnız düz alanlar: bildirimden açılan ekran (4.11/4.12) da aynı biçimi kurar.
 */
export type CardSpec = { background?: CardBackground } & (
  | {
    kind: 'launch';
    story: CardStory;
    category: string;
    author: string;
    tagline?: string;
    chapters?: number;
  }
  | {
    kind: 'milestone';
    metric: MilestoneMetric;
    value: number;
    userId: string;
    author: string;
    handle?: string;
    story?: CardStory;
    /** İlk bölümden bu yana geçen gün (kutlama metni). */
    days?: number;
  }
  | { kind: 'loyal'; story: CardStory; reader: string }
  | { kind: 'firstReaders'; story: CardStory; rank: number; chapter: number; premiere: string }
  | {
    kind: 'qa';
    userId: string;
    author: string;
    question: string;
    answer: string;
    asker?: string;
    storyTitle?: string;
  }
);

export type CardKind = CardSpec['kind'];

/** Dışa aktarım boyutları (piksel). Story 9:16 sabit; Gönderi 4:5. */
export const CARD_SIZE: Record<CardFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
};
