import i18n from '@/i18n';
import { logger } from '@/utils/logger';
import { doc, getDoc, getFirestore } from '@react-native-firebase/firestore';
import { createNotification } from './notificationRepository';

/** Paragraf yorumunun bildirimi okuyucuda o satıra götürür (notificationTarget). */
export type ParagraphLink = { chapterId: string; paragraphKey: string };

async function profileImage(userId: string) {
  try {
    const snapshot = await getDoc(doc(getFirestore(), 'users', userId));
    return snapshot.exists() ? snapshot.data()?.profileImage : undefined;
  } catch {
    // Profil görseli okunamasa da bildirim gönderilir.
    return undefined;
  }
}

export const storyLikeNotificationId = (storyId: string, likerId: string) => `storyLike_${storyId}_${likerId}`;

export async function createLikeNotification(
  likerId: string,
  storyOwnerId: string,
  likerName: string,
  storyTitle: string,
  storyId: string,
  isConversation = false,
) {
  try {
    const messageKey = isConversation ? 'notifications.conversationLikedMessage' : 'notifications.storyLikedMessage';
    const params: Record<string, string> = isConversation
      ? { name: likerName, conversation: storyTitle }
      : { name: likerName, story: storyTitle };
    return createNotification({
      userId: storyOwnerId,
      senderId: likerId,
      type: 'like',
      title: i18n.t('notifications.newLikeTitle'),
      message: i18n.t(messageKey, params),
      data: {
        storyId,
        storyTitle,
        likerProfileImage: await profileImage(likerId),
        i18n: { titleKey: 'notifications.newLikeTitle', messageKey, params },
      },
      isRead: false,
    // Beğen → geri al → tekrar beğen ikinci bildirim göndermesin: kimlik beğenen
    // başına sabit; kural var olan bildirimin üstüne yazmayı reddeder.
    }, storyLikeNotificationId(storyId, likerId));
  } catch (error) {
    logger.error('Create like notification error:', error);
  }
}

export async function createCommentNotification(
  commenterId: string,
  storyOwnerId: string,
  commenterName: string,
  storyTitle: string,
  storyId: string,
  commentText: string,
  commentId: string,
  parentId?: string,
  chapterIndex?: number,
  paragraph?: ParagraphLink,
) {
  try {
    const titleKey = parentId ? 'notifications.commentReplyTitle' : 'notifications.newCommentTitle';
    const messageKey = parentId ? 'notifications.commentReplyMessage' : 'notifications.storyCommentMessage';
    const params = { name: commenterName, story: storyTitle };
    return createNotification({
      userId: storyOwnerId,
      senderId: commenterId,
      type: 'comment',
      title: i18n.t(titleKey),
      message: i18n.t(messageKey, params),
      data: {
        storyId,
        storyTitle,
        commentText,
        commentId,
        ...(parentId ? { parentId } : {}),
        ...(chapterIndex !== undefined ? { chapterIndex: String(chapterIndex) } : {}),
        ...(paragraph ?? {}),
        commenterProfileImage: await profileImage(commenterId),
        i18n: { titleKey, messageKey, params },
      },
      isRead: false,
    });
  } catch (error) {
    logger.error('Create comment notification error:', error);
  }
}

export async function createMentionNotification(
  mentionerId: string,
  mentionedId: string,
  mentionerName: string,
  storyTitle: string,
  storyId: string,
  commentText: string,
  commentId: string,
  chapterIndex?: number,
  paragraph?: ParagraphLink,
) {
  try {
    const titleKey = 'notifications.mentionTitle';
    const messageKey = 'notifications.mentionMessage';
    const params = { name: mentionerName, story: storyTitle };
    return createNotification({
      userId: mentionedId,
      senderId: mentionerId,
      type: 'mention',
      title: i18n.t(titleKey),
      message: i18n.t(messageKey, params),
      data: {
        storyId,
        storyTitle,
        commentText,
        commentId,
        ...(chapterIndex !== undefined ? { chapterIndex: String(chapterIndex) } : {}),
        ...(paragraph ?? {}),
        commenterProfileImage: await profileImage(mentionerId),
        i18n: { titleKey, messageKey, params },
      },
      isRead: false,
    });
  } catch (error) {
    logger.error('Create mention notification error:', error);
  }
}

export function createWelcomeNotification(userId: string, userName: string) {
  const params = { name: userName };
  return createNotification({
    userId,
    senderId: userId,
    type: 'welcome',
    title: i18n.t('notifications.welcomeTitle'),
    message: i18n.t('notifications.welcomeMessage', params),
    data: { i18n: { titleKey: 'notifications.welcomeTitle', messageKey: 'notifications.welcomeMessage', params } },
    isRead: false,
  });
}
