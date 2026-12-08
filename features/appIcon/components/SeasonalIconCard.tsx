import { Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSeasonalIconPrompt } from '../hooks/useSeasonalIconPrompt';
import { ICON_PREVIEWS } from '../previews';
import { useAppSelector } from '@/store/hooks';

/**
 * Ana Sayfa "Yılbaşı ikonunu seç" kartı: düz yüzey, ince çizgi (DESIGN.md).
 * Sezon başına bir kez görünür; "Seç" seçici sayfasını açar.
 */
export function SeasonalIconCard() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const prompt = useSeasonalIconPrompt();
  const icons = useAppSelector(s => s.appIcon.season?.icons);
  if (!prompt.visible || !icons) return null;

  return (
    <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <View style={styles.previews} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {icons.map(id => (
          <Image key={id} source={ICON_PREVIEWS[id]} style={styles.preview} contentFit="cover" />
        ))}
      </View>
      <Text variant="heading">{t('appIcon.prompt.title')}</Text>
      <Text variant="body" tone="textSecondary">{t('appIcon.prompt.body')}</Text>
      <View style={styles.actions}>
        <Button label={t('appIcon.prompt.accept')} size="sm" onPress={prompt.accept} />
        <Button label={t('appIcon.prompt.dismiss')} size="sm" variant="ghost" onPress={prompt.dismiss} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.screenX, marginTop: Spacing.xxl, padding: Spacing.lg,
    borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, gap: Spacing.xs,
  },
  previews: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  preview: { width: 44, height: 44, borderRadius: 10 },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
});
