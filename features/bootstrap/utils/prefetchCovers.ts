/** Açılışta ön belleğe alınacak kapak sayısı (havuzun başından). */
const PREFETCH_COUNT = 12;

type Covered = { coverImage?: string | null };

/**
 * Ön yüklenecek kapak adresleri tek string: kaldığın yer + havuzun ilk 12'si,
 * tekrarsız. Seçici ilkel döndüğü için havuz değişse de adresler aynıysa
 * abone bileşen yeniden çizilmez.
 */
export function prefetchCoverKey(stories: readonly Covered[], continueReading: readonly { story: Covered }[]): string {
  const uris = [
    ...continueReading.map(entry => entry.story.coverImage),
    ...stories.slice(0, PREFETCH_COUNT).map(story => story.coverImage),
  ].filter((uri): uri is string => !!uri);
  return [...new Set(uris)].join('\n');
}
