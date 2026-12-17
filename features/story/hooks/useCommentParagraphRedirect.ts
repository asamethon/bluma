import type { Comment } from '@/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useEffect, useMemo } from 'react';

type Link = { index: number; anchor: string } | null;

const find = (list: readonly Comment[], id: string): Comment | null => {
  for (const comment of list) {
    if (comment.id === id) return comment;
    const reply = find(comment.replies ?? [], id);
    if (reply) return reply;
  }
  return null;
};

/**
 * Yorum listesi bir yoruma odaklı açıldıysa (eski bildirim, @etiket) ve o yorum
 * satırı yerinde duran bir paragraf yorumuysa: listede gizli olduğu için okuyucuya,
 * satırına ve sayfasına yönlendirilir. Okuyucudan geri düşüşte (`skip`) yapılmaz.
 */
export function useCommentParagraphRedirect(
  storyId: string,
  commentId: string | undefined,
  comments: readonly Comment[],
  linkOf: (comment: Comment) => Link,
  skip: boolean,
) {
  const router = useRouter();
  const link = useMemo(() => {
    const comment = !skip && commentId ? find(comments, commentId) : null;
    return comment ? linkOf(comment) : null;
  }, [commentId, comments, linkOf, skip]);
  const target = link && commentId
    ? `/story/${storyId}?chapter=${link.index}&paragraph=${encodeURIComponent(link.anchor)}&commentId=${encodeURIComponent(commentId)}`
    : null;

  useEffect(() => {
    if (target) router.replace(target as never);
  }, [router, target]);
}
