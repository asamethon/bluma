import { Avatar, Button, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { FeedUser } from '@/features/feed/types';
import { avatarTint } from '@/features/feed/utils/feedFormat';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

/** Kişi ya da etiket satırı + sağda çerçeveli geri alma düğmesi. */
export const MutedRow = memo(function MutedRow({ user, tag, subtitle, action, onAction }: {
  user?: FeedUser; tag?: string; subtitle: string; action: string; onAction: () => void;
}) {
  const { colors, borders } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.divider, borderBottomWidth: borders.hair }]}>
      {user ? (
        <Avatar uri={user.profileImage ?? undefined} name={user.displayName} size={40} tint={avatarTint(user.id)} />
      ) : (
        <View style={[styles.tile, { backgroundColor: colors.surfaceVariant }]}>
          <Text variant="heading" tone="textSecondary">#</Text>
        </View>
      )}
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1}>{user ? user.displayName : `#${tag}`}</Text>
        <Text variant="body" tone="textSecondary" numberOfLines={1}>{subtitle}</Text>
      </View>
      <Button label={action} variant="outline" size="sm" onPress={onAction} />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: 12 },
  tile: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
});
