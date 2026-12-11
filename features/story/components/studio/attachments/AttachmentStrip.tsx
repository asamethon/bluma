import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';
import { AMBIENCE_ICONS } from '../../../services/ambience/ambienceCatalog';

function StripChip({ icon, label, onPress }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void;
}) {
  const { colors, borders } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.chip,
        { borderColor: colors.border, borderWidth: borders.thin, opacity: pressed ? Motion.pressOpacity : 1 },
      ]}
    >
      <Ionicons name={icon} size={13} color={colors.primary} />
      <Text variant="labelSm" numberOfLines={1} style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

/** Başlığın altında ek şeridi: metni bölmeden ne eklendiğini gösterir; dokununca Ekler sayfası. */
export function AttachmentStrip({ a }: { a: ChapterAttachmentsModel }) {
  const { t } = useTranslation();
  if (!a.visible || (!a.song && !a.mood)) return null;
  const openMenu = () => a.open('menu');
  return (
    <View style={styles.strip}>
      {a.song ? (
        <StripChip icon="musical-note-outline" label={`${a.song.title} · ${a.song.artist}`} onPress={openMenu} />
      ) : null}
      {a.mood ? (
        <StripChip
          icon={AMBIENCE_ICONS[a.mood]}
          label={t('studio.attachments.moodFilled', { mood: t(`reader.moods.${a.mood}`) })}
          onPress={openMenu}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs + 2, marginTop: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    maxWidth: '100%',
    paddingHorizontal: Spacing.sm + 2,
    borderRadius: Radius.sm,
  },
  chipText: { flexShrink: 1 },
});
