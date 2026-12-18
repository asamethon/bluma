import { Avatar, Text } from '@/components/ui';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { formatRelativeTime } from '@/features/story/utils/time';
import type { Comment } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { LoyalReaderBadge } from '@/features/loyal/components/LoyalReaderBadge';
import { CommentLayout } from '../../comments/commentLayout';
import type { ReaderColors } from '../types';

type Props = {
  comment: Comment;
  colors: ReaderColors;
  authorId: string | undefined;
  likes: number;
  liked: boolean;
  /** Yanıt satırı: genel listeyle aynı ölçüler (24 avatar, tek sabit girinti, küçük yazı). */
  reply?: boolean;
  /** İyimser gönderim: soluk, "gönderiliyor", aksiyonsuz (ana ekranla aynı). */
  sending: boolean;
  onLike: (comment: Comment) => void;
  onReply: (comment: Comment) => void;
  onMore: (comment: Comment) => void;
};

/**
 * Paragraf yorumu satırı (V4-BILESENLER #38): avatar, ad, Yazar rozeti, zaman,
 * metin; altta beğeni ve Yanıtla. Uzun basış (ya da ⋯) silme / şikâyet. Genel yorum
 * listesiyle aynı görsel kurallar (`CommentLayout`): iki seviye, beğenide vurgu rengi.
 * Sadık Okur rozeti hikâyenin listesinden (PR 4.11, karar §10-11).
 */
export const ParagraphCommentRow = memo(function ParagraphCommentRow(props: Props) {
  const { comment, colors, reply, sending } = props;
  const { t } = useTranslation();
  const name = comment.user.displayName || comment.user.username || t('common.anonymous');
  const isAuthor = !!props.authorId && comment.userId === props.authorId;

  return (
    <Pressable
      // Uzun basış ek kısayol: satır tek erişilebilirlik öğesine birleşmesin, düğmeler ayrı okunsun.
      accessible={false}
      onLongPress={sending ? undefined : () => props.onMore(comment)}
      delayLongPress={350}
      style={[styles.row, reply && styles.reply, sending && styles.sending]}
    >
      <Avatar uri={comment.user.profileImage} name={name} size={reply ? CommentLayout.replyAvatar : CommentLayout.rootAvatar} shape="circle" />
      <View style={styles.body}>
        <View style={styles.meta}>
          <Text variant="label" color={colors.text} numberOfLines={1} style={styles.name}>{name}</Text>
          {isAuthor ? (
            <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
              <Text variant="labelSm" color={colors.onAccentSoft}>{t('reader.paragraphSheet.author')}</Text>
            </View>
          ) : <LoyalReaderBadge storyId={comment.storyId} userId={comment.userId} />}
          <Text variant="caption" color={colors.textSecondary}>
            {sending ? t('commentsScreen.sending') : `· ${formatRelativeTime(comment.createdAt)}`}
          </Text>
          <View style={styles.spacer} />
          {sending ? null : <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('reader.paragraphSheet.more')}
            hitSlop={12}
            onPress={() => props.onMore(comment)}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={colors.textSecondary} />
          </Pressable>}
        </View>
        <Text variant="body" color={colors.text} style={[styles.content, reply && styles.replyContent]}>{comment.content}</Text>
        {sending ? <View style={styles.actions} /> : <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: props.liked }}
            accessibilityLabel={t('reader.paragraphSheet.like', { count: props.likes })}
            hitSlop={10}
            onPress={() => props.onLike(comment)}
            style={({ pressed }) => [styles.action, pressed && { opacity: Motion.pressOpacity }]}
          >
            <Ionicons
              name={props.liked ? 'heart' : 'heart-outline'}
              size={15}
              color={props.liked ? colors.accent : colors.textSecondary}
            />
            <Text variant="caption" color={props.liked ? colors.accent : colors.textSecondary}>{props.likes}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => props.onReply(comment)}
            style={({ pressed }) => pressed && { opacity: Motion.pressOpacity }}
          >
            <Text variant="caption" color={colors.textSecondary}>{t('reader.paragraphSheet.reply')}</Text>
          </Pressable>
        </View>}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: CommentLayout.gap, paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
  reply: { paddingLeft: Spacing.screenX + CommentLayout.replyIndent, paddingTop: Spacing.xs },
  body: { flex: 1, minWidth: 0 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 22 },
  name: { flexShrink: 1 },
  badge: { height: 20, paddingHorizontal: 7, borderRadius: Radius.xs, justifyContent: 'center' },
  spacer: { flex: 1 },
  content: { marginTop: 2 },
  replyContent: { fontSize: 14, lineHeight: 20 },
  sending: { opacity: 0.55 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 18, height: 34 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
