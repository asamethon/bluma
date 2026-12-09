import type { ChapterCommentStats, Comment } from '@/types';
import { chapterLines, matchAnchors } from './paragraphAnchors';

/** Paragraf yorumları sayfasının açıldığı satır (PR 3.10). */
export type ParagraphTarget = {
  /** Satırın çapası: yorumlar bu anahtarla yazılır ve sorgulanır. */
  anchor: string;
  /** Satırın bölümdeki düz sırası (yorumda yedek alan). */
  order: number;
  /** Satırın ilk ≤160 karakteri: sayfanın başında ve düşen yorumda bağlam. */
  excerpt: string;
  /** Görsel paragraf numarası (1'den), "2. paragraf" künyesi için. */
  paragraph: number;
  /** İşaretteki yorum sayısı (açılış ölçümü için). */
  count: number;
  /** Sayfa seçim menüsünden ("Yorum yaz") açıldı: yazılan yorumun ölçümü için. */
  source?: 'selection';
};

export type ParagraphSort = 'popular' | 'recent';

export const EXCERPT_LIMIT = 160;

/** Satır alıntısı: biçim işaretleri (`_`, `*`) silinir, boşluk sıkıştırılır, 160 karakterde kesilir. */
export function paragraphExcerpt(line: string): string {
  const plain = line.replace(/[_*]/g, '').replace(/\s+/g, ' ').trim();
  return plain.length > EXCERPT_LIMIT ? `${plain.slice(0, EXCERPT_LIMIT - 1).trimEnd()}…` : plain;
}

type MarkerLine = { anchor: string; order: number; count: number };

/** İşarete dokunulan çapanın satırını bulur; görsel paragrafların ham metninden alıntı çıkarır. */
export function findParagraphTarget(
  paragraphs: readonly string[],
  markers: readonly ReadonlyMap<number, MarkerLine>[],
  anchor: string,
): ParagraphTarget | null {
  for (let paragraph = 0; paragraph < markers.length; paragraph += 1) {
    for (const [line, marker] of markers[paragraph] ?? []) {
      if (marker.anchor !== anchor) continue;
      const text = paragraphs[paragraph]?.split('\n')[line] ?? '';
      return { anchor, order: marker.order, excerpt: paragraphExcerpt(text), paragraph: paragraph + 1, count: marker.count };
    }
  }
  return null;
}

const time = (value: unknown): number => {
  if (!value) return Number.MAX_SAFE_INTEGER; // Sunucu saati henüz yazılmadı: en yeni say.
  const date = (value as { toDate?: () => Date }).toDate?.() ?? new Date(value as string | number | Date);
  const ms = date.getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

/**
 * Düz yorum listesini dizer: üst yorumlar seçilen sıraya göre (Popüler: beğeni,
 * eşitlikte yeni önce; Yeni: tarih), yanıtlar ebeveynin altında eskiden yeniye.
 * Ebeveyni listede olmayan yanıt üst seviyeye çıkar (kaybolmaz).
 */
export function threadComments(list: readonly Comment[], sort: ParagraphSort): Comment[] {
  const ids = new Set(list.map(comment => comment.id));
  const replies = new Map<string, Comment[]>();
  const top: Comment[] = [];
  for (const comment of list) {
    if (comment.parentId && ids.has(comment.parentId)) {
      replies.set(comment.parentId, [...(replies.get(comment.parentId) ?? []), comment]);
    } else top.push(comment);
  }
  const byTime = (a: Comment, b: Comment) => time(b.createdAt) - time(a.createdAt);
  top.sort(sort === 'popular' ? (a, b) => (b.likesCount || 0) - (a.likesCount || 0) || byTime(a, b) : byTime);
  return top.map(comment => ({
    ...comment,
    replies: (replies.get(comment.id) ?? []).sort((a, b) => time(a.createdAt) - time(b.createdAt)),
  }));
}

/** Bölümün bugünkü metninde yerini bulan çapalar (düşmeyen paragraf yorumları). */
export function liveAnchors(paragraphs: readonly string[], stats: ChapterCommentStats): Set<string> {
  const lines = chapterLines(paragraphs).flat();
  const matches = matchAnchors(stats.paragraphCounts, stats.paragraphAnchors, lines);
  return new Set([...matches.values()].map(match => match.anchor));
}

/**
 * Bölüm yorumlarında görünmeyecek paragraf yorumu: paragrafı yerinde duruyor
 * (yorum, okuyucudaki işaretinde). `live` null ise eşleşme henüz bilinmiyor:
 * paragraf yorumları gizli kalır, sonradan beliren satır kaymasın.
 */
export function hiddenInChapterComments(comment: Comment, live: ReadonlySet<string> | null | 'unknown'): boolean {
  if (!comment.paragraphKey) return false;
  if (live === 'unknown') return false;
  return live === null || live.has(comment.paragraphKey);
}
