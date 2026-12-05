import { Switch, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DraftChapterLink } from '../../utils/composeDraft';

/** Simge + başlık/not + anahtar satırı (bölüm bağlama ayarları). */
export function LinkToggle({ icon, title, note, value, onChange }: {
  icon: keyof typeof Ionicons.glyphMap; title: string; note: string; value: boolean; onChange: (next: boolean) => void;
}) {
  const { colors, borders } = useTheme();
  return (
    <View style={[styles.toggle, { borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
      <Ionicons name={icon} size={22} color={colors.textSecondary} />
      <View style={styles.copy}>
        <Text variant="subheading">{title}</Text>
        <Text variant="label" tone="textSecondary">{note}</Text>
      </View>
      <Switch checked={value} onChange={onChange} />
    </View>
  );
}

/** Bölüm çipi (× ile kaldırılır) ve altında spoiler / teori anahtarları. */
export function ChapterLinkFields({ link, onRemove, onSpoiler, onTheory }: {
  link: DraftChapterLink; onRemove: () => void; onSpoiler: (next: boolean) => void; onTheory: (next: boolean) => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <View style={[styles.chip, { backgroundColor: colors.surfaceVariant }]}>
        <Ionicons name="book-outline" size={17} color={colors.textSecondary} />
        <Text variant="bodyStrong" numberOfLines={1} style={styles.chipLabel}>
          {t('feed.chapterLink', { story: link.storyTitle, number: link.chapterNumber })}
        </Text>
        <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('feed.compose.removeChapter')}>
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
      <LinkToggle
        icon="eye-off-outline"
        title={t('feed.compose.spoiler')}
        note={t('feed.compose.spoilerNote', { number: link.chapterNumber })}
        value={link.spoiler}
        onChange={onSpoiler}
      />
      <LinkToggle
        icon="bulb-outline"
        title={t('feed.compose.theory')}
        note={t('feed.compose.theoryNote', { story: link.storyTitle })}
        value={link.theory}
        onChange={onTheory}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: Spacing.md },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, alignSelf: 'flex-start', maxWidth: '100%',
    height: 32, paddingHorizontal: 11, borderRadius: Radius.md, marginBottom: Spacing.sm,
  },
  chipLabel: { flexShrink: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingVertical: 14 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
});
