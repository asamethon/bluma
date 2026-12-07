import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReaderColors } from '../types';

type Props = { colors: ReaderColors; trackId: number; onPlayYouTube: () => void };

/**
 * Apple Music yolu kullanılamadığında (izin yok, abonelik yok, bölgede yok)
 * kartın altında: kayıtlı yol YouTube'a geçti, buradan hemen çalınabilir.
 */
export function MusicNotice({ colors, trackId, onPlayYouTube }: Props) {
  const { t } = useTranslation();
  const { borders, colors: theme } = useTheme();
  const reason = useAppSelector(state => (state.readerSong.notice?.trackId === trackId ? state.readerSong.notice.reason : null));
  if (!reason) return null;

  return (
    <View style={[styles.box, { backgroundColor: colors.surfaceVariant }]}>
      <Ionicons name="warning-outline" size={18} color={theme.warning} />
      <View style={styles.flex}>
        <Text variant="label" color={colors.text}>{t(`reader.musicNotice.${reason}`)}</Text>
        <Text variant="caption" color={colors.textSecondary} style={styles.body}>{t('reader.musicNoticeBody')}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onPlayYouTube}
          style={({ pressed }) => [
            styles.button,
            { borderColor: colors.borderStrong, borderWidth: borders.hair, backgroundColor: colors.background },
            { opacity: pressed ? Motion.pressOpacity : 1 },
          ]}
        >
          <Text variant="label" color={colors.text}>{t('reader.musicNoticePlayYouTube')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, paddingHorizontal: 14, borderRadius: Radius.md, marginTop: Spacing.sm },
  flex: { flex: 1 },
  body: { marginTop: 2 },
  button: { alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: Radius.md, justifyContent: 'center', marginTop: Spacing.sm },
});
