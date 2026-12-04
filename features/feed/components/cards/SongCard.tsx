import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import type { FeedSong } from '../../types';

/** Gönderiye iliştirilmiş şarkı (SongCard, küçük). Dokununca Apple Music'te açılır. */
export function SongCard({ song }: { song: FeedSong }) {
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
        { borderColor: colors.border, borderWidth: borders.hair, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Image source={{ uri: song.artworkUrl }} style={styles.art} contentFit="cover" cachePolicy="memory-disk" />
      <View style={styles.copy}>
        <Text variant="label" numberOfLines={1}>{song.title}</Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={1}>{song.artist}</Text>
      </View>
      {url ? <Ionicons name="play-circle" size={30} color={colors.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.sm, borderRadius: Radius.md },
  art: { width: 44, height: 44, borderRadius: Radius.sm },
  copy: { flex: 1, minWidth: 0 },
});
