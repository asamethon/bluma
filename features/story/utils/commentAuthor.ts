import type { Comment } from '@/types';

/** Yanıtlanan yorumun yazarının adı (yanıtlar dahil arar). */
export const findAuthorName = (comments: readonly Comment[], id: string | null): string | undefined => {
  if (!id) return undefined;
  return comments.reduce<string | undefined>((found, comment) => (
    found || (comment.id === id ? comment.user.displayName : findAuthorName(comment.replies || [], id))
  ), undefined);
};
