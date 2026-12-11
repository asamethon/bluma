import { CountBadge, Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';

/** Araç çubuğunun sağında tek "Ekler" hapı; sayaç dolu ek sayısı (0-3). */
export function AttachmentsPill({ a }: { a: ChapterAttachmentsModel }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  if (!a.visible) return null;
  const label = t('studio.attachments.pill');
  return (
    <Pressable
      onPress={() => a.open('menu')}
      accessibilityRole="button"
      accessibilityLabel={a.count ? `${label}, ${a.count}` : label}
      style={({ pressed }) => [
        styles.pill,
        { borderColor: colors.borderStrong, borderWidth: borders.thin, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Ionicons name="attach" size={16} color={colors.primary} />
      <Text variant="label" color={colors.primary}>{label}</Text>
      {a.count > 0 ? (
        <View style={styles.badge}>
          <CountBadge count={a.count} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    marginLeft: 'auto',
    height: 38,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badge: { position: 'absolute', top: -7, right: -7 },
});
