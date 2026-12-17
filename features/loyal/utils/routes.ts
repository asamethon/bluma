/** Sadık Okurlar ekranı: başlık ve yazar parametreyle taşınır (yazara sıra kartı çıkmaz). */
export const loyalReadersHref = (story: { id: string; title?: string; authorId?: string }) => ({
  pathname: '/story/[id]/loyal' as const,
  params: { id: story.id, title: story.title ?? '', authorId: story.authorId ?? '' },
});

/** Yazar istatistikleri (Okunma · Farklı okur · Yorum + Sadık okurların). */
export const authorStatsHref = (storyId: string) => ({ pathname: '/story/[id]/stats' as const, params: { id: storyId } });
