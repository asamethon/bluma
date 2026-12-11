import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { Song } from '@/types/song';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

/**
 * "Okur böyle görecek": okuyucunun bölüm şarkısı kartının (ChapterSongCard)
 * editördeki sessiz kopyası; çalmaz, yalnız görünümü gösterir.
 */
export function SongPreviewCard({ song }: { song: Song }) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      <Text variant="overline" tone="textSecondary">{t('studio.attachments.song.previewLabel')}</Text>
      <View style={[styles.card, { borderColor: colors.border, borderWidth: borders.hair, backgroundColor: colors.surface }]}>
        <View style={[styles.art, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="musical-notes-outline" size={22} color={colors.primary} />
          {song.artworkUrl ? (
            <Image source={{ uri: song.artworkUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
          ) : null}
        </View>
        <View style={styles.copy}>
          <Text variant="overline" tone="textSecondary">{t('reader.chapterSong')}</Text>
          <Text variant="subheading" numberOfLines={1}>{song.title}</Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>{song.artist}</Text>
        </View>
        <View style={[styles.play, { backgroundColor: colors.primary }]}>
          <Ionicons name="play" size={20} color={colors.onPrimary} />
        </View>
      </View>
      <Text variant="caption" tone="textSecondary">{t('studio.attachments.song.previewNote')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: Spacing.screenX, marginBottom: Spacing.md, gap: Spacing.xs + 2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg },
  art: { width: 52, height: 52, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
