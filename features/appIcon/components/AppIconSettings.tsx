import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { SettingsRow } from '@/features/profile/components/settings/SettingsRow';
import { SettingsSection } from '@/features/profile/components/settings/SettingsSection';
import { useRouter } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppIconChoices } from '../hooks/useAppIconChoices';

/** Ayarlar → Görünüm → "Uygulama ikonu". Sezon dışında (ve normal ikondaysan) hiç çizilmez. */
export const AppIconSettings = memo(function AppIconSettings() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { choices, current } = useAppIconChoices();
  if (choices.length === 0) return null;

  return (
    <SettingsSection title={t('appIcon.settings.section')}>
      <SettingsRow
        icon="apps-outline"
        label={t('appIcon.settings.title')}
        color={colors.primary}
        noBorder
        onPress={() => router.push('/app-icon')}
        right={<Text variant="label" tone="textLight">{t(`appIcon.option.${current}`)}</Text>}
      />
    </SettingsSection>
  );
});
