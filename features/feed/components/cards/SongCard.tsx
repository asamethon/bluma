import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import type { FeedSong } from '../../types';

/**
 * Gönderiye iliştirilmiş şarkı (05): kapak, başlık/sanatçı, varsa bölüm bağlamı
 * ve sağda dinle düğmesi. Dokununca Apple Music'te açılır.
 */
export function SongCard({ song, context, onRemove }: {
  song: FeedSong; context?: string | null;
  /** Oluşturma ekranında: dinle yerine × ile kaldırılır. */
  onRemove?: () => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const url = song.appleMusicUrl;
  return (
    <Pressable
      disabled={!url}
      onPress={() => url && void Linking.openURL(url)}
      accessibilityRole="button"
      accessibilityLabel={t('feed.song.label', { title: song.title, artist: song.artist })}
      accessibilityHint={url ? t('feed.song.open') : undefined}
      style={({ pressed }) => [
        styles.root,
        { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: borders.hair, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <View style={[styles.art, { backgroundColor: colors.primarySoft }]}>
        <Ionicons name="musical-notes-outline" size={22} color={colors.primary} />
        {song.artworkUrl ? (
          <Image source={{ uri: song.artworkUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        ) : null}
      </View>
      <View style={styles.copy}>
        <Text variant="bodyStrong" numberOfLines={1}>{song.title}</Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={1}>{song.artist}</Text>
        {context ? <Text variant="caption" tone="textSecondary" numberOfLines={1} style={styles.context}>{context}</Text> : null}
      </View>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('feed.compose.removeSong')} style={styles.play}>
          <Ionicons name="close" size={20} color={colors.textSecondary} />
        </Pressable>
      ) : (
        <View style={[styles.play, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="play" size={18} color={colors.primaryDark} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: 10, borderRadius: Radius.md },
  art: { width: 48, height: 48, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  context: { marginTop: 2 },
  play: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
