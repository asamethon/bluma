import type { Comment } from '@/types';
import { matchAnchors, type ChapterLine } from './paragraphAnchors';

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
 * Ebeveyni listede olmayan yanıt gösterilmez: 3.0.1'in paralel silmesinden kalan yetimler
 * başkasının yorumu gibi üst düzeyde görünmesin (reconcile-counters onları temizler).
 */
export function threadComments(list: readonly Comment[], sort: ParagraphSort): Comment[] {
  const ids = new Set(list.map(comment => comment.id));
  const replies = new Map<string, Comment[]>();
  const top: Comment[] = [];
  for (const comment of list) {
    if (!comment.parentId) top.push(comment);
    else if (ids.has(comment.parentId)) {
      replies.set(comment.parentId, [...(replies.get(comment.parentId) ?? []), comment]);
    }
  }
  const byTime = (a: Comment, b: Comment) => time(b.createdAt) - time(a.createdAt);
  top.sort(sort === 'popular' ? (a, b) => (b.likesCount || 0) - (a.likesCount || 0) || byTime(a, b) : byTime);
  return top.map(comment => ({
    ...comment,
    replies: (replies.get(comment.id) ?? []).sort((a, b) => time(a.createdAt) - time(b.createdAt)),
  }));
}


/**
 * Bölüm kimliği → o bölümde satırı yerinde duran çapalar. `lost`: bölüm artık
 * hikâyede yok (yorumlarının hepsi düşmüş); `unknown`: metin okunamadı.
 */
export type LiveChapter = { index: number; anchors: ReadonlySet<string> };
/** Bölümün düz satırları, yeniden çapalama haritası ve okunduğu andaki sayaçlar. */
export type ChapterText = { index: number; lines: ChapterLine[]; anchors: Record<string, string>; counts: Record<string, number> } | 'lost' | 'unknown';

/**
 * Önbellekteki bölüm satırları + listedeki yorumlar → satırı yerinde duran çapalar.
 * Sayaç, okunduğu anki `chapterStats` ile listedeki yorumların büyüğü: önbellek
 * eskiyse de yeni satıra yazılan yorum yerinde sayılır (okuyucudaki 1:1 eşleşmeyle aynı).
 */
export function livenessFrom(texts: ReadonlyMap<string, ChapterText>, comments: readonly Comment[]): ChapterLiveness {
  const loaded = new Map<string, Record<string, number>>();
  const visit = (list: readonly Comment[]) => list.forEach(comment => {
    if (comment.paragraphKey && comment.chapterId) {
      const counts = loaded.get(comment.chapterId) ?? {};
      counts[comment.paragraphKey] = (counts[comment.paragraphKey] ?? 0) + 1;
      loaded.set(comment.chapterId, counts);
    }
    visit(comment.replies ?? []);
  });
  visit(comments);
  const result = new Map<string, LiveChapter | 'lost' | 'unknown'>();
  texts.forEach((text, id) => {
    if (typeof text === 'string') { result.set(id, text); return; }
    const counts = { ...text.counts };
    Object.entries(loaded.get(id) ?? {}).forEach(([key, count]) => { counts[key] = Math.max(counts[key] ?? 0, count); });
    const matches = matchAnchors(counts, text.anchors, text.lines);
    result.set(id, { index: text.index, anchors: new Set([...matches.values()].map(match => match.anchor)) });
  });
  return result;
}
export type ChapterLiveness = ReadonlyMap<string, LiveChapter | 'lost' | 'unknown'>;

/**
 * Genel yorum listelerinde (Tümü ve Bu Bölüm) görünmeyecek paragraf yorumu
 * (karar §10-9): satırı yerinde duran, okuyucudaki işaretinde. Hangi yoldan
 * gelinirse gelinsin bölüm metnine bakılarak karar verilir; metin henüz
 * yüklenmediyse ya da okunamadıysa GİZLİ (yanlışlıkla göstermektense gizlemek).
 * Yalnız satırı kaybolmuş olanlar alıntısıyla listede kalır.
 */
export function hiddenParagraphComment(comment: Comment, live: ChapterLiveness | null): boolean {
  if (!comment.paragraphKey) return false;
  const chapter = comment.chapterId ? live?.get(comment.chapterId) : undefined;
  if (chapter === 'lost') return false;
  if (!chapter || chapter === 'unknown') return true;
  return chapter.anchors.has(comment.paragraphKey);
}

/** Satırı yerinde duran paragraf yorumunun okuyucudaki yeri; değilse null. */
export function liveParagraphLink(comment: Comment, live: ChapterLiveness | null): { index: number; anchor: string } | null {
  const chapter = comment.chapterId ? live?.get(comment.chapterId) : undefined;
  if (!comment.paragraphKey || !chapter || typeof chapter === 'string') return null;
  return chapter.anchors.has(comment.paragraphKey) ? { index: chapter.index, anchor: comment.paragraphKey } : null;
}

/** Listede paragraf yorumu olan bölümler (sıralı, tekil): bunların metni okunur. */
export function paragraphChapterIds(list: readonly Comment[]): string[] {
  const ids = new Set<string>();
  for (const comment of list) if (comment.paragraphKey && comment.chapterId) ids.add(comment.chapterId);
  return [...ids].sort();
}

/** Listede görünen yorum sayısı: üst yorumlar ve altlarındaki yanıtlar. */
export function countWithReplies(list: readonly Comment[]): number {
  return list.reduce((total, comment) => total + 1 + countWithReplies(comment.replies ?? []), 0);
}

/**
 * Okuyucu alt çubuğundaki yorum sayısı = genel listede (Tümü) görünecek sayı, yalnız
 * sayaçlardan: hikâyenin bütün yorumları − paragraf yorumları + bu bölümde satırı
 * kaybolmuş paragraf yorumları (işareti olmayan çapaların sayacı). Öteki bölümlerin
 * kayıp satırları bilinmez (yaklaşık: o kadar eksik sayar).
 */
export function readerCommentCount(
  total: number,
  paragraphTotal: number | undefined,
  paragraphCounts: Readonly<Record<string, number>> | undefined,
  markers: readonly ReadonlyMap<number, { count: number }>[] | null,
): number {
  const counted = Object.values(paragraphCounts ?? {}).reduce((sum, count) => sum + Math.max(0, count), 0);
  const shown = (markers ?? []).reduce((sum, paragraph) => {
    let lines = 0;
    paragraph.forEach(marker => { lines += marker.count; });
    return sum + lines;
  }, 0);
  return Math.max(0, total - (paragraphTotal ?? 0) + Math.max(0, counted - shown));
}
