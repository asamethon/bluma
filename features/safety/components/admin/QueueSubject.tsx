import { Avatar, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { FeedUser, ReportQueueItem } from '@/features/feed/types';
import { avatarTint } from '@/features/feed/utils/feedFormat';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

const label = (user: FeedUser) => `${user.displayName}${user.username ? ` @${user.username}` : ''}`;

function Byline({ user, caption }: { user: FeedUser | null; caption?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.author}>
      {user ? <Avatar uri={user.profileImage ?? undefined} name={user.displayName} size={24} tint={avatarTint(user.id)} /> : null}
      <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>{user ? label(user) : t('safety.queue.deletedUser')}</Text>
      {caption ? <Text variant="caption" tone="textSecondary">{caption}</Text> : null}
    </View>
  );
}

/** Şikâyet edilen şey: gönderi, Yazara Sor sorusu ya da prömiyer sohbeti mesajı (PR 4.12). */
export function QueueSubject({ item }: { item: ReportQueueItem }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const box = [styles.box, { borderColor: colors.border }];
  const kind = item.kind ?? 'post';

  if (kind === 'question' && item.question) {
    const { question } = item;
    return (
      <View style={box}>
        <Text variant="overline" tone="textLight">
          {t('safety.queue.questionTo', { name: question.recipient ? label(question.recipient) : t('safety.queue.deletedUser') })}
        </Text>
        <Byline user={question.asker} caption={question.anonymous ? t('safety.queue.anonymous') : undefined} />
        <Text variant="body" numberOfLines={6}>{question.body || t('safety.queue.noText')}</Text>
      </View>
    );
  }
  if (kind === 'premiere_message' && item.message) {
    const { message } = item;
    return (
      <View style={box}>
        <Text variant="overline" tone="textLight" numberOfLines={1}>
          {t('safety.queue.premiereChat', { title: message.storyTitle ?? '' })}
        </Text>
        <Byline user={message.author} caption={message.deleted ? t('safety.queue.messageDeleted') : undefined} />
        <Text variant="body" numberOfLines={6}>{message.body || t('safety.queue.noText')}</Text>
      </View>
    );
  }
  if (kind === 'post' && item.post) {
    return (
      <View style={box}>
        <Byline user={item.post.author} />
        <Text variant="body" numberOfLines={6}>{item.post.body || t('safety.queue.noText')}</Text>
      </View>
    );
  }
  return <Text variant="body" tone="textSecondary">{t(kind === 'post' ? 'safety.queue.postGone' : 'safety.queue.itemGone')}</Text>;
}

const styles = StyleSheet.create({
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
});
