import { Button, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { Song } from '@/types/song';
import { formatDuration } from '../utils/itunesSong';

/**
 * Şarkı arama satırı: kapak kutusu, ad, "sanatçı · süre", Ekle / Seçildi.
 * Akış oluşturma ve bölüm şarkısı (SongPicker) ortak kullanır; `addLabel`
 * seçilmemiş satırın düğmesi (Akış "Ekle", bölüm "Seç").
 */
export const SongResultRow = memo(function SongResultRow({ song, selected, addLabel, onToggle }: {
  song: Song; selected: boolean; addLabel: string; onToggle: (song: Song) => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const meta = [song.artist, formatDuration(song.durationMs)].filter(Boolean).join(' · ');
  return (
    <View style={[styles.root, { borderBottomColor: colors.border, borderBottomWidth: borders.hair }]}>
      <View style={[styles.art, { backgroundColor: colors.primarySoft }]}>
        <Ionicons name="musical-notes-outline" size={20} color={colors.primary} />
        {song.artworkUrl ? (
          <Image source={{ uri: song.artworkUrl }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        ) : null}
      </View>
      <View style={styles.copy}>
        <Text variant="bodyStrong" numberOfLines={1}>{song.title}</Text>
        <Text variant="caption" tone="textSecondary" numberOfLines={1}>{meta}</Text>
      </View>
      {selected ? (
        <Button
          label={t('feed.compose.song.selected')}
          icon="checkmark"
          variant="ghost"
          size="sm"
          onPress={() => onToggle(song)}
          style={{ backgroundColor: colors.primarySoft }}
        />
      ) : (
        <Button label={addLabel} variant="outline" size="sm" onPress={() => onToggle(song)} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 8, paddingHorizontal: Spacing.screenX },
  art: { width: 44, height: 44, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
});
