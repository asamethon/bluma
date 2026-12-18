import { Avatar, Text } from '@/components/ui';
import type { MenuItem } from '@/components/ui/MenuButton';
import { Fonts, Radius, Spacing, alpha, useTheme } from '@/constants/theme';
import { LoyalReaderBadge } from '@/features/loyal/components/LoyalReaderBadge';
import { useOpenMention } from '@/features/mentions/hooks/useOpenMention';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { renderMentionText } from '@/features/story/utils/mentionText';
import { formatRelativeTime } from '@/features/story/utils/time';
import type { Comment } from '@/types';
import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { CommentLayout } from './commentLayout';
import { CommentMenu } from './CommentMenu';

type Props = {
  comment: Comment;
  variant: 'root' | 'reply';
  /** Yorumu hikâyenin yazarı yazdı: küçük "Yazar" etiketi. */
  byAuthor: boolean;
  sending: boolean;
  highlight: boolean;
  /** Kök satırının üstünde thread'leri ayıran hairline. */
  divider: boolean;
  menu: MenuItem[];
  /** Aksiyon satırı ve sağdaki beğeni (gönderilirken yok). */
  actions?: ReactNode;
  like?: ReactNode;
};

/**
 * Tek yorum satırı. Kök: 32 avatar; yanıt: kökün metin hizasında tek girinti, 24 avatar,
 * daha küçük metin, çizgisiz. Künye tek satır: ad · Sadık Okur · Yazar · zaman.
 * Profil avatar ya da ada dokunarak açılır; Sil / Şikâyet et uzun basışta ve "⋯"de.
 */
export const CommentRow = memo(function CommentRow(props: Props) {
  const { comment, variant, sending } = props;
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const openMention = useOpenMention();
  const reply = variant === 'reply';
  const name = comment.user.displayName || comment.user.username || t('common.anonymous');
  const openProfile = () => {
    if (comment.userId) router.push(`/user/${comment.userId}` as never);
  };

  return (
    <CommentMenu items={sending ? [] : props.menu}>
      <View
        style={[
          styles.row,
          reply ? styles.reply : styles.root,
          props.divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
          props.highlight && { backgroundColor: alpha(colors.primary, 0.08) },
          sending && styles.sending,
        ]}
      >
        <Pressable onPress={openProfile} hitSlop={4} accessibilityRole="link" accessibilityLabel={name} style={styles.avatar}>
          <Avatar uri={comment.user.profileImage} name={name} size={reply ? CommentLayout.replyAvatar : CommentLayout.rootAvatar} />
        </Pressable>
        <View style={styles.body}>
          <View style={styles.meta}>
            <Pressable onPress={openProfile} style={styles.nameWrap}>
              <Text variant={reply ? 'labelSm' : 'label'} numberOfLines={1}>{name}</Text>
            </Pressable>
            <LoyalReaderBadge storyId={comment.storyId} userId={comment.userId || comment.user.id} />
            {props.byAuthor ? (
              <View style={[styles.badge, { backgroundColor: alpha(colors.primary, 0.12) }]}>
                <Text variant="labelSm" color={colors.primary} style={styles.badgeText}>{t('reader.paragraphSheet.author')}</Text>
              </View>
            ) : null}
            <Text variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.time}>
              {sending ? t('commentsScreen.sending') : `· ${formatRelativeTime(comment.createdAt)}`}
            </Text>
          </View>
          {comment.paragraphExcerpt && !reply ? (
            <Text style={[styles.quote, { color: colors.textSecondary, borderLeftColor: colors.border }]} numberOfLines={3}>
              “{comment.paragraphExcerpt}”
            </Text>
          ) : null}
          <Text variant="body" style={reply && styles.replyText}>
            {renderMentionText(comment.content, colors.primary, openMention)}
          </Text>
          {sending ? null : props.actions}
        </View>
        {sending ? null : props.like}
      </View>
    </CommentMenu>
  );
});

const styles = StyleSheet.create({
  // Vurgu zemini kenara yapışmasın: satır yanlara taşar, içerik aynı hizada kalır.
  row: { flexDirection: 'row', gap: CommentLayout.gap, borderRadius: Radius.sm, marginHorizontal: -Spacing.sm, paddingHorizontal: Spacing.sm },
  root: { paddingTop: Spacing.md, paddingBottom: Spacing.xs },
  reply: { marginLeft: CommentLayout.replyIndent - Spacing.sm, paddingTop: Spacing.xs, paddingBottom: Spacing.xxs },
  sending: { opacity: 0.55 },
  avatar: { alignSelf: 'flex-start' },
  body: { flex: 1, minWidth: 0 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 20 },
  nameWrap: { flexShrink: 1 },
  badge: { height: 18, paddingHorizontal: 6, borderRadius: Radius.xs, justifyContent: 'center' },
  badgeText: { fontSize: 10.5, lineHeight: 14 },
  time: { flexShrink: 0 },
  // Yanıt metni bir kademe küçük (oran >= 1.3, Türkçe aksanlar kırpılmaz).
  replyText: { fontSize: 14, lineHeight: 20 },
  // Paragraf yorumu (paragrafı metinde kaybolmuş): hangi satıra yazıldığı alıntıyla.
  quote: {
    fontFamily: Fonts.serifItalic, fontSize: 14, lineHeight: 20,
    borderLeftWidth: 2, paddingLeft: Spacing.sm, marginVertical: Spacing.xxs,
  },
});
