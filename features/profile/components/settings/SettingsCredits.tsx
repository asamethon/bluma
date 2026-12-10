import { Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { openGooglePrivacy, openYouTubeTerms } from '@/utils/legal';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/**
 * Ayarlar › Hakkında'nın altındaki atıflar (karar §10-16/17): iTunes atfı,
 * YouTube Hizmet Şartları + Google Gizlilik Politikası, marka sahipleri.
 */
export const SettingsCredits = memo(function SettingsCredits() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      <Text variant="caption" tone="textLight">{t('reader.itunesCredit')}</Text>
      <Text variant="caption" tone="textLight">
        {t('settings.youtubeCredit')}{' '}
        <Text variant="caption" color={colors.primary} accessibilityRole="link" suppressHighlighting onPress={openYouTubeTerms}>
          {t('reader.youtubeTerms')}
        </Text>
        {' · '}
        <Text variant="caption" color={colors.primary} accessibilityRole="link" suppressHighlighting onPress={openGooglePrivacy}>
          {t('legal.googlePrivacy')}
        </Text>
      </Text>
      <Text variant="caption" tone="textLight">{t('settings.trademarks')}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  box: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md, gap: Spacing.sm },
});
