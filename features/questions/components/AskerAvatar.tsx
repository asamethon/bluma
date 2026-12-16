import { Avatar, Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import type { FeedUser } from '@/features/feed/types';
import { avatarTint } from '@/features/feed/utils/feedFormat';
import { StyleSheet, View } from 'react-native';

const SIZE = 36;

/** Soranın avatarı; anonimde "?" (tasarım: Gelen-Sorular). */
export function AskerAvatar({ asker }: { asker: FeedUser | null }) {
  const { colors } = useTheme();
  if (asker) {
    return <Avatar uri={asker.profileImage ?? undefined} name={asker.displayName} size={SIZE} tint={avatarTint(asker.id)} />;
  }
  return (
    <View style={[styles.anon, { backgroundColor: colors.surfaceVariant }]} accessibilityElementsHidden>
      <Text variant="bodyStrong" tone="textSecondary">?</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  anon: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
});
