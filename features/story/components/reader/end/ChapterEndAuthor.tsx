import { Avatar, Text } from '@/components/ui';
import { Motion, useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { useFollow } from '@/features/social/hooks/useFollow';
import type { Story } from '@/types';
import { formatCount } from '@/utils/format';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { ReaderColors } from '../types';
import { endStyles as styles } from './endStyles';

/** Bölüm sonu yazar künyesi ve takip (ölçüm: `follow`, `src: chapter_end`). */
export function ChapterEndAuthor({ story, colors }: { story: Story; colors: ReaderColors }) {
  const { t } = useTranslation();
  const { borders } = useTheme();
  const router = useRouter();
  const { requireAuth } = useGuestGate();
  const follow = useFollow(story.authorId, undefined, { source: 'chapter_end' });
  const author = story.author;
  const name = author?.displayName || t('common.author');
  const meta = [
    author?.username ? `@${author.username}` : null,
    author?.storiesCount ? t('reader.end.authorStories', { count: author.storiesCount }) : null,
    author?.followersCount
      ? t('reader.end.authorFollowers', { count: author.followersCount, formatted: formatCount(author.followersCount) })
      : null,
  ].filter(Boolean).join(' · ');
  const active = follow.isFollowing || follow.isRequested;

  return (
    <View style={[styles.author, { borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
      <Pressable
        onPress={() => router.push(`/user/${story.authorId}` as never)}
        accessibilityRole="button"
        accessibilityLabel={name}
        style={({ pressed }) => [styles.authorPress, { opacity: pressed ? Motion.pressOpacity : 1 }]}
      >
        <Avatar uri={author?.profileImage} name={name} size={44} />
        <View style={styles.authorText}>
          <Text variant="overline" color={colors.textSecondary}>{t('common.author')}</Text>
          <Text variant="subheading" color={colors.text} numberOfLines={1}>{name}</Text>
          {!!meta && <Text variant="caption" color={colors.textSecondary} numberOfLines={1}>{meta}</Text>}
        </View>
      </Pressable>
      {!follow.isSelf && (
        <Pressable
          onPress={() => { if (requireAuth('follow')) follow.toggle(); }}
          disabled={follow.busy}
          accessibilityRole="button"
          hitSlop={6}
          style={({ pressed }) => [styles.follow, active
            ? { borderColor: colors.borderStrong, borderWidth: borders.hair }
            : { backgroundColor: colors.accent },
          { opacity: pressed || follow.busy ? Motion.pressOpacity : 1 }]}
        >
          <Text variant="label" color={active ? colors.text : colors.onAccent}>
            {t(follow.isFollowing ? 'social.following' : follow.isRequested ? 'social.requested' : 'social.follow')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
