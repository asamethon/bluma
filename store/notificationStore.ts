import {
  createFollowAcceptedNotification,
  createFollowNotification,
  createFollowRequestNotification,
} from '@/features/notifications/services/followNotifications';
import {
  cleanupNotificationsListener,
  initializeNotifications,
} from '@/features/notifications/services/notificationListener';
import {
  createNotification,
  deleteNotification,
  loadNotificationSettings,
  markAllAsRead,
  markAsRead,
  updateNotificationSettings,
} from '@/features/notifications/services/notificationRepository';
import { announceStory } from '@/features/notifications/services/storyAnnouncement';
import {
  createCommentNotification,
  createLikeNotification,
  createWelcomeNotification,
} from '@/features/notifications/services/storyNotifications';

export const notificationActions = {
  announceStory,
  cleanupNotificationsListener,
  createCommentNotification,
  createFollowAcceptedNotification,
  createFollowNotification,
  createFollowRequestNotification,
  createLikeNotification,
  createNotification,
  createWelcomeNotification,
  deleteNotification,
  initializeNotifications,
  loadNotificationSettings,
  markAllAsRead,
  markAsRead,
  updateNotificationSettings,
};
