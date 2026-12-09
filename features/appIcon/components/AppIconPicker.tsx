import { PageHeader, Screen, Text } from '@/components/ui';
import { ChoiceTile } from '@/components/ui/ChoiceTile';
import { Radius, Spacing } from '@/constants/theme';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useAppIconChoices } from '../hooks/useAppIconChoices';
import { ICON_PREVIEWS } from '../previews';
import { chooseAppIcon } from '../services/appIconService';

/**
 * "Uygulama ikonu" sayfası: Normal + sezon ikonları, kitteki ChoiceTile ile
 * ikişer sütun. Ana Sayfa şeridi ve Ayarlar satırı buraya açılır. Seçim anında
 * uygulanır (iOS sistem uyarısı); Android'de uygulamadan çıkınca değişir.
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

  return (
    <Screen>
      <PageHeader title={t('appIcon.settings.title')} onBack={router.back} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="body" tone="textSecondary">{t('appIcon.picker.sub')}</Text>
        <View style={styles.grid}>
          {choices.map(id => (
            <ChoiceTile
              key={id}
              label={t(`appIcon.option.${id}`)}
              selected={current === id}
              onPress={() => select(id)}
              media={<Image source={ICON_PREVIEWS[id]} style={styles.preview} contentFit="cover" />}
            />
          ))}
        </View>
        {Platform.OS === 'android' && pending ? (
          <Text variant="caption" tone="textSecondary">{t('appIcon.androidPending')}</Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.lg, gap: Spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  preview: { width: 64, height: 64, borderRadius: Radius.md },
});
