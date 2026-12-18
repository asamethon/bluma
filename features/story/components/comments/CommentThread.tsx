import type { MenuItem } from '@/components/ui/MenuButton';
import { useAppSelector } from '@/store/hooks';
import type { Comment } from '@/types';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ThreadRow } from '../../utils/commentThreads';
import { CommentActions, CommentLike } from './CommentActions';
import { CommentRow } from './CommentRow';
import { RepliesToggle } from './RepliesToggle';

type Props = {
  row: ThreadRow['type'];
  /** Kök ya da yanıt satırında yorum; "N yanıtı gör" satırında thread kökünün kimliği. */
  comment?: Comment;
  rootId: string;
  hidden: number;
  expanded: boolean;
  liked: boolean;
  likes: number;
  sending: boolean;
  highlight: boolean;
  divider: boolean;
  onLike: (comment: Comment, was: boolean) => void;
  onReply: (comment: Comment) => void;
  onDelete: (comment: Comment) => void;
  onReport: (comment: Comment) => void;
  onToggle: (rootId: string) => void;
};

/**
 * Thread'in tek satırı (liste düz satırlardan oluşur, bkz. threadRows): kök yorum,
 * yanıt ya da katlama düğmesi. Menü yetkisi en alttaki seçicilerden: kendi yorumu ya
 * da hikâyenin yazarıysa Sil; başkasınınsa Şikâyet et.
 */
export const CommentThreadRow = memo(function CommentThreadRow(props: Props) {
  const { t } = useTranslation();
  const viewerId = useAppSelector(state => (state.auth.isGuest ? undefined : state.auth.user?.id));
  const authorId = useAppSelector(state => state.story.storyCommentsAuthorId);
  const { comment } = props;

  if (props.row === 'toggle' || !comment) {
    return <RepliesToggle hidden={props.hidden} expanded={props.expanded} onPress={() => props.onToggle(props.rootId)} />;
  }
  const reply = props.row === 'reply';
  const own = !!viewerId && comment.userId === viewerId;
  const menu: MenuItem[] = [
    ...(own || (viewerId && viewerId === authorId)
      ? [{ id: 'delete', label: t('common.delete'), symbol: 'trash', destructive: true, onPress: () => props.onDelete(comment) }]
      : []),
    ...(!own ? [{ id: 'report', label: t('reader.paragraphSheet.report'), symbol: 'flag', onPress: () => props.onReport(comment) }] : []),
  ];

  return (
    <CommentRow
      comment={comment}
      variant={reply ? 'reply' : 'root'}
      byAuthor={!!authorId && comment.userId === authorId}
      sending={props.sending}
      highlight={props.highlight}
      divider={props.divider}
      menu={menu}
      actions={<CommentActions reply={reply} menu={menu} onReply={() => props.onReply(comment)} />}
      like={<CommentLike liked={props.liked} count={props.likes} reply={reply} onPress={() => props.onLike(comment, props.liked)} />}
    />
  );
});
