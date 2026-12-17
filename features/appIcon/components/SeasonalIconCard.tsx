import { Button, Callout, Text } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSeasonalIconPrompt } from '../hooks/useSeasonalIconPrompt';
import { ICON_PREVIEWS } from '../previews';

/**
 * Ana Sayfa "Yılbaşı ikonunu seç" şeridi. Ana Sayfa'daki öteki tanıtım şeridiyle
 * (PushPermissionBanner) aynı dil: Callout + ikincil buton + "Şimdi değil".
 * Sezon başına bir kez; "Seç" seçici sayfasını açar.
 */
export function SeasonalIconCard() {
  const { t } = useTranslation();
  const prompt = useSeasonalIconPrompt();
  const icons = useAppSelector(s => s.appIcon.season?.icons);
  if (!prompt.visible || !icons) return null;

  return (
    <Callout tone="info" icon="snow-outline" title={t('appIcon.prompt.title')} style={styles.banner}>
      <Text variant="caption" tone="textSecondary">{t('appIcon.prompt.body')}</Text>
      <View style={styles.previews} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {icons.map(id => (
          <Image key={id} source={ICON_PREVIEWS[id]} style={styles.preview} contentFit="cover" />
        ))}
      </View>
      <View style={styles.actions}>
        <Button label={t('appIcon.prompt.accept')} variant="secondary" size="sm" onPress={prompt.accept} />
        <Button label={t('appIcon.prompt.dismiss')} variant="ghost" size="sm" onPress={prompt.dismiss} />
      </View>
    </Callout>
  );
}

const styles = StyleSheet.create({
  banner: { marginHorizontal: Spacing.screenX, marginTop: Spacing.md, marginBottom: Spacing.md },
  previews: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  preview: { width: 40, height: 40, borderRadius: Radius.sm },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
});
