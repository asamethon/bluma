import { Avatar, Text } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { shortTimeAgo } from '@/utils/time';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { EventLabel, FeedUser } from '../../types';
import { avatarTint } from '../../utils/feedFormat';
import { LoyalReaderBadge } from '@/features/loyal/components/LoyalReaderBadge';

const NAME_SLOT = '\u0000';

const EVENT_ICON: Record<EventLabel, keyof typeof Ionicons.glyphMap> = {
  new_story: 'sparkles',
  new_chapter: 'document-text',
  story_completed: 'checkmark',
  premiere_started: 'calendar',
};

/** Avatar kolonu: olay kartında köşede küçük ikon rozeti. */
export function PostAvatar({ user, eventType }: { user: FeedUser; eventType: EventLabel | null }) {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(`/user/${user.id}`)}
      accessibilityRole="link"
      accessibilityLabel={user.displayName}
      style={styles.avatar}
    >
      <Avatar uri={user.profileImage ?? undefined} name={user.displayName} size={40} tint={avatarTint(user.id)} />
      {eventType ? (
        <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
          <Ionicons name={EVENT_ICON[eventType]} size={10} color={colors.onPrimary} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** Künye: "Ad @kullanıcı · 25 dk" ya da olayda "Zeynep yeni hikâye yayınladı · 8 sa". */
export function PostHeader({ user, eventType, createdAt, storyId }: {
  user: FeedUser; eventType: EventLabel | null; createdAt: string;
  /** Hikâyeye bağlı gönderi: yazan o hikâyenin Sadık Okuruysa rozet. */
  storyId?: string | null;
}) {
  const { t } = useTranslation();
  const time = shortTimeAgo(createdAt);
  if (eventType) {
    // Ad kalın, eylem düz: çeviride adın yeri dile göre değişir.
    const [before, after] = t(`feed.event.${eventType}`, { name: NAME_SLOT }).split(NAME_SLOT);
    return (
      <Text variant="body" numberOfLines={2} style={styles.header}>
        {before}
        <Text variant="bodyStrong">{user.displayName}</Text>
        {after}
        <Text variant="caption" tone="textSecondary" style={styles.metaSize}>{` · ${time}`}</Text>
      </Text>
    );
  }
  return (
    <View style={[styles.header, styles.row]}>
      <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>{user.displayName}</Text>
      <LoyalReaderBadge storyId={storyId} userId={user.id} />
      <Text variant="caption" tone="textSecondary" numberOfLines={1} style={[styles.meta, styles.metaSize]}>
        {user.username ? `@${user.username} · ${time}` : time}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute', right: -2, bottom: -2, width: 18, height: 18, borderRadius: 9,
    borderWidth: 2, alignItems: 'center', justifyContent: 'center',
  },
  avatar: { alignSelf: 'flex-start' },
  header: { marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaSize: { fontSize: 13 },
  name: { flexShrink: 1 },
  meta: { flexShrink: 2 },
});
