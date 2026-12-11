import { Divider, Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import type { SoundtrackItem } from '@/store/slices/storyPageSlice';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

type Props = { item: SoundtrackItem; onOpen: (number: number) => void };

/** Soundtrack satırı: nota karesi, şarkı, "sanatçı · 11. bölüm", oynat işareti; altında hairline. */
export const SoundtrackRow = memo(function SoundtrackRow({ item, onOpen }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tint = alpha(colors.primary, 0.11);
  const subtitle = t('storyPage.soundtrack.row', { artist: item.artist, number: item.number });
  return (
    <View>
      <Pressable
        onPress={() => onOpen(item.number)}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${subtitle}`}
        accessibilityHint={t('storyPage.soundtrack.hint')}
        style={({ pressed }) => [styles.row, { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <View style={[styles.square, { backgroundColor: tint }]}>
          <Ionicons name="musical-notes-outline" size={16} color={colors.primary} />
        </View>
        <View style={styles.copy}>
          <Text variant="bodyStrong" numberOfLines={1}>{item.title}</Text>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>{subtitle}</Text>
        </View>
        <View style={[styles.play, { backgroundColor: tint }]}>
          <Ionicons name="play" size={14} color={colors.primary} />
        </View>
      </Pressable>
      <Divider />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm + 2 },
  square: { width: 34, height: 34, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  play: { width: 34, height: 34, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
