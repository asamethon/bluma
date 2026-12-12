import { Badge, IconButton, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import type { ScheduledSummary } from '@/store/slices/authorScheduleSlice';
import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useScheduleCopy } from '../../hooks/useScheduleCopy';
import { openScheduleMenu } from '../../services/scheduleMenu';
import type { StudioChapterRowModel } from '../../utils/studioChapterRows';
import { StudioChapterRow } from './StudioChapterRow';

/** Bekleyen sayısı bu eşiğin altındaysa yazılmaz (Faz 3 `next-chapter` ucu da 3 altını vermez). */
const WAITING_MIN = 3;

type Props = {
  row: StudioChapterRowModel;
  storyId: string;
  scheduled: ScheduledSummary;
  waiting: number | null;
  onOpen: (editorIndex: number) => void;
};

/**
 * ScheduledChapterRow (#48): "Planlandı · Cuma 21:00" rozeti, altında
 * "Prömiyer · 42 kişi bekliyor" (3 altında yalnız "Prömiyer"); "…" planlı bölüm menüsünü açar.
 */
export const ScheduledChapterRow = memo(function ScheduledChapterRow({ row, storyId, scheduled, waiting, onOpen }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const copy = useScheduleCopy();
  const open = useCallback(() => onOpen(row.editorIndex), [onOpen, row.editorIndex]);
  const menu = useCallback(() => openScheduleMenu(storyId, scheduled.chapterId), [scheduled.chapterId, storyId]);
  const counted = waiting !== null && waiting >= WAITING_MIN ? waiting : null;
  const line = scheduled.premiere
    ? counted === null ? t('studio.schedule.rowPremiere') : t('studio.schedule.rowPremiereWaiting', { count: counted })
    : counted === null ? null : t('reader.countdown.waiting', { count: counted });

  return (
    <StudioChapterRow row={row} onPress={open}
      right={<IconButton icon="ellipsis-horizontal" variant="sunk" size={32} iconSize={16}
        accessibilityLabel={t('studio.scheduleMenu.title')} onPress={menu} />}>
      <View style={styles.meta}>
        <Badge icon="calendar-outline" tone="primary" label={copy.badge(scheduled.publishAt)} />
      </View>
      {line ? (
        <View style={styles.meta}>
          {scheduled.premiere ? <Ionicons name="sparkles-outline" size={12} color={colors.textSecondary} /> : null}
          <Text variant="caption" tone="textSecondary">{line}</Text>
        </View>
      ) : null}
    </StudioChapterRow>
  );
});

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
});
