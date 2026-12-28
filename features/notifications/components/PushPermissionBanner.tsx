import { Button, Callout, IconButton, ListRow, Text } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { usePushBanner } from '../hooks/usePushBanner';
import { pushPromptStyles as styles } from '../styles/pushPromptStyles';
import type { BannerPlace } from '../utils/pushPermissionRules';

/**
 * İzni kapalı kullanıcıya hatırlatma. Hiç sorulmamışsa (`askable`) "Bildirimler
 * kapalı" şeridi sistem penceresini açar; Ayarlar'da kapalıysa (`blocked`)
 * yalnız bildirimler ekranında kapatılabilen tek bir "Ayarlardan aç" satırı.
 */
export function PushPermissionBanner({ place }: { place: BannerPlace }) {
  const { t } = useTranslation();
  const push = usePushBanner(place);

  if (push.settingsRow) {
    return (
      <ListRow
        icon="notifications-off-outline"
        title={t('pushPrompt.settingsRowTitle')}
        subtitle={t('pushPrompt.settingsRowBody')}
        onPress={push.openSettings}
        showChevron={false}
        right={(
          <IconButton
            icon="close"
            size={32}
            iconSize={16}
            glass={false}
            onPress={push.hideSettingsRow}
            accessibilityLabel={t('pushPrompt.later')}
          />
        )}
        style={styles.settingsRow}
      />
    );
  }
  if (!push.banner) return null;

  return (
    <Callout tone="info" icon="notifications-outline" title={t('pushPrompt.bannerTitle')} style={styles.banner}>
      <Text variant="caption" tone="textSecondary">{t('pushPrompt.bannerBody')}</Text>
      <View style={styles.bannerActions}>
        <Button label={t('pushPrompt.enable')} variant="secondary" size="sm" onPress={push.enable} />
        {push.snooze ? (
          <Button label={t('pushPrompt.later')} variant="ghost" size="sm" onPress={push.snooze} />
        ) : null}
      </View>
    </Callout>
  );
}
