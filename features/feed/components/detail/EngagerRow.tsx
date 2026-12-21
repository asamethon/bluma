import { Avatar, Divider, Text } from '@/components/ui';
import { Motion, Spacing } from '@/constants/theme';
import { FollowButton } from '@/features/social/components/FollowButton';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FeedUser } from '../../types';
import { avatarTint } from '../../utils/feedFormat';

type Props = { user: FeedUser; onOpen: (userId: string) => void };

/** Beğenen / yeniden paylaşan satırı: avatar, ad, kullanıcı adı, Takip et. Dokununca profil. */
function EngagerRowView({ user, onOpen }: Props) {
  return (
    <View>
      <View style={styles.row}>
        <Pressable
          onPress={() => onOpen(user.id)}
          accessibilityRole="link"
          style={({ pressed }) => [styles.who, { opacity: pressed ? Motion.pressOpacity : 1 }]}
        >
          <Avatar uri={user.profileImage ?? undefined} name={user.displayName} size={40} tint={avatarTint(user.id)} />
          <View style={styles.names}>
            <Text variant="bodyStrong" numberOfLines={1}>{user.displayName || user.username || ''}</Text>
            {user.username ? <Text variant="caption" tone="textSecondary" numberOfLines={1}>@{user.username}</Text> : null}
          </View>
        </Pressable>
        <FollowButton userId={user.id} source="post_engagers" />
      </View>
      <Divider inset={Spacing.screenX + 52} />
    </View>
  );
}

export const EngagerRow = memo(EngagerRowView);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.screenX, paddingVertical: Spacing.sm },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 44 },
  names: { flex: 1 },
});
