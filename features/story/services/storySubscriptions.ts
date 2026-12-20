import { store } from '@/store';
import { setStorySubscribed } from '@/store/slices/authorScheduleSlice';
import { logger } from '@/utils/logger';
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';

/**
 * Hikâye aboneliği: "Yeni bölüm gelince haber ver" (`stories/{storyId}/subscribers/{uid}`,
 * deterministik kimlik, yalnız sahibi yazar; yazar duyuruda okur). Doküman varsa
 * abone. Yeni bölüm duyurusu aboneleri takipçiler ve 2+ kez açan okurlarla
 * birlikte alır (`storyAnnouncement`, sunucuda `chapterAnnounce.js`). Hikâyeyi
 * susturan (`storyMutes`) abone olsa da bildirim almaz: push süzgeci push-worker'da,
 * liste süzgeci istemcide.
 */

/** Aboneliğin açıldığı yer (`story_subscribe.src`, dokümandaki `src`). */
export type SubscribeSource = 'chapter_end';

const subscriberRef = (storyId: string, userId: string) =>
  doc(getFirestore(), 'stories', storyId, 'subscribers', userId);

const signedInUserId = () => {
  const { user, isGuest } = store.getState().auth;
  return !isGuest && user?.id ? user.id : null;
};

/** Durumu oturum başına bir kez okur ve store'a yazar (misafirde okunmaz, çıkışta store sıfırlanır). */
export async function loadStorySubscription(storyId: string): Promise<void> {
  const userId = signedInUserId();
  if (!userId || store.getState().authorSchedule.subscribed[storyId] !== undefined) return;
  try {
    const subscribed = (await getDoc(subscriberRef(storyId, userId))).exists();
    store.dispatch(setStorySubscribed({ storyId, subscribed }));
  } catch (error) {
    // Okunamazsa abone değil sayılır: satır teklif eder, yazma zaten deterministik.
    logger.debug('Story subscription unavailable:', error);
    store.dispatch(setStorySubscribed({ storyId, subscribed: false }));
  }
}

/** Aç/kapa (iyimser: store anında değişir, yazma arka planda, hatada geri alınır). */
export async function setStorySubscription(storyId: string, on: boolean, source: SubscribeSource): Promise<boolean> {
  const userId = signedInUserId();
  if (!userId) return false;
  const before = store.getState().authorSchedule.subscribed[storyId] ?? false;
  if (before === on) return true;
  store.dispatch(setStorySubscribed({ storyId, subscribed: on }));
  try {
    const ref = subscriberRef(storyId, userId);
    if (on) await setDoc(ref, { createdAt: serverTimestamp(), src: source });
    else await deleteDoc(ref);
    return true;
  } catch (error) {
    logger.warn('Story subscription write failed:', error);
    store.dispatch(setStorySubscribed({ storyId, subscribed: before }));
    return false;
  }
}
