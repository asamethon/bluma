import type { FeedItem, Post } from '@/features/feed/types';
import { isVeiled } from '@/features/feed/utils/spoiler';
import type { SoundtrackItem } from '@/store/slices/storyPageSlice';

/**
 * Hikâye sayfasının Soundtrack ve Teoriler bölümlerinin saf mantığı (PR 4.6):
 * sunucu yanıtının doğrulanması ve gösterilecek teorinin seçimi.
 */

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);

/** Soundtrack önbelleğinin anahtarı: yayın listesi değişince (bölüm silindi/eklendi) yeniden okunur. */
export function soundtrackVersion(story: { chapterIds?: string[]; chaptersCount?: number }) {
  return story.chapterIds?.length ? story.chapterIds.join(',') : `n${story.chaptersCount ?? 0}`;
}

/**
 * Sunucu aynası hikâyenin bölüm listesinden geride kalabilir: kimlik listesi
 * güvenilirse yalnız listede olan bölümlerin şarkısı, bugünkü sırasıyla gösterilir.
 */
export function visibleSoundtrack(items: SoundtrackItem[], story: { chapterIds?: string[]; chaptersCount?: number }) {
  const ids = story.chapterIds;
  if (!ids?.length || ids.length !== story.chaptersCount) return items;
  return items.flatMap(item => {
    const index = ids.indexOf(item.chapterId);
    return index < 0 ? [] : [{ ...item, number: index + 1 }];
  }).sort((a, b) => a.number - b.number);
}

/** `{ songs:[{ chapterId, number, song }] }` → bölüm sırasıyla satırlar; bozuk satır atlanır. */
export function parseSoundtrack(raw: unknown): SoundtrackItem[] {
  const songs = isRecord(raw) && Array.isArray(raw.songs) ? raw.songs : [];
  const items: SoundtrackItem[] = [];
  for (const entry of songs) {
    if (!isRecord(entry) || !isRecord(entry.song)) continue;
    const chapterId = text(entry.chapterId);
    const title = text(entry.song.title);
    const artist = text(entry.song.artist);
    const number = entry.number;
    if (!chapterId || !title || !artist || typeof number !== 'number' || !Number.isInteger(number) || number < 1) continue;
    items.push({ chapterId, number, title, artist, artworkUrl: text(entry.song.artworkUrl) });
  }
  return items.sort((a, b) => a.number - b.number);
}

/**
 * "En çok beğenilen teori": sunucuda beğeniye göre sıralama yok, ilk sayfadan
 * (en yeni teoriler) seçilir. Okurun henüz varmadığı bölüme bağlı teori,
 * spoiler işareti olmasa da seçilmez (sayfada "Yine de göster" yok). Eşitlikte
 * yazarın beğendiği, sonra yeni olan (liste yeniden eskiye).
 */
export function pickTopTheory(items: FeedItem[], viewerId: string | null, reached: number | undefined): Post | null {
  let best: Post | null = null;
  for (const item of items) {
    if (item.type !== 'post') continue;
    const post = item.post;
    if (!post.theory || isVeiled({ spoiler: true, link: post.chapterLink, authorId: post.author.id, viewerId, reached })) continue;
    const better = !best
      || post.counts.likes > best.counts.likes
      || (post.counts.likes === best.counts.likes && post.authorLiked && !best.authorLiked);
    if (better) best = post;
  }
  return best;
}
