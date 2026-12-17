import { Button, Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { AttachmentCover } from '@/features/feed/components/cards/AttachmentCover';
import type { FeedStory, Post } from '@/features/feed/types';
import { LiveReadersBadge } from '@/features/presence/components/LiveReadersBadge';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { RoomView } from '../types';
import { premiereRoomHref } from '../utils/routes';

type Props = { story: FeedStory; chapter: NonNullable<Post['chapter']>; view: RoomView };

/**
 * "Prömiyer başladı" olay kartının bölüm kutusu (Tur 1 · 12D): yeşil künye,
 * bölüm adı, "bitirenler prömiyer sohbetine katılır", şu an okuyor ve Oku.
 * Kutuya dokunmak odaya gider (bitirmeyen kilitli görünümü görür).
 */
export function PremiereEventCard({ story, chapter, view }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const number = chapter.number ?? 0;
  const label = { storyId: story.id, storyTitle: story.title, chapterNumber: number, chapterTitle: chapter.title };
  const read = () => router.push(`/story/${story.id}?chapter=${Math.max(0, number - 1)}` as never);
  const room = () => router.push(premiereRoomHref(view.chapterId, label, 'feed'));

  return (
    <Pressable
      onPress={room}
      accessibilityRole="button"
      accessibilityLabel={t('premiere.event.open')}
      style={({ pressed }) => [styles.box, {
        borderColor: colors.border, borderWidth: borders.thin, backgroundColor: colors.surface,
        opacity: pressed ? Motion.pressOpacity : 1,
      }]}
    >
      <View style={styles.top}>
        <AttachmentCover story={story} large />
        <View style={styles.copy}>
          <View style={styles.head}>
            <View style={[styles.dot, { backgroundColor: colors.success }]} />
            <Text variant="overline" color={colors.success}>{t('premiere.event.started')}</Text>
          </View>
          <Text variant="storyTitle" numberOfLines={2}>
            {chapter.title ? t('feed.chapterTitle', { number, title: chapter.title }) : t('feed.chapterNumber', { number })}
          </Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={2}>
            {t('premiere.event.hint', { story: story.title })}
          </Text>
        </View>
      </View>
      <View style={styles.foot}>
        <View style={styles.flex}><LiveReadersBadge storyId={story.id} /></View>
        <Button label={t('feed.read')} icon="book-outline" size="sm" onPress={read} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { padding: Spacing.md, borderRadius: Radius.lg, gap: Spacing.md },
  top: { flexDirection: 'row', gap: Spacing.md },
  copy: { flex: 1, minWidth: 0, gap: Spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
});
