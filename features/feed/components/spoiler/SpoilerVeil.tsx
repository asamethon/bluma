import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

type Props = {
  storyId: string;
  storyTitle: string | null;
  chapterNumber: number;
  reached: number;
  /** Metin: "Bu teori …" / "Bu gönderi …". */
  theory: boolean;
  onReveal: () => void;
};

/**
 * SpoilerVeil, düz örtü (A, iki platform): künye + açıklama + iki aksiyon;
 * bulanıklık yok. "Bölümü oku" okuru kaldığı bölüme götürür.
 */
export function SpoilerVeil({ storyId, storyTitle, chapterNumber, reached, theory, onReveal }: Props) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const where = reached > 0 ? t('feed.spoiler.youAre', { number: reached }) : t('feed.spoiler.notStarted');
  const read = () => router.push(`/story/${storyId}?chapter=${Math.max(0, reached - 1)}` as never);

  return (
    <View style={[styles.root, { backgroundColor: colors.surfaceVariant, borderColor: colors.border, borderWidth: borders.hair }]}>
      <View style={styles.head}>
        <Ionicons name="eye-off-outline" size={20} color={colors.textSecondary} />
        <Text variant="bodyStrong" style={styles.title} numberOfLines={1}>
          {t('feed.spoiler.after', { story: storyTitle ?? '', number: chapterNumber })}
        </Text>
      </View>
      <Text variant="body" tone="textSecondary">
        {t(theory ? 'feed.spoiler.theoryNote' : 'feed.spoiler.postNote', { number: chapterNumber })} {where}
      </Text>
      <View style={styles.actions}>
        <Button label={t('feed.spoiler.read')} icon="book-outline" size="sm" onPress={read} />
        <Text variant="bodyStrong" color={colors.primaryDark} onPress={onReveal} accessibilityRole="button" suppressHighlighting>
          {t('feed.spoiler.reveal')}
        </Text>
      </View>
    </View>
  );
}

/** "Yine de göster" sonrası (C): künye kalır, tek dokunuşla geri örtülür. */
export function SpoilerShown({ onHide }: { onHide: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.shown}>
      <Ionicons name="eye-outline" size={14} color={colors.textSecondary} />
      <Text variant="caption" tone="textSecondary">
        {t('feed.spoiler.shown')}{' · '}
        <Text variant="caption" color={colors.primaryDark} onPress={onHide} accessibilityRole="button">{t('feed.spoiler.hide')}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm, marginTop: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  title: { flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xl, marginTop: Spacing.xs },
  shown: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.xs },
});
