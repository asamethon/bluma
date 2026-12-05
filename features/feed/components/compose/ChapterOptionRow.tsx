import { Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ChapterOption } from '../../utils/chapterOptions';

export const CHAPTER_ROW_HEIGHT = 53;

/** "7. Gece Yarısı ◉" — okunmamış bölüm kilitli ve soluk. */
export const ChapterOptionRow = memo(function ChapterOptionRow({ option, selected, onSelect }: {
  option: ChapterOption; selected: boolean; onSelect: (id: string) => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  const tone = option.locked ? 'textLight' : 'text';
  return (
    <Pressable
      disabled={option.locked}
      onPress={() => onSelect(option.id)}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled: option.locked }}
      style={[styles.root, { borderBottomColor: colors.border, borderBottomWidth: borders.hair }]}
    >
      <Text variant="bodyStrong" tone={option.locked ? 'textLight' : 'textSecondary'} style={styles.number}>{option.number}.</Text>
      <Text variant="bodyStrong" tone={tone} numberOfLines={1} style={styles.title}>
        {option.title ?? t('feed.chapterNumber', { number: option.number })}
      </Text>
      {option.locked ? (
        <View style={styles.locked}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.textLight} />
          <Text variant="caption" tone="textLight">{t('feed.compose.chapterPicker.locked')}</Text>
        </View>
      ) : (
        <View style={[styles.radio, { borderColor: selected ? colors.primary : colors.borderStrong }]}>
          {selected ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: { height: CHAPTER_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.screenX },
  number: { width: 38 },
  title: { flex: 1, minWidth: 0, fontSize: 16 },
  locked: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 11, height: 11, borderRadius: 6 },
});
