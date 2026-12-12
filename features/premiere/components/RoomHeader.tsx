import { IconButton, Text } from '@/components/ui';
import { Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { useServerNow } from '@/features/story/hooks/useServerNow';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { RoomView } from '../types';
import { minutesUntil } from '../utils/format';

type Props = {
  title: string;
  subtitle: string;
  safeTop: number;
  view: RoomView | null;
  onBack: () => void;
  /** Yazara: özet düğmesi. */
  onSummary?: () => void;
};

/** Oda başlığı: geri, "Prömiyer sohbeti", künye; sağda kalan süre (sessiz yeşil nokta) ya da "Kapandı". */
export function RoomHeader({ title, subtitle, safeTop, view, onBack, onSummary }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const endsAt = view ? new Date(view.endsAt).getTime() : null;
  const now = useServerNow(view && !view.closed ? endsAt : null);
  const minutes = view && !view.closed ? minutesUntil(view.endsAt, now) : 0;
  const open = !!view && !view.closed && minutes > 0;

  return (
    <View style={[styles.root, { paddingTop: safeTop + Spacing.xs, borderBottomColor: colors.divider, backgroundColor: colors.background }]}>
      <IconButton icon="chevron-back" variant="outline" size={38} onPress={onBack} accessibilityLabel={t('common.back')} />
      <View style={styles.copy}>
        <Text variant="heading" numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="caption" tone="textSecondary" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {onSummary ? (
        <IconButton icon="stats-chart-outline" size={36} onPress={onSummary} accessibilityLabel={t('premiere.summary.title')} />
      ) : null}
      {view ? (
        <View
          style={[styles.pill, { backgroundColor: open ? alpha(colors.success, 0.12) : colors.surfaceVariant }]}
          accessibilityLabel={open ? t('premiere.room.minutesLeft', { count: minutes }) : t('premiere.room.closed')}
        >
          {open
            ? <View style={[styles.dot, { backgroundColor: colors.success }]} />
            : <Ionicons name="lock-closed-outline" size={12} color={colors.textSecondary} />}
          <Text variant="labelSm" color={open ? colors.success : colors.textSecondary}>
            {open ? t('premiere.room.minutes', { count: minutes }) : t('premiere.room.closed')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 2,
  },
  copy: { flex: 1, minWidth: 0 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 9, borderRadius: Radius.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
