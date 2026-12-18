import { store } from '@/store';
import { moderationActions } from '@/store/moderationStore';
import { commentLikesLoaded, patchStory } from '@/store/slices/storySlice';
import type { Comment } from '@/types';
import { logger } from '@/utils/logger';
import { collection, getFirestore, limit, onSnapshot, orderBy, query } from '@react-native-firebase/firestore';
import { flattenThreads } from '../../utils/commentThreads';
import { loadLikedComments } from '../paragraphComments';
import { getStoryForShelf } from '../storyReads';
import { getUserById } from '../userCache';

const PAGE_SIZE = 50;
// Odaklı açılışta (bildirim, prömiyer kökü) hedef ilk sayfada değilse sayfa ikiye katlanarak büyür.
const FOCUS_MAX_PAGE = 800;
const listener = {
  pageSize: PAGE_SIZE, storyId: null as string | null, focusId: null as string | null,
  unsubscribe: null as (() => void) | null,
  /** Beğeni kaydı okunmuş yorumlar (dinleyici ömrü boyunca tekrar okunmaz). */
  checked: new Set<string>(),
};
const emptyUser = { id: '', email: '', displayName: '', authProvider: 'email' as const };

async function enrichComments(documents: any[]) {
  return Promise.all(documents.map(async item => {
    const data = item.data() as Comment;
    const user = data.userId ? await getUserById(data.userId) : null;
    return { ...data, id: item.id, user: user || emptyUser, replies: [] } as Comment;
  }));
}

/** İki seviye (bkz. utils/commentThreads): eski derin zincirler kök atasına bağlanır. */
function buildThreads(comments: Comment[]) {
  return moderationActions.filterBlocked(flattenThreads(comments)).map(comment => ({
    ...comment,
    replies: comment.replies ? moderationActions.filterBlocked(comment.replies) : comment.replies,
  }));
}

/** Okurun beğenileri: yalnız henüz bakılmamış yorumlar için `likes/{uid}` okunur. */
function loadLikes(storyId: string, comments: readonly Comment[]) {
  const { user, isGuest } = store.getState().auth;
  const unchecked = comments.map(comment => comment.id).filter(id => !listener.checked.has(id));
  if (!user?.id || isGuest || !unchecked.length) return;
  unchecked.forEach(id => listener.checked.add(id));
  void loadLikedComments(storyId, unchecked, user.id).then(ids => {
    if (ids.length && listener.storyId === storyId) store.dispatch(commentLikesLoaded(ids));
  });
}

/**
 * `focusId` verilirse o yorum yüklenene kadar sayfa büyütülür: örn. prömiyer kökü sohbetin
 * başlangıç saatini taşır, yanıtları ondan yeni olduğundan 50+ mesajda ilk sayfaya sığmaz
 * (kök gelmeyince yanıtlar yetim sayılıp gizlenir, liste boş görünürdü).
 */
export function setupCommentsListener(storyId: string, pageSize = PAGE_SIZE, focusId?: string) {
  if (listener.unsubscribe && listener.storyId === storyId && listener.pageSize === pageSize) return;
  listener.unsubscribe?.();
  if (listener.storyId !== storyId) {
    listener.focusId = focusId ?? null;
    listener.checked.clear();
    store.dispatch(patchStory({ likedComments: {}, storyCommentsAuthorId: null }));
    void getStoryForShelf(storyId).then(story => {
      if (listener.storyId === storyId) store.dispatch(patchStory({ storyCommentsAuthorId: story?.authorId ?? null }));
    });
  }
  listener.storyId = storyId;
  listener.pageSize = pageSize;
  try {
    const source = query(
      collection(getFirestore(), 'stories', storyId, 'comments'),
      orderBy('createdAt', 'desc'),
      limit(pageSize + 1),
    );
    listener.unsubscribe = onSnapshot(source, snapshot => {
      const hasMore = snapshot.docs.length > pageSize;
      const documents = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
      const focusId = listener.focusId;
      if (focusId && hasMore && pageSize < FOCUS_MAX_PAGE && !documents.some(item => item.id === focusId)) {
        setupCommentsListener(storyId, pageSize * 2);
        return;
      }
      listener.focusId = null;
      void enrichComments(documents).then(comments => {
        store.dispatch(patchStory({ storyComments: buildThreads(comments), storyCommentsHasMore: hasMore }));
        loadLikes(storyId, comments);
      });
    }, error => logger.error('Comments listener error:', error));
  } catch (error) {
    logger.error('Setup comments listener error:', error);
  }
}

export function loadMoreComments() {
  if (listener.storyId) setupCommentsListener(listener.storyId, listener.pageSize + PAGE_SIZE);
}

export function cleanupCommentsListener() {
  listener.unsubscribe?.();
  listener.unsubscribe = null;
  listener.storyId = null;
  listener.focusId = null;
  listener.pageSize = PAGE_SIZE;
  listener.checked.clear();
  store.dispatch(patchStory({ storyComments: [], storyCommentsHasMore: false, likedComments: {}, storyCommentsAuthorId: null }));
}
