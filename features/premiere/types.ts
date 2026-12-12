/**
 * Prömiyer odası sözleşmesi (docs/AKIS-API.md "Prömiyer (Faz 4, PR 4.8)").
 * Sunucu yanıtları olduğu gibi; tarih alanları ISO dizgisi.
 */
export type RoomState = 'open' | 'locked' | 'closed';

export interface PremiereUser {
  id: string;
  username: string | null;
  displayName: string;
  profileImage: string | null;
}

export interface RoomView {
  chapterId: string;
  storyId: string;
  state: RoomState;
  /** Süre doldu (kilitli okur için de). */
  closed: boolean;
  startsAt: string;
  endsAt: string;
  /** Son 2 dk'da odadakiler; 3'ün altında null. */
  inRoom: number | null;
  messageCount: number;
  isAuthor: boolean;
  firstReaderRank: number | null;
  moveNoticeKey: string | null;
  moved: boolean;
  now: string;
}

export interface PremiereMessage {
  id: string;
  user: PremiereUser;
  body: string;
  quoteText: string | null;
  paragraphKey: string | null;
  createdAt: string;
  isAuthor: boolean;
  isLoyalReader: boolean;
  mine: boolean;
}

export interface MessagesPage {
  messages: PremiereMessage[];
  removedIds: string[];
  state: RoomState;
  inRoom: number | null;
  messageCount: number;
}

export interface PremiereSummary {
  chapterId: string;
  storyId: string;
  state: RoomState;
  final: boolean;
  startsAt: string;
  endsAt: string;
  finishedInWindow: number;
  messages: number;
  chatters: number;
  reminded: number;
  remindedCame: number;
  topParagraph: { paragraphKey: string; messages: number } | null;
  firstReaders: { count: number; users: PremiereUser[] };
}

/** Odanın künyesi: rota parametresinden (giriş noktası bilir; sunucu yanıtında yok). */
export interface RoomLabel {
  storyId: string;
  storyTitle: string;
  chapterNumber: number;
  chapterTitle: string | null;
}

/** Okuyucunun bölüm sonunda aldığı "İlk okurlardan" sırası (finish ucu). */
export interface FirstReaderAward {
  storyId: string;
  chapterId: string;
  rank: number;
}

/** Özetin istemcide okunan kısmı (Firestore `chapterStats` + bölüm metni). */
export interface PremiereMoment {
  comments: number;
  top: { text: string; paragraphComments: number; chatMentions: number } | null;
}
