import { Badge, Text } from '@/components/ui';
import { Fonts, Motion, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { StudioChapterRowModel } from '../../utils/studioChapterRows';

type Props = { row: StudioChapterRowModel; onPress: () => void; children?: React.ReactNode; right?: React.ReactNode };

/** Stüdyo bölüm satırı: numara, başlık, durum rozeti + ölçü; planlı satır ek satırını ve menüsünü `children`/`right` ile verir. */
export const StudioChapterRow = memo(function StudioChapterRow({ row, onPress, children, right }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const words = row.words ?? 0;
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [styles.row, { opacity: pressed ? Motion.pressOpacity : 1 }]}>
      <Text style={[styles.num, { color: colors.textLight }]}>{row.number}</Text>
      <View style={styles.copy}>
        <Text variant="bodyStrong" numberOfLines={1}>{row.title || t('story.chapterN', { number: row.number })}</Text>
        {children ?? (
          <View style={styles.meta}>
            <Badge label={t(row.status === 'published' ? 'storyStatus.published' : 'storyStatus.draft')}
              tone={row.status === 'published' ? 'success' : 'neutral'} />
            <Text variant="caption" tone="textLight">
              {t('studio.wordCount', { count: words, formatted: words.toLocaleString(i18n.language) })}
            </Text>
          </View>
        )}
      </View>
      {right ?? <Ionicons name="chevron-forward" size={16} color={colors.textLight} />}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  num: { width: 22, fontFamily: Fonts.mono, fontSize: 12, lineHeight: 16 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
});
