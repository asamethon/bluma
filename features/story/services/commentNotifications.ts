import i18n from '@/i18n';
import { store } from '@/store';
import { notificationActions } from '@/store/notificationStore';
import { createMentionNotification, type ParagraphLink } from '@/features/notifications/services/storyNotifications';
import { getUserByUsername } from '@/features/auth/services/userByUsername';
import { getCommentById } from './commentRecords';
import { getStoryById } from './storyApi';

// Yorum bildirimleri (yanıt / yazar ve @etiket). Asla await edilmez: çağıran `void` ile ateşler.

export async function notifyComment(
  storyId: string, commentId: string, parentId: string | undefined, content: string, chapterIndex?: number, paragraph?: ParagraphLink,
) {
  const user = store.getState().auth.user;
  if (!user) return;
  const [story, parent] = await Promise.all([
    getStoryById(storyId),
    parentId ? getCommentById(storyId, parentId) : Promise.resolve(null),
  ]);
  const recipientId = parentId ? parent?.userId : story?.authorId;
  if (!recipientId || recipientId === user.id) return;
  void notificationActions.createCommentNotification(
    user.id,
    recipientId,
    user.displayName || user.username || i18n.t('notifications.someone'),
    story?.title || i18n.t('common.story'),
    storyId,
    content,
    commentId,
    parentId,
    chapterIndex,
    paragraph,
  );
}

export async function notifyMentions(storyId: string, commentId: string, content: string, chapterIndex?: number, paragraph?: ParagraphLink) {
  try {
    const user = store.getState().auth.user;
    if (!user?.id) return;
    const matches = content.match(/@([a-zA-Z0-9_]+)/g);
    if (!matches) return;
    const usernames = Array.from(new Set(matches.map(m => m.slice(1).toLowerCase()))).slice(0, 10);
    if (usernames.length === 0) return;
    const story = await getStoryById(storyId);
    const storyTitle = story?.title || i18n.t('common.story');
    await Promise.all(
      usernames.map(async (username) => {
        try {
          // Tek arama noktası: eski adlara düşme mantığı da buradan gelsin,
          // yoksa ad değiştiren birine atılan etiket bildirim üretmez.
          const mentioned = await getUserByUsername(username);
          const mentionedId = mentioned?.id;
          if (!mentionedId || mentionedId === user.id) return;
          await createMentionNotification(
            user.id,
            mentionedId,
            user.displayName || user.username || '',
            storyTitle,
            storyId,
            content,
            commentId,
            chapterIndex,
            paragraph,
          );
        } catch {
          // ignore
        }
      }),
    );
  } catch {
    // ignore
  }
}
