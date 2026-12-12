/**
 * Stüdyo bölüm listesinin satırları (ScheduledChapterRow, docs/V4-FAZ4-PLANI.md
 * §6/2): yayında · planlandı · taslak. Planlı bölüm editörde listenin sonunda
 * durur (taslak ondan önce yayına girebilir), Stüdyo'da ise okurların gördüğü
 * numarayla yayındaki bölümlerin hemen ardında; satır editörü yine doğru
 * sıraya açar (`editorIndex`).
 */

export type StudioRowStatus = 'published' | 'scheduled' | 'draft';

export type StudioChapterRowModel = {
  key: string;
  title: string;
  /** Okurun göreceği bölüm numarası. */
  number: number;
  /** Editördeki sıra (`/story/compose/{id}?ch=`). */
  editorIndex: number;
  status: StudioRowStatus;
  words?: number;
};

type Params = {
  /** Taslak bölüm başlıkları (planlı bölüm hariç). */
  titles: string[];
  counts?: number[];
  /** Yayındaki bölüm sayısı. */
  publishedCount: number;
  scheduled: { chapterId: string; title: string; wordCount: number } | null;
};

export function studioChapterRows({ titles, counts, publishedCount, scheduled }: Params): StudioChapterRowModel[] {
  const rows: StudioChapterRowModel[] = titles.map((title, index) => ({
    key: String(index),
    title,
    number: index + 1,
    editorIndex: index,
    status: index < publishedCount ? 'published' : 'draft',
    words: counts?.[index],
  }));
  if (!scheduled) return rows;
  const at = Math.min(Math.max(0, publishedCount), rows.length);
  const planned: StudioChapterRowModel = {
    key: `scheduled:${scheduled.chapterId}`,
    title: scheduled.title,
    number: at + 1,
    editorIndex: titles.length,
    status: 'scheduled',
    words: scheduled.wordCount,
  };
  const after = rows.slice(at).map(row => ({ ...row, number: row.number + 1 }));
  return [...rows.slice(0, at), planned, ...after];
}
