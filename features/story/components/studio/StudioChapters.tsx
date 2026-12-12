import { Divider } from '@/components/ui';
import { useFlag } from '@/features/flags/hooks/useFlag';
import type { Story } from '@/types';
import { memo, useCallback, useMemo } from 'react';
import { FlatList, type ListRenderItemInfo } from 'react-native';
import { useAuthorSchedule } from '../../hooks/useAuthorSchedule';
import type { StudioChapter } from '../../utils/chapterContent';
import { studioChapterRows, type StudioChapterRowModel } from '../../utils/studioChapterRows';
import { AddChapterFooter } from './AddChapterFooter';
import { ScheduledChapterRow } from './ScheduledChapterRow';
import { StudioChapterList } from './StudioChapterList';
import { StudioChapterRow } from './StudioChapterRow';

type Props = { story: Story; chapters: StudioChapter[]; counts?: number[]; onOpen: (index: number) => void; onAdd: () => void };
const keyExtractor = (row: StudioChapterRowModel) => row.key;
const separator = () => <Divider />;

const PlainRow = memo(function PlainRow({ row, onOpen }: { row: StudioChapterRowModel; onOpen: Props['onOpen'] }) {
  const open = useCallback(() => onOpen(row.editorIndex), [onOpen, row.editorIndex]);
  return <StudioChapterRow row={row} onPress={open} />;
});

/**
 * Stüdyo bölüm listesi (açık hikâyede). `scheduledPublish` açıkken satırlar
 * yayında · planlandı · taslak; planlı bölüm canlı dinlenir (sunucu yayınlayınca
 * satır "Yayında"ya döner). Kapalıyken bugünkü liste.
 */
export const StudioChapters = memo(function StudioChapters({ story, chapters, counts, onOpen, onAdd }: Props) {
  const on = useFlag('scheduledPublish');
  const plan = useAuthorSchedule(on ? story.id : null);
  const scheduled = plan.scheduled;
  const publishedCount = story.isPublished ? story.chapterIds?.length ?? story.chaptersCount ?? 0 : 0;
  const rows = useMemo(() => studioChapterRows({
    titles: chapters.map(chapter => chapter.title), counts, publishedCount, scheduled,
  }), [chapters, counts, publishedCount, scheduled]);

  const renderItem = useCallback(({ item }: ListRenderItemInfo<StudioChapterRowModel>) => (
    item.status === 'scheduled' && scheduled
      ? <ScheduledChapterRow row={item} storyId={story.id} scheduled={scheduled} waiting={plan.waiting} onOpen={onOpen} />
      : <PlainRow row={item} onOpen={onOpen} />
  ), [onOpen, plan.waiting, scheduled, story.id]);

  if (!on) return <StudioChapterList chapters={chapters} counts={counts} onOpen={onOpen} onAdd={onAdd} />;
  return <FlatList data={rows} keyExtractor={keyExtractor} renderItem={renderItem} scrollEnabled={false}
    ItemSeparatorComponent={separator} ListFooterComponent={<AddChapterFooter onAdd={onAdd} />} />;
});
