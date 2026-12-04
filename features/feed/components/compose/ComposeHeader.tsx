import { Button, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

/** "Vazgeç · Yeni gönderi · Paylaş" (yanıtta başlık "Yanıt"). */
export function ComposeHeader({ title, ready, sending, onCancel, onSubmit }: {
  title: string; ready: boolean; sending: boolean; onCancel: () => void; onSubmit: () => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.root, { borderBottomColor: colors.border, borderBottomWidth: borders.hair }]}>
      <Pressable onPress={onCancel} hitSlop={10} accessibilityRole="button" style={styles.side}>
        <Text variant="bodyLg">{t('common.cancel')}</Text>
      </Pressable>
      <Text variant="bodyStrong" style={styles.title} numberOfLines={1}>{title}</Text>
      <View style={[styles.side, styles.right]}>
        <Button label={t('feed.compose.share')} size="sm" onPress={onSubmit} disabled={!ready} loading={sending} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', height: 60, paddingHorizontal: Spacing.screenX },
  side: { flex: 1 },
  right: { alignItems: 'flex-end' },
  title: { fontSize: 17 },
});
