import type { Story } from '@/types';

export type ChapterOption = { id: string; number: number; title: string | null; locked: boolean };

/** Bağlanabilir hikâye: kaçıncı bölüme kadar okunduğu (kendi hikâyende hepsi). */
export type LinkableStory = { story: Story; reached: number; own: boolean };

/**
 * Hikâyenin bölüm satırları. Kimliği olmayan bölüme bağlanılamaz (sunucu
 * chapterId ister); okunmamış bölümler kilitli görünür.
 */
export function chapterOptions({ story, reached }: LinkableStory): ChapterOption[] {
  const ids = story.chapterIds ?? [];
  return ids.map((id, index) => ({
    id,
    number: index + 1,
    title: story.chapterTitles?.[index]?.trim() || null,
    locked: index + 1 > reached,
  }));
}

/** Okuma ilerlemesi + kendi hikâyelerin; kimliksiz (eski) hikâyeler elenir. */
export function linkableStories(reading: { story: Story; chapterIndex: number }[], own: Story[]): LinkableStory[] {
  const seen = new Set<string>();
  const all = [
    ...reading.map(entry => ({ story: entry.story, reached: entry.chapterIndex + 1, own: false })),
    ...own.map(story => ({ story, reached: story.chapterIds?.length ?? 0, own: true })),
  ];
  return all.filter(({ story }) => {
    if (seen.has(story.id) || story.isHidden || story.targetAudience === 'adult' || !story.chapterIds?.length) return false;
    seen.add(story.id);
    return true;
  });
}
