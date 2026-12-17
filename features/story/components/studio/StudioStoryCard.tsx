import { Badge, Divider, MenuButton, Text } from '@/components/ui';
import { categoryLabel, Motion, Spacing, useTheme } from '@/constants/theme';
import { useFlag } from '@/features/flags/hooks/useFlag';
import { useLoyalEnabled } from '@/features/loyal/hooks/useLoyalEnabled';
import { authorStatsHref } from '@/features/loyal/utils/routes';
import { useAppSelector } from '@/store/hooks';
import { Story } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { splitChapters } from '../../utils/chapterContent';
import { formatRelativeTime } from '../../utils/time';
import { StudioChapters } from './StudioChapters';
import { CoverThumb } from './CoverThumb';

type Props = {
  story: Story;
  expanded: boolean;
  onToggle: () => void;
  onOpenChapter: (index: number) => void;
  onAddChapter: () => void;
  onEditInfo: () => void;
  onLaunch: () => void;
  onDelete: () => void;
};

/**
 * Stüdyo satırı. Kart kutusu yok: içerik ekran kenar boşluğuyla hizalı akar,
 * hikâyeler hairline ayraçla ayrılır. Bölümler açıldığında kapak sütununun
 * hizasına girintilenir.
 */
function StudioStoryCardBase({
  story, expanded, onToggle, onOpenChapter, onAddChapter, onEditInfo, onLaunch, onDelete,
}: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  // "1 planlı": hikâye dokümanındaki `nextChapter` (ayrı dinleyici açılmaz).
  const planned = useFlag('scheduledPublish') && !!story.nextChapter;
  // Yazar istatistikleri (PR 4.11): yayındaki hikâyede, Sadık Okur açıkken.
  const stats = useLoyalEnabled() && story.isPublished;
  const router = useRouter();
  const draft = useAppSelector(state => state.storyDraft.ownerId === state.auth.user?.id
    && state.auth.user?.id === story.authorId ? state.storyDraft.summaries[story.id] : undefined);
  const chapters = React.useMemo(
    () => draft ? draft.chapterTitles.map((title, index) => ({ id: String(index), title, content: '' }))
      : splitChapters(story.content, story.chapterTitles),
    [draft, story.content, story.chapterTitles],
  );

  return (
    <View>
      <View style={styles.head}>
        <CoverThumb coverImage={story.coverImage} category={story.category} />
        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <Text variant="subheading" style={styles.title} numberOfLines={2}>
              {story.title || t('studio.untitled')}
            </Text>
            <MenuButton
              size={32}
              iconSize={18}
              color={colors.textLight}
              title={story.title || t('studio.untitled')}
              accessibilityLabel={t('common.more')}
              dismissKeyboardOnOpen
              items={[
                { id: 'info', label: t('studio.editStoryInfo'), symbol: 'square.and.pencil', onPress: onEditInfo },
                ...(story.isPublished
                  ? [{ id: 'launch', label: t('launch.makeLaunch'), symbol: 'megaphone', onPress: onLaunch }]
                  : []),
                ...(stats
                  ? [{ id: 'stats', label: t('loyal.stats.title'), symbol: 'chart.bar', onPress: () => router.push(authorStatsHref(story.id)) }]
                  : []),
                { id: 'delete', label: t('studio.deleteStoryTitle'), symbol: 'trash', destructive: true, onPress: onDelete },
              ]}
            />
          </View>
          <Text variant="caption" tone="textLight" numberOfLines={1}>
            {categoryLabel(story.category)} · {formatRelativeTime(story.updatedAt)}
          </Text>
          <View style={styles.metaRow}>
            <Badge
              label={story.isPublished ? t('storyStatus.published') : t('storyStatus.draft')}
              tone={story.isPublished ? 'success' : 'neutral'}
            />
            {planned ? <Badge icon="calendar-outline" tone="primary" label={t('studio.schedule.storyBadge', { count: 1 })} /> : null}
            <Text variant="caption" tone="textLight">
              {t('studio.chapterCount', { count: chapters.length + (planned ? 1 : 0) })}
            </Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [styles.toggle, { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Text variant="label" tone="textSecondary">
          {expanded ? t('studio.hideChapters') : t('studio.showChapters')}
        </Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={colors.textSecondary} />
      </Pressable>

      {expanded && (
        <View style={styles.chapters}>
          <StudioChapters story={story} chapters={chapters} counts={draft?.chapterWordCounts
            ?? (story.chaptersInSubcollection ? story.chapterWordCounts : undefined)}
            onOpen={onOpenChapter} onAdd={onAddChapter} />
        </View>
      )}

      <Divider style={styles.divider} />
    </View>
  );
}

export const StudioStoryCard = React.memo(StudioStoryCardBase);

// Kapak (46) + boşluk (12): bölümler künyenin hizasına girintilenir.
const CHAPTER_INSET = 46 + Spacing.md;

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: Spacing.md, paddingTop: Spacing.lg, alignItems: 'flex-start' },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  title: { flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: 2, flexWrap: 'wrap' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.md,
    marginLeft: CHAPTER_INSET,
  },
  chapters: { marginLeft: CHAPTER_INSET, paddingBottom: Spacing.sm },
  divider: { marginTop: Spacing.sm },
});
