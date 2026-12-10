import { Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LIVE_READERS_THRESHOLD } from '../utils/liveReaders';

type Props = { storyId: string; style?: StyleProp<ViewStyle> };

/**
 * "N kişi şu an okuyor" (Tur 2 · 5, `V4-BILESENLER.md` #14): yeşil nokta + satır.
 * Eşiğin altında hiçbir şey çizilmez. Sayı sessizce değişir (animasyon yok).
 * Raf kartlarında ve okuyucunun içinde kullanılmaz.
 */
function LiveReadersBadgeView({ storyId, style }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const count = useLiveReaderCount(storyId);
  if (!count) return null;

  return (
    <View style={[styles.row, style]} accessible accessibilityRole="text">
      <View style={[styles.dot, { backgroundColor: colors.success }]} />
      <Text variant="caption" tone="textSecondary" numberOfLines={1}>
        {t('liveReaders.readingNow', { count })}
      </Text>
    </View>
  );
}

export const LiveReadersBadge = memo(LiveReadersBadgeView);

/** Gösterilecek sayı ya da null (bayrak kapalı / eşik altı). Yer ayıran yerleşimler de kullanır. */
export function useLiveReaderCount(storyId: string | undefined): number | null {
  const enabled = useFlag('presence');
  const count = useAppSelector(state => (storyId ? state.presence.counts[storyId] : undefined));
  return enabled && count && count >= LIVE_READERS_THRESHOLD ? count : null;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%', marginTop: 6 },
  dot: { width: 7, height: 7, borderRadius: 999 },
});
