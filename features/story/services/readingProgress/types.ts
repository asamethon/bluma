/** Bir hikâyenin okuma ilerlemesi (yerelde ve Firestore'da aynı şema). */
export interface ReadingProgress {
  storyId: string;
  chapterIndex: number;
  /** Bölümün kalıcı kimliği; eski kayıtlarda yok. Bölüm silinip sıra kaysa da doğru bölüme döner. */
  chapterId?: string | null;
  scrollRatio: number;
  updatedAt: number;
}

export const localKey = (userId: string, storyId: string) =>
  `readingProgress:${userId}:${storyId}`;
