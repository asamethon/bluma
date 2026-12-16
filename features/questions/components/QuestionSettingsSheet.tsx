import { Sheet, Switch, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { questionActions } from '../services/questionActions';
import type { SettingsPatch } from '../types';

type Key = keyof SettingsPatch;
const ROWS: { key: Key; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'enabled', icon: 'chatbubble-ellipses-outline' },
  { key: 'allowAnonymous', icon: 'eye-off-outline' },
  { key: 'followersOnly', icon: 'people-outline' },
];

/** Soru kutusu ayarları (Gelen sorular › dişli): kutu, anonim izni (varsayılan kapalı), yalnız takipçiler. */
export function QuestionSettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const settings = useAppSelector(state => state.questions.settings);
  const toggle = (key: Key, value: boolean) => {
    void questionActions.saveSettings({ [key]: value }).then(ok => {
      if (!ok) Alert.alert(t('common.error'), t('questions.settings.failed'));
    });
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('questions.settings.title')}>
      <View style={styles.body}>
        {!settings ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : ROWS.map(row => (
          <View key={row.key} style={styles.row}>
            <Ionicons name={row.icon} size={18} color={colors.textSecondary} />
            <View style={styles.copy}>
              <Text variant="bodyStrong">{t(`questions.settings.${row.key}`)}</Text>
              <Text variant="caption" tone="textSecondary">{t(`questions.settings.${row.key}Hint`)}</Text>
            </View>
            <Switch
              checked={settings[row.key]}
              disabled={row.key !== 'enabled' && !settings.enabled}
              onChange={value => toggle(row.key, value)}
            />
          </View>
        ))}
        <Text variant="caption" tone="textSecondary" style={styles.note}>{t('questions.settings.note')}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingBottom: Spacing.lg, gap: Spacing.lg },
  loading: { paddingVertical: Spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  copy: { flex: 1 },
  note: { marginTop: Spacing.xs },
});
