import { Text } from '@/components/ui';
import { alpha, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MAX_IMAGES, type Draft, type DraftMediaItem } from '../../utils/composeDraft';
import { AltTextSheet } from './AltTextSheet';

const TILE_W = 150;
const TILE_H = 190;

function Tile({ item, onRemove, onAlt }: { item: DraftMediaItem; onRemove: () => void; onAlt?: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const scrim = alpha('#14111A', 0.62);
  return (
    <View style={[styles.tile, { backgroundColor: colors.surfaceVariant }]}>
      <Image source={{ uri: item.localUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      {item.status === 'uploading' ? (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: alpha('#14111A', 0.3) }]}>
          <ActivityIndicator color="#FFFFFF" />
        </View>
      ) : null}
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('feed.compose.removeMedia')}
        style={[styles.remove, { backgroundColor: scrim }]}
      >
        <Ionicons name="close" size={20} color="#FFFFFF" />
      </Pressable>
      {onAlt ? (
        <Pressable onPress={onAlt} accessibilityRole="button" style={[styles.alt, { backgroundColor: scrim }]}>
          <Text variant="label" color="#FFFFFF">
            {item.alt ? t('feed.compose.alt.edit') : t('feed.compose.alt.add')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Seçilen görseller / GIF: yatay şerit, ×, "+ Açıklama" ve sayaç notu. */
export function MediaStrip({ media, onRemove, onAlt, footer }: {
  media: NonNullable<Draft['media']>;
  onRemove: (localUri: string) => void;
  onAlt: (localUri: string, alt: string) => void;
  /** Şeridin altına (hikâye kartı gibi) eklenecekler. */
  footer?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<DraftMediaItem | null>(null);
  const isGif = media.kind === 'gif';
  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {media.items.map(item => (
          <Tile
            key={item.localUri}
            item={item}
            onRemove={() => onRemove(item.localUri)}
            onAlt={isGif ? undefined : () => setEditing(item)}
          />
        ))}
      </ScrollView>
      {footer}
      <Text variant="label" tone="textSecondary">
        {isGif ? t('feed.compose.mediaNoteGif') : t('feed.compose.mediaNote', { count: media.items.length, max: MAX_IMAGES })}
      </Text>
      <AltTextSheet
        key={editing?.localUri ?? 'none'}
        initial={editing ? editing.alt ?? '' : null}
        onSave={alt => editing && onAlt(editing.localUri, alt)}
        onClose={() => setEditing(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: Spacing.md, gap: Spacing.md },
  strip: { gap: Spacing.sm },
  tile: { width: TILE_W, height: TILE_H, borderRadius: Radius.lg, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  remove: {
    position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  alt: { position: 'absolute', left: 6, bottom: 6, height: 26, paddingHorizontal: 8, borderRadius: Radius.sm, justifyContent: 'center' },
});
