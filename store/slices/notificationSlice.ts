import { unreadNotificationCount, visibleNotifications } from '@/features/notifications/utils/mutedNotifications';
import { Notification, NotificationSettings, PushPermission, PushPromptReason } from '@/types';
import { createSelector, createSlice, PayloadAction } from '@reduxjs/toolkit';

interface NotificationState {
  /** Firestore'daki son 50 bildirim, süzülmemiş. Liste ve rozet aşağıdaki seçicilerden okunur. */
  notifications: Notification[];
  /** Bildirimleri kapatılan hikâyeler (`users/{uid}/storyMutes`, canlı). */
  mutedStoryIds: string[];
  isLoading: boolean;
  settings: NotificationSettings | null;
  /** `null` = henüz okunmadı (şerit o sırada gösterilmez). */
  pushPermission: PushPermission | null;
  /**
   * Yumuşak izin kartı. `open` false olunca kart kapanma animasyonuna girer;
   * sistem penceresi ancak kart TAMAMEN kapandıktan sonra açılabilir.
   */
  pushPrompt: { reason: PushPromptReason; open: boolean; accepted: boolean } | null;
}

const initialState: NotificationState = {
  notifications: [],
  mutedStoryIds: [],
  isLoading: true,
  settings: null,
  pushPermission: null,
  pushPrompt: null,
};

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {
    patchNotification(state, action: PayloadAction<Partial<NotificationState>>) {
      Object.assign(state, action.payload);
    },
  },
});

type Root = { notification: NotificationState };
const rawNotifications = (state: Root) => state.notification.notifications;
const mutedStories = (state: Root) => state.notification.mutedStoryIds;

/** Listede görünenler: susturulan hikâyelerin duyuruları çıkar (utils/mutedNotifications). */
export const selectVisibleNotifications = createSelector([rawNotifications, mutedStories], visibleNotifications);

/** Okunmamış rozeti; listeyle aynı süzgeçten geçer. */
export const selectUnreadNotificationCount = createSelector([rawNotifications, mutedStories], unreadNotificationCount);

export const { patchNotification } = notificationSlice.actions;
export default notificationSlice.reducer;
