import { Button, Text } from '@/components/ui';
import { LiveReadersBadge } from '@/features/presence/components/LiveReadersBadge';
import { alpha, categoryColor, Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useStoryMeta } from '../../hooks/useStoryMeta';
import { trackFeedStoryOpen } from '../../services/feedEvents';
import type { FeedStory, Post } from '../../types';
import { chapterMinutes } from '../../utils/feedFormat';
import { AttachmentCover } from './AttachmentCover';

type Props = {
  story: FeedStory;
  /** Yeni bölüm olayında bölüm kutusu. */
  chapter?: Post['chapter'];
  /** Olay kartlarında "Oku" düğmesi. */
  withRead?: boolean;
  /** Oluşturma ekranında: kart gezinmez, köşede × ile kaldırılır. */
  onRemove?: () => void;
};

/** Gönderiye iliştirilmiş hikâye (03) ya da olay kartının hikâye/bölüm kutusu (11a-c). */
export function StoryAttachment({ story, chapter, withRead, onRemove }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const meta = useStoryMeta(story);
  const open = () => {
    trackFeedStoryOpen(story.id, withRead ? 'event' : 'attachment');
    router.push(`/story/${story.id}/preview`);
  };
  const accent = categoryColor(story.category ?? undefined, colors.primary);
  const genre = story.category ? t(`genres.${story.category}`, story.category) : null;
  const isChapter = !!chapter?.number;
  const frame = { borderColor: colors.border, borderWidth: borders.thin, backgroundColor: colors.surface };

  return (
    <Pressable
      onPress={onRemove ? undefined : open}
      disabled={!!onRemove}
      accessibilityRole={onRemove ? undefined : 'button'}
      accessibilityLabel={story.title}
      style={({ pressed }) => [isChapter ? styles.chapterBox : styles.box, frame, { opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <AttachmentCover story={story} large={isChapter} />
      {isChapter && chapter ? (
        <View style={styles.chapterCopy}>
          <Text variant="overline" color={accent} numberOfLines={1}>
            {[genre, story.title].filter(Boolean).join(' · ')}
          </Text>
          <Text variant="storyTitle" numberOfLines={2} style={styles.chapterTitle}>
            {chapter.title
              ? t('feed.chapterTitle', { number: chapter.number, title: chapter.title })
              : t('feed.chapterNumber', { number: chapter.number })}
          </Text>
          <Text variant="caption" tone="textSecondary">{t('feed.readingMinutes', { count: chapterMinutes(story) })}</Text>
          {withRead ? <LiveReadersBadge storyId={story.id} /> : null}
          <View style={styles.flex} />
          <Button label={t('feed.read')} size="sm" onPress={open} style={styles.chapterRead} />
        </View>
      ) : (
        <>
          <View style={styles.copy}>
            <View style={styles.labels}>
              {genre ? <Text variant="overline" color={accent} numberOfLines={1}>{genre}</Text> : null}
              {story.isAdult ? (
                <View style={[styles.adult, { backgroundColor: alpha(colors.error, 0.12) }]}>
                  <Text variant="labelSm" tone="error">+18</Text>
                </View>
              ) : null}
            </View>
            <Text variant="storyTitle" numberOfLines={2} style={styles.title}>{story.title}</Text>
            <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.title}>
              {story.author.username ? `@${story.author.username}` : story.author.displayName}
            </Text>
            <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.meta}>{meta}</Text>
            {withRead ? <LiveReadersBadge storyId={story.id} /> : null}
          </View>
          {withRead ? <Button label={t('feed.read')} size="sm" onPress={open} /> : null}
          {onRemove ? (
            <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('feed.compose.removeStory')} style={styles.remove}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: 10, borderRadius: Radius.md },
  chapterBox: { flexDirection: 'row', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg },
  copy: { flex: 1, minWidth: 0 },
  labels: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  adult: { height: 22, paddingHorizontal: 7, borderRadius: Radius.xs, justifyContent: 'center' },
  title: { marginTop: 2 },
  meta: { marginTop: Spacing.xs },
  chapterCopy: { flex: 1, minWidth: 0 },
  chapterTitle: { marginTop: Spacing.xs },
  flex: { flex: 1 },
  chapterRead: { alignSelf: 'flex-end', marginTop: Spacing.sm },
  remove: { alignSelf: 'flex-start', padding: 2 },
});
