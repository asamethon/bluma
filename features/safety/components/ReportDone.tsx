import { Button, Text } from '@/components/ui';
import { Motion, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import type { FeedUser } from '@/features/feed/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { safetyActions } from '../services/safetyActions';

function NextRow({ icon, title, subtitle, onPress }: {
  icon: keyof typeof Ionicons.glyphMap; title: string; subtitle: string; onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, { opacity: pressed ? Motion.pressOpacity : 1 }]}>
      <View style={[styles.tile, { backgroundColor: colors.surfaceVariant }]}>
        <Ionicons name={icon} size={18} color={colors.text} />
      </View>
      <View style={styles.rowText}>
        <Text variant="subheading" numberOfLines={1}>{title}</Text>
        <Text variant="caption" tone="textSecondary">{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

/** Şikâyet 3/3: teşekkür + "görmek istemezsen" sessize al / engelle (zaten engellendiyse yalnız sessize al gizlenir). */
export function ReportDone({ author, blocked }: { author: FeedUser; blocked: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const handle = author.username ? `@${author.username}` : author.displayName;
  return (
    <View style={styles.root}>
      <View style={[styles.badge, { backgroundColor: alpha(colors.success, 0.12) }]}>
        <Ionicons name="shield-checkmark-outline" size={26} color={colors.success} />
      </View>
      <Text variant="title" style={styles.center}>{t('safety.report.doneTitle')}</Text>
      <Text variant="bodyLg" tone="textSecondary" style={[styles.center, styles.body]}>
        {t(blocked ? 'safety.report.doneBodyBlocked' : 'safety.report.doneBody', { handle })}
      </Text>
      {blocked ? null : (
        <View style={styles.rows}>
          <NextRow
            icon="volume-mute-outline"
            title={t('safety.menu.muteUser', { handle })}
            subtitle={t('safety.report.muteHint')}
            onPress={() => safetyActions.closeThen(() => void safetyActions.muteUser(author))}
          />
          <NextRow
            icon="ban-outline"
            title={t('safety.menu.block', { handle })}
            subtitle={t('safety.menu.blockHint')}
            onPress={() => safetyActions.open({ kind: 'block', user: author })}
          />
        </View>
      )}
      <Button label={t('common.ok')} size="lg" fullWidth onPress={safetyActions.close} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, paddingBottom: Spacing.sm, alignItems: 'stretch' },
  badge: { width: 56, height: 56, borderRadius: Radius.lg, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg },
  center: { textAlign: 'center' },
  body: { marginTop: Spacing.sm },
  rows: { marginTop: Spacing.lg, marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 8 },
  tile: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0 },
});
