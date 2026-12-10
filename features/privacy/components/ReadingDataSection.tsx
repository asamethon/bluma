import { SettingsGroup, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { openGooglePrivacy, openPrivacyPolicy, openYouTubeTerms } from '@/utils/legal';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

type Item = { key: string; icon: keyof typeof Ionicons.glyphMap };

/** v4 ile gelen okuyucu özelliklerinin işlediği veriler (Faz 3 planı §9). */
const ITEMS: Item[] = [
  { key: 'liveReaders', icon: 'eye-outline' },
  { key: 'paragraphComments', icon: 'chatbox-ellipses-outline' },
  { key: 'youtube', icon: 'logo-youtube' },
  { key: 'music', icon: 'musical-notes-outline' },
  { key: 'reminders', icon: 'notifications-outline' },
  { key: 'feed', icon: 'server-outline' },
];

/**
 * Gizlilik ekranında "Okurken işlenen veriler": ayar değil, açıklama. Uzun
 * metnin tamamı Gizlilik Politikası'nda; burada her özelliğin kısa, dürüst özeti.
 */
export function ReadingDataSection() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const link = (label: string, onPress: () => void) => (
    <Text variant="caption" color={colors.primary} accessibilityRole="link" suppressHighlighting onPress={onPress}>
      {label}
    </Text>
  );

  return (
    <SettingsGroup title={t('privacy.readingData.title')} description={t('privacy.readingData.intro')} style={styles.group}>
      {ITEMS.map(item => (
        <View key={item.key} style={[styles.item, { borderBottomColor: colors.border }]}>
          <Ionicons name={item.icon} size={20} color={colors.primary} style={styles.icon} />
          <View style={styles.copy}>
            <Text variant="bodyStrong">{t(`privacy.readingData.${item.key}.title`)}</Text>
            <Text variant="caption" tone="textSecondary">{t(`privacy.readingData.${item.key}.body`)}</Text>
            {item.key === 'youtube' ? (
              <Text variant="caption" tone="textSecondary">
                {link(t('reader.youtubeTerms'), openYouTubeTerms)}
                {' · '}
                {link(t('legal.googlePrivacy'), openGooglePrivacy)}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
      <View style={styles.footer}>{link(t('privacy.readingData.fullPolicy'), openPrivacyPolicy)}</View>
    </SettingsGroup>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: Spacing.xl },
  item: {
    flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: { marginTop: 2 },
  copy: { flex: 1, minWidth: 0, gap: Spacing.xxs },
  footer: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
});
