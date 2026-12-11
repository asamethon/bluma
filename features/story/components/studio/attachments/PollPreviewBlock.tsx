import { Text } from '@/components/ui';
import { Fonts, Radius, Spacing, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';

/**
 * Editörde bölüm sonu anketi: metnin altında kesikli çerçeveli, düzenlenemez
 * blok. Metne (`content`) yazılmaz; "Düzenle" PollEditor'ı açar.
 */
export function PollPreviewBlock({ a }: { a: ChapterAttachmentsModel }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  if (!a.visible || !a.poll) return null;
  return (
    <View style={[styles.block, { borderColor: colors.borderStrong, borderWidth: borders.thin, backgroundColor: colors.surfaceVariant }]}>
      <View style={styles.head}>
        <Text variant="overline" tone="primary" style={styles.flex}>{t('studio.attachments.poll.title')}</Text>
        <Pressable onPress={() => a.open('poll')} hitSlop={10} accessibilityRole="button">
          <Text variant="label" tone="primary">{t('studio.attachments.preview.edit')}</Text>
        </Pressable>
      </View>
      <Text variant="subheading" style={styles.question} numberOfLines={2}>{a.poll.question}</Text>
      {a.poll.options.map((option, index) => (
        <View key={index} style={[styles.option, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text variant="label" numberOfLines={1}>{option.label}</Text>
        </View>
      ))}
      <Text variant="caption" tone="textSecondary">{t('studio.attachments.preview.note')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderStyle: 'dashed', borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs + 2, marginBottom: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  question: { fontFamily: Fonts.serif },
  option: { borderRadius: Radius.sm, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.md, paddingVertical: 8 },
});
