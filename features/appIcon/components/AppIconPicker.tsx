import { PageHeader, Screen, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useAppIconChoices } from '../hooks/useAppIconChoices';
import { chooseAppIcon } from '../services/appIconService';
import { AppIconTile } from './AppIconTile';

/**
 * "Uygulama ikonu" sayfası: Normal + sezon ikonları, ikişer sütun. Ana Sayfa
 * kartı ve Ayarlar satırı buraya açılır. Seçim anında uygulanır (iOS sistem
 * uyarısı); Android'de uygulamadan çıkınca değişir.
 */
export function AppIconPicker() {
  const router = useRouter();
  const { t } = useTranslation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { choices, current, pending } = useAppIconChoices();

  const source = from === 'prompt' ? 'prompt' : 'settings';
  const select = useCallback((id: string) => {
    void chooseAppIcon(id, source).then(ok => {
      if (!ok) Alert.alert(t('common.error'), t('appIcon.error'));
    });
  }, [source, t]);

  const rows: string[][] = [];
  for (let i = 0; i < choices.length; i += 2) rows.push(choices.slice(i, i + 2));

  return (
    <Screen>
      <PageHeader title={t('appIcon.settings.title')} onBack={router.back} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="body" tone="textSecondary">{t('appIcon.picker.sub')}</Text>
        {rows.map(row => (
          <View key={row.join()} style={styles.row}>
            {row.map(id => (
              <AppIconTile key={id} id={id} label={t(`appIcon.option.${id}`)} selected={current === id} onSelect={select} />
            ))}
            {row.length === 1 ? <View style={styles.spacer} /> : null}
          </View>
        ))}
        {Platform.OS === 'android' && pending ? (
          <Text variant="caption" tone="textSecondary">{t('appIcon.androidPending')}</Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.lg, gap: Spacing.lg },
  row: { flexDirection: 'row', gap: Spacing.md },
  spacer: { flex: 1 },
});
