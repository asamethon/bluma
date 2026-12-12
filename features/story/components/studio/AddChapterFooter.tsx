import { Text } from '@/components/ui';
import { Motion, Radius, Spacing, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

/** Stüdyo bölüm listesinin altındaki "Bölüm ekle". */
export function AddChapterFooter({ onAdd }: { onAdd: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable onPress={onAdd}
      style={({ pressed }) => [styles.add, { borderColor: colors.border, opacity: pressed ? Motion.pressOpacity : 1 }]}>
      <Ionicons name="add" size={16} color={colors.primary} />
      <Text variant="label" color={colors.primary}>{t('studio.addChapter')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: Spacing.md, marginTop: Spacing.xs, borderWidth: 1, borderRadius: Radius.sm },
});
