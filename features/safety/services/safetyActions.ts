/**
 * Güvenlik aksiyonları: ⋯ menüsü, sessize alma (+ "Geri al"), engelleme,
 * şikâyet, Sessize Alınanlar listesi. Optimistic: liste/ekran anında değişir,
 * istek arka planda gider, hata olursa geri alınır ve toast'ta söylenir.
 */
import i18n from '@/i18n';
import * as Clipboard from 'expo-clipboard';
import { getUserById } from '@/features/auth/services/userCache';
import { feedActions } from '@/features/feed/services/feedActions';
import { feedApi } from '@/features/feed/services/feedApi';
import { postShareUrl } from '@/features/feed/services/sharePost';
import type { FeedUser, Post, ReplyPolicy, ReportReason } from '@/features/feed/types';
import { store } from '@/store';
import { moderationActions } from '@/store/moderationStore';
import { postUpserted, postsRemoved } from '@/store/slices/feedSlice';
import {
  type SafetySheet, type SafetyUndo, blockedFailed, blockedReceived, blockedRequested, blockedUserRemoved,
  muteTagSet, muteUserSet, mutesFailed, mutesReceived, mutesRequested, sheetClosed, sheetOpened, toastShown,
} from '@/store/slices/safetySlice';
import { logger } from '@/utils/logger';

const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);
const handle = (user: FeedUser) => (user.username ? `@${user.username}` : user.displayName);
const toast = (message: string, undo?: SafetyUndo) => store.dispatch(toastShown(message, undo));
const failed = (error: unknown) => {
  logger.debug('[safety] aksiyon geri alındı:', error);
  toast(t('safety.toast.failed'));
};

async function muteUser(user: FeedUser) {
  store.dispatch(muteUserSet({ user, on: true }));
  toast(t('safety.toast.mutedUser', { handle: handle(user) }), { type: 'unmuteUser', user });
  try {
    await feedActions.muteUser(user.id);
  } catch (error) {
    store.dispatch(muteUserSet({ user, on: false }));
    failed(error);
  }
}

async function muteTag(tag: string) {
  store.dispatch(muteTagSet({ tag, on: true }));
  toast(t('safety.toast.mutedTag', { tag }), { type: 'unmuteTag', tag });
  try {
    await feedActions.muteTag(tag);
  } catch (error) {
    store.dispatch(muteTagSet({ tag, on: false }));
    failed(error);
  }
}

/** Sessizden çıkar (liste satırı ya da toast'taki "Geri al"). Akış bir sonraki yenilemede geri doldurur. */
async function unmute(undo: SafetyUndo) {
  const isUser = undo.type === 'unmuteUser';
  if (isUser) store.dispatch(muteUserSet({ user: undo.user, on: false }));
  else store.dispatch(muteTagSet({ tag: undo.tag, on: false }));
  try {
    await (isUser ? feedActions.unmuteUser(undo.user.id) : feedActions.unmuteTag(undo.tag));
  } catch (error) {
    if (isUser) store.dispatch(muteUserSet({ user: undo.user, on: true }));
    else store.dispatch(muteTagSet({ tag: undo.tag, on: true }));
    failed(error);
  }
}

/** Engel Firestore'da (users/{uid}/blocked); Akış sunucusu senkronla görür. Gönderileri hemen düşer. */
async function block(user: FeedUser) {
  store.dispatch(postsRemoved({ authorId: user.id }));
  const result = await moderationActions.blockUser(user.id);
  if (result.success) toast(t('safety.toast.blocked', { handle: handle(user) }));
  else failed(result.error);
  return result.success;
}

async function unblock(user: FeedUser) {
  store.dispatch(blockedUserRemoved(user.id));
  const result = await moderationActions.unblockUser(user.id);
  if (!result.success) {
    failed(result.error);
    void loadBlocked();
  }
}

async function report(postId: string, reason: ReportReason, note: string) {
  try {
    await feedActions.report(postId, reason, note.trim() || undefined);
    return true;
  } catch (error) {
    failed(error);
    return false;
  }
}

async function setReplyPolicy(postId: string, replyPolicy: ReplyPolicy) {
  const post = store.getState().feed.posts[postId];
  if (!post || post.replyPolicy === replyPolicy) return;
  store.dispatch(postUpserted({ ...post, replyPolicy }));
  try {
    await feedApi.setReplyPolicy(postId, replyPolicy);
  } catch (error) {
    store.dispatch(postUpserted(post));
    failed(error);
  }
}

async function deletePost(postId: string) {
  try {
    await feedActions.deletePost(postId);
    toast(t('safety.toast.deleted'));
  } catch (error) {
    failed(error);
  }
}

async function loadMutes() {
  if (store.getState().safety.mutes.status === 'loading') return;
  store.dispatch(mutesRequested());
  try {
    store.dispatch(mutesReceived(await feedApi.mutes()));
  } catch (error) {
    logger.debug('[safety] sessize alınanlar yüklenemedi:', error);
    store.dispatch(mutesFailed());
  }
}

/** Engellenenler: kimlikler moderation dilimimde, profiller kullanıcı önbelleğinden. */
async function loadBlocked() {
  store.dispatch(blockedRequested());
  try {
    await moderationActions.loadBlockedUsers();
    const ids = store.getState().moderation.blockedUserIds;
    const users = await Promise.all(ids.map(getUserById));
    // Profil Firestore'da yoksa Akış'ta görülen künyeye düş (ör. yalnız Akış'ta var olan hesap).
    const seen = new Map(Object.values(store.getState().feed.posts).map(p => [p.author.id, p.author]));
    const unknown = (id: string): FeedUser => ({ id, username: null, displayName: t('safety.muted.unknownUser'), profileImage: null });
    store.dispatch(blockedReceived(users.map((u, i) => (u
      ? { id: u.id, username: u.username ?? null, displayName: u.displayName, profileImage: u.profileImage ?? null }
      : seen.get(ids[i]) ?? unknown(ids[i])))));
  } catch (error) {
    logger.debug('[safety] engellenenler yüklenemedi:', error);
    store.dispatch(blockedFailed());
  }
}

async function copyLink(post: Post) {
  try {
    await Clipboard.setStringAsync(postShareUrl(post));
    toast(t('safety.toast.linkCopied'));
  } catch (error) {
    failed(error);
  }
}

/** Sayfa tamamen kapanınca çalışacak aksiyon (paylaşım sayfası gibi sistem ekranları kapanan modalın üstünde açılamaz). */
let afterClose: (() => void) | null = null;

export const safetyActions = {
  open: (sheet: SafetySheet) => store.dispatch(sheetOpened(sheet)),
  close: () => store.dispatch(sheetClosed()),
  closeThen(action: () => void) {
    afterClose = action;
    store.dispatch(sheetClosed());
  },
  /** Sheet'in onClosed'ı çağırır. */
  runAfterClose() {
    const action = afterClose;
    afterClose = null;
    action?.();
  },
  copyLink, muteUser, muteTag, unmute, block, unblock, report, setReplyPolicy, deletePost, loadMutes, loadBlocked,
};
