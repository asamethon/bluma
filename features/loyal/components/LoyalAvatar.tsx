import { Avatar } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import type { FeedUser } from '@/features/feed/types';
import { avatarTint } from '@/features/feed/utils/feedFormat';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

/** Sadık okur avatarı: bal halkası (2 px, bitişik); hikâye sayfasında köşede madalya. */
export function LoyalAvatar({ user, size, medal = false }: { user: FeedUser; size: number; medal?: boolean }) {
  const { colors, scheme } = useTheme();
  const name = user.displayName || user.username || '';
  return (
    <View style={[styles.ring, { borderColor: colors.secondary, borderRadius: size / 2 + 2 }]}>
      <Avatar uri={user.profileImage ?? undefined} name={name} size={size} tint={avatarTint(user.id)} />
      {medal ? (
        <View style={[styles.medal, { backgroundColor: colors.secondaryLight, borderColor: colors.background }]}>
          <Ionicons name="ribbon-outline" size={11} color={scheme === 'dark' ? colors.secondary : colors.secondaryDark} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2 },
  medal: {
    position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
});
