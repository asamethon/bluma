import type { Story } from '@/types';
import type { HomeFeed, HomeSection } from './homeSections';

/**
 * Açılışta ana sayfa ~10 kaynaktan (önbellek akışı, sunucu akışı, katalog,
 * takip, beğeni, kaldığın yer, görünürlük) parça parça beslenir; her parça
 * rafları baştan dizer ve ekran ilk saniyelerde karışır. Burada yeni sonucun
 * ÜYELİĞİ aynen kalır (tekrarsızlık, görünürlük, sınırlar buildHomeSections'ta),
 * yalnız SIRASI öncekine sabitlenir: rafta zaten görünen hikâyeler yerinde
 * kalır, yeni gelenler sona eklenir, düşenler çıkar. Sıra yeni bir ekran
 * açılışında (ya da yenilemede) baştan kurulur.
 */
export function keepShelfOrder(previous: HomeFeed | null, next: HomeFeed): HomeFeed {
  if (!previous) return next;
  const before = new Map(previous.sections.map(section => [section.rowKey, section]));
  return {
    sections: next.sections.map(section => stabilize(before.get(section.rowKey), section)),
    rest: keepOrder(previous.rest, next.rest),
  };
}

function stabilize(previous: HomeSection | undefined, next: HomeSection): HomeSection {
  if (!previous || previous.layout === 'continue' || next.layout === 'continue') return next;
  // Öne çıkan tek kart günün seçimidir; sırası yoktur.
  if (next.layout === 'feature') return next;
  const stories = keepOrder(previous.stories, next.stories);
  return stories === next.stories ? next : { ...next, stories };
}

/** `next` üyeleri: `previous`'ta olanlar eski sırasıyla önde, yeniler kendi sırasıyla arkada. */
export function keepOrder(previous: readonly Story[], next: Story[]): Story[] {
  const byId = new Map(next.map(story => [story.id, story]));
  const kept = previous.flatMap(story => {
    const fresh = byId.get(story.id);
    return fresh ? [fresh] : [];
  });
  if (!kept.length) return next;
  const keptIds = new Set(kept.map(story => story.id));
  const ordered = [...kept, ...next.filter(story => !keptIds.has(story.id))];
  return ordered.every((story, index) => story === next[index]) ? next : ordered;
}
