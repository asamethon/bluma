import { Button, Sheet, StoryRow, Text } from '@/components/ui';
import { StoryCover } from '@/components/ui/story-card/StoryCover';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { useLinkableStories } from '../../hooks/useLinkableStories';
import { chapterOptions, type ChapterOption, type LinkableStory } from '../../utils/chapterOptions';
import type { DraftChapterLink } from '../../utils/composeDraft';
import { coverOf } from '../../utils/feedFormat';
import { toFeedStory } from '../../utils/toFeedStory';
import { CHAPTER_ROW_HEIGHT, ChapterOptionRow } from './ChapterOptionRow';
import { LinkToggle } from './ChapterLinkFields';

const VISIBLE_ROWS = 5;

/** Seçili hikâyenin künyesi: kapak, ad, "7/12 bölüm okudun", Değiştir. */
function StoryHead({ entry, onChange }: { entry: LinkableStory; onChange?: () => void }) {
  const { t } = useTranslation();
  const total = entry.story.chapterIds?.length ?? 0;
  return (
    <View style={styles.head}>
      <StoryCover story={coverOf(toFeedStory(entry.story))} radius={Radius.sm} showChapterBadge={false} style={styles.cover} />
      <View style={styles.headCopy}>
        <Text variant="storyTitle" numberOfLines={1}>{entry.story.title}</Text>
        <Text variant="caption" tone="textSecondary">{entry.own
            ? t('feed.compose.chapterPicker.own', { count: total })
            : t('feed.compose.chapterPicker.progress', { read: Math.min(entry.reached, total), total })}</Text>
      </View>
      {onChange ? <Button label={t('feed.compose.chapterPicker.change')} variant="ghost" size="sm" onPress={onChange} /> : null}
    </View>
  );
}

/** "Bölüme bağla": hikâye → okuduğun bölümlerden biri → spoiler → bağla. */
export function ChapterLinkSheet({ visible, preferredStoryId, onLink, onClose }: {
  visible: boolean; preferredStoryId: string | null; onLink: (link: DraftChapterLink) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const stories = useLinkableStories();
  const [storyId, setStoryId] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const [spoiler, setSpoiler] = useState(true);

  const entry = stories.find(s => s.story.id === (storyId ?? preferredStoryId)) ?? stories[0];
  const options = entry ? chapterOptions(entry) : [];
  const open = options.filter(option => !option.locked);
  const selected = open.find(option => option.id === chapterId) ?? open[open.length - 1];

  const renderChapter = useCallback(
    ({ item }: { item: ChapterOption }) => <ChapterOptionRow option={item} selected={item.id === selected?.id} onSelect={setChapterId} />,
    [selected?.id],
  );
  const renderStory = useCallback(({ item }: { item: LinkableStory }) => (
    <StoryRow story={item.story} onPress={() => { setStoryId(item.story.id); setChapterId(null); setChoosing(false); }} />
  ), []);
  const link = () => {
    if (!entry || !selected) return;
    onLink({ storyId: entry.story.id, storyTitle: entry.story.title, chapterId: selected.id, chapterNumber: selected.number, spoiler, theory: false });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t(choosing ? 'feed.compose.storyPicker.title' : 'feed.compose.chapterPicker.title')}>
      {!entry ? (
        <Text tone="textSecondary" style={styles.empty}>{t('feed.compose.chapterPicker.empty')}</Text>
      ) : choosing ? (
        <FlatList
          data={stories}
          keyExtractor={s => s.story.id}
          renderItem={renderStory}
          style={styles.stories}
        />
      ) : (
        <>
          <StoryHead entry={entry} onChange={stories.length > 1 ? () => setChoosing(true) : undefined} />
          <Text variant="overline" tone="textSecondary" style={styles.question}>{t('feed.compose.chapterPicker.question')}</Text>
          <FlatList
            key={entry.story.id}
            data={options}
            keyExtractor={option => option.id}
            renderItem={renderChapter}
            extraData={selected?.id}
            getItemLayout={(_, index) => ({ length: CHAPTER_ROW_HEIGHT, offset: CHAPTER_ROW_HEIGHT * index, index })}
            initialScrollIndex={Math.max(0, Math.min((selected?.number ?? 1) - 3, options.length - VISIBLE_ROWS))}
            style={[styles.chapters, { borderTopColor: colors.border }]}
          />
          <View style={styles.footer}>
            <LinkToggle
              icon="eye-off-outline"
              title={t('feed.compose.spoiler')}
              note={t('feed.compose.chapterPicker.spoilerNote')}
              value={spoiler}
              onChange={setSpoiler}
            />
            <Button
              label={t('feed.compose.chapterPicker.link', { number: selected?.number ?? 0 })}
              size="lg"
              fullWidth
              disabled={!selected}
              onPress={link}
            />
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs },
  cover: { width: 40, height: 60 },
  headCopy: { flex: 1, minWidth: 0, gap: 2 },
  question: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, paddingBottom: Spacing.sm },
  chapters: { maxHeight: CHAPTER_ROW_HEIGHT * VISIBLE_ROWS, borderTopWidth: StyleSheet.hairlineWidth },
  footer: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.sm },
  stories: { maxHeight: 460 },
  empty: { paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.xl },
});
