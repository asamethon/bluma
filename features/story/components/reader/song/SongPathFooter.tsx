import { Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { SongPath } from '@/store/slices/preferencesSlice';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';
import { BrandBadge } from './BrandBadge';

type Props = { colors: ReaderColors; path: SongPath | null; trackId: number; onChange: () => void };

/**
 * Şarkı kartının alt satırı: seçili yol (marka rozeti + ne olacağı) ve
 * "Değiştir". Bluma içi oynatıcı istenmiş ama henüz yoksa (PR 3.7/3.8) bunu söyler.
 */
export function SongPathFooter({ colors, path, trackId, onChange }: Props) {
  const { t } = useTranslation();
  const pending = useAppSelector(state => (
    state.readerAudio.songRequest?.trackId === trackId ? state.readerAudio.songRequest.path : null
  ));
  if (!path) return null;

  return (
    <View style={styles.row}>
      <BrandBadge colors={colors} label={t(`reader.brandBadge.${path}`)} />
      <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
        {pending ? t('reader.songPlayerSoon') : t(`reader.songPathNote.${path}`)}
      </Text>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={onChange}>
        <Text variant="label" color={colors.onAccentSoft}>{t('reader.songPathChange')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.sm },
  flex: { flex: 1, minWidth: 0 },
});
