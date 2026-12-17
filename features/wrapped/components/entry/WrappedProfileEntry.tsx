import { BloomMark, Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useWrapped } from '../../hooks/useWrapped';
import { WrappedColors } from '../../theme';

/**
 * Kendi profilimdeki kalıcı Wrapped girişi (künyenin altı, sekmelerin üstü).
 * Ana Sayfa kartı "×" ile kapansa da sezon boyunca durur; misafirde ve özet
 * yokken çizilmez (useWrapped().visible → isMemberEntryVisible).
 */
export function WrappedProfileEntry() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { visible } = useWrapped();
  if (!visible) return null;

  const title = t('wrapped.profileEntry.title');
  return (
    <Pressable
      onPress={() => router.push('/wrapped')}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.row, { backgroundColor: alpha(WrappedColors.purple, 0.1), opacity: pressed ? Motion.pressOpacity : 1 }]}
    >
      <View style={styles.mark}>
        <BloomMark size={18} color="#FFFFFF" coreColor={WrappedColors.honey} />
      </View>
      <View style={styles.copy}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        <Text variant="caption" tone="textLight" numberOfLines={2} style={styles.sub}>{t('wrapped.profileEntry.sub')}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.textLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginHorizontal: Spacing.screenX, marginTop: Spacing.lg,
    paddingVertical: Spacing.md, paddingHorizontal: Spacing.md, borderRadius: Radius.md,
  },
  mark: { width: 34, height: 34, borderRadius: Radius.sm, backgroundColor: WrappedColors.purple, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  sub: { marginTop: 2 },
});
