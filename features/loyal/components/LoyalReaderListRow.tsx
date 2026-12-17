import { Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View, Pressable } from 'react-native';
import type { LoyalReader } from '../types';
import { LoyalAvatar } from './LoyalAvatar';
import { LoyalBadge } from './LoyalBadge';

type Props = { reader: LoyalReader; meta: string; divider: boolean; right?: ReactNode };

/** Sadık Okurlar / İstatistikler satırı: sıra, halkalı avatar, ad + rozet, alt satır; sağda isteğe bağlı eylem. */
export const LoyalReaderListRow = memo(function LoyalReaderListRow({ reader, meta, divider, right }: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  const name = reader.user.displayName || reader.user.username || '';
  return (
    <View style={[styles.row, divider && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider }]}>
      <Text variant="label" tone="textSecondary" style={styles.rank}>{reader.rank}</Text>
      <Pressable
        onPress={() => router.push(`/user/${reader.user.id}` as never)}
        accessibilityRole="link"
        style={({ pressed }) => [styles.who, { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <LoyalAvatar user={reader.user} size={40} />
        <View style={styles.copy}>
          <View style={styles.nameRow}>
            <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>{name}</Text>
            <LoyalBadge />
          </View>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>{meta}</Text>
        </View>
      </Pressable>
      {right}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: 10 },
  rank: { width: 18, fontSize: 14 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minWidth: 0 },
  copy: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1 },
});
