import { Avatar, Button, Text } from '@/components/ui';
import { Spacing, useTheme } from '@/constants/theme';
import type { FeedUser } from '@/features/feed/types';
import { avatarTint } from '@/features/feed/utils/feedFormat';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { safetyActions } from '../services/safetyActions';

const POINTS = [
  { icon: 'eye-off-outline', key: 'safety.block.point1' },
  { icon: 'mail-outline', key: 'safety.block.point2' },
  { icon: 'person-outline', key: 'safety.block.point3' },
] as const;

/** Engelleme onayı: ne olacağını üç maddede söyler; Engelle kırmızı, Vazgeç çerçeveli. */
export function BlockConfirm({ user }: { user: FeedUser }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const handle = user.username ? `@${user.username}` : user.displayName;
  const confirm = () => safetyActions.closeThen(() => void safetyActions.block(user));
  return (
    <View style={styles.root}>
      <View style={styles.center}>
        <Avatar uri={user.profileImage ?? undefined} name={user.displayName} size={56} tint={avatarTint(user.id)} />
      </View>
      <Text variant="title" style={[styles.title, styles.centerText]}>{t('safety.block.title', { handle })}</Text>
      <View style={styles.points}>
        {POINTS.map(p => (
          <View key={p.key} style={styles.point}>
            <Ionicons name={p.icon} size={18} color={colors.textSecondary} />
            <Text variant="body" style={styles.pointText}>{t(p.key)}</Text>
          </View>
        ))}
      </View>
      <Text variant="caption" tone="textSecondary" style={styles.note}>{t('safety.block.undo')}</Text>
      <Button label={t('safety.block.confirm')} size="lg" fullWidth onPress={confirm} style={{ backgroundColor: colors.error }} />
      <Button label={t('common.cancel')} variant="outline" size="lg" fullWidth onPress={safetyActions.close} style={styles.cancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, paddingBottom: Spacing.sm },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  title: { marginTop: Spacing.lg, fontSize: 24 },
  points: { gap: Spacing.md, marginTop: Spacing.lg },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  pointText: { flex: 1 },
  note: { marginTop: Spacing.lg, marginBottom: Spacing.lg },
  cancel: { marginTop: Spacing.sm },
});
