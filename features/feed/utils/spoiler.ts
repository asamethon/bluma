import type { ChapterLink } from '../types';

/**
 * Spoiler kalkanı kararı (istemcide; okuma ilerlemesi sunucuya gitmez).
 * `reached`: okurun vardığı bölüm (1 tabanlı; hiç okumadıysa 0, henüz
 * bilinmiyorsa undefined → güvenli tarafta kalıp örter).
 */
export type VeilInput = {
  spoiler: boolean;
  link: Pick<ChapterLink, 'chapterNumber' | 'storyAuthorId'> | null;
  authorId: string;
  viewerId: string | null;
  reached: number | undefined;
};

export function isVeiled({ spoiler, link, authorId, viewerId, reached }: VeilInput): boolean {
  if (!spoiler || !link?.chapterNumber) return false;
  if (viewerId && (viewerId === authorId || viewerId === link.storyAuthorId)) return false;
  if (reached === undefined) return true;
  return reached < link.chapterNumber;
}

/** Teoriler şeridi: okurun bölümünden sonrasına ait (örtülü) teori sayısı. */
export const veiledTheoryCount = (chapters: { number: number; count: number }[], reached: number) =>
  chapters.reduce((sum, row) => sum + (row.number > reached ? row.count : 0), 0);

/** Okuma ilerlemesinden "vardığı bölüm": kayıt yoksa 0, varsa geçerli bölüm (1 tabanlı). */
export const reachedFrom = (chapterIndex: number | null | undefined) =>
  chapterIndex == null ? 0 : Math.max(0, chapterIndex) + 1;
