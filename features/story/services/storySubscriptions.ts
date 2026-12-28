import { store } from '@/store';
import { setStoryMuted, setStorySubscribed } from '@/store/slices/authorScheduleSlice';
import { logger } from '@/utils/logger';
import { loadStoryMute, writeStoryMute } from './storyMutes';
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';

/**
 * Hikâye aboneliği: "Yeni bölüm gelince haber ver" (`stories/{storyId}/subscribers/{uid}`,
 * deterministik kimlik, yalnız sahibi yazar; yazar duyuruda okur). Doküman varsa
 * abone. Yeni bölüm duyurusu aboneleri takipçiler ve 2+ kez açan okurlarla
 * birlikte alır (`storyAnnouncement`, sunucuda `chapterAnnounce.js`). Hikâyeyi
 * susturan (`storyMutes`) abone olsa da bildirim almaz; bölüm sonundaki kapatma
 * susturmayı da açar (`setStoryNotify`).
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
  if (!userId) return;
  // Satır susturmayı da bilmeli (kapalı hâl); menü açılınca da yeniden okunur.
  if (store.getState().authorSchedule.muted[storyId] === undefined) void loadStoryMute(storyId);
  if (store.getState().authorSchedule.subscribed[storyId] !== undefined) return;
  try {
    const subscribed = (await getDoc(subscriberRef(storyId, userId))).exists();
    store.dispatch(setStorySubscribed({ storyId, subscribed }));
  } catch (error) {
    // Okunamazsa abone değil sayılır: satır teklif eder, yazma zaten deterministik.
    logger.debug('Story subscription unavailable:', error);
    store.dispatch(setStorySubscribed({ storyId, subscribed: false }));
  }
}

/**
 * Bölüm sonu "Haber ver" anahtarı = bu hikâyenin yeni bölüm bildirimleri.
 * Açınca abonelik yazılır ve hikâye susturması (`storyMutes`, menüdeki anahtarla
 * aynı kayıt ve servis) kalkar; kapatınca abonelik silinir ve susturma açılır:
 * takipçi ya da 2+ kez okuyan da olsa yeni bölüm bildirimi gelmez.
 * İyimser: ikisi de anında store'a, yazımlar arka planda. Önce susturma yazılır
 * (asıl işi o görür); o düşerse ikisi de geri alınır. Abonelik yazımı düşerse
 * yalnız abonelik geri alınır (susturma doğru durumda kalır).
 */
export async function setStoryNotify(storyId: string, on: boolean, source: SubscribeSource): Promise<boolean> {
  const userId = signedInUserId();
  if (!userId) return false;
  const { subscribed, muted } = store.getState().authorSchedule;
  const wasSubscribed = subscribed[storyId] ?? false;
  const wasMuted = muted[storyId] ?? false;
  store.dispatch(setStorySubscribed({ storyId, subscribed: on }));
  store.dispatch(setStoryMuted({ storyId, muted: !on }));
  try {
    if (wasMuted !== !on) await writeStoryMute(userId, storyId, !on);
  } catch (error) {
    logger.warn('Story notify mute write failed:', error);
    store.dispatch(setStorySubscribed({ storyId, subscribed: wasSubscribed }));
    store.dispatch(setStoryMuted({ storyId, muted: wasMuted }));
    return false;
  }
  try {
    const ref = subscriberRef(storyId, userId);
    if (wasSubscribed !== on) await (on ? setDoc(ref, { createdAt: serverTimestamp(), src: source }) : deleteDoc(ref));
    return true;
  } catch (error) {
    logger.warn('Story subscription write failed:', error);
    store.dispatch(setStorySubscribed({ storyId, subscribed: wasSubscribed }));
    return false;
  }
}
