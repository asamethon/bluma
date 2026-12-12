import { memo, useCallback } from 'react';
import { FlatList, type ListRenderItemInfo } from 'react-native';
import type { StudioChapter } from '../../utils/chapterContent';
import { AddChapterFooter } from './AddChapterFooter';
import { ChapterRow } from './ChapterRow';

type Props = { chapters: StudioChapter[]; counts?: number[]; onOpen: (index: number) => void; onAdd: () => void };
const keyExtractor = (chapter: StudioChapter) => chapter.id;
const Row = memo(function Row({ chapter, index, words, onOpen }: {
  chapter: StudioChapter; index: number; words?: number; onOpen: Props['onOpen'];
}) {
  const open = useCallback(() => onOpen(index), [index, onOpen]);
  return <ChapterRow chapter={chapter} num={index + 1} wordCountOverride={words} onPress={open} />;
});

/** Durumsuz liste (`scheduledPublish` kapalıyken bugünkü görünüm). */
export const StudioChapterList = memo(function StudioChapterList({ chapters, counts, onOpen, onAdd }: Props) {
  const renderItem = useCallback(({ item, index }: ListRenderItemInfo<StudioChapter>) => (
    <Row chapter={item} index={index} words={counts?.[index]} onOpen={onOpen} />
  ), [counts, onOpen]);
  return <FlatList data={chapters} keyExtractor={keyExtractor} renderItem={renderItem} scrollEnabled={false}
    ListFooterComponent={<AddChapterFooter onAdd={onAdd} />} />;
});
