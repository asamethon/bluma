import { shortTimeAgo } from '@/utils/time';
import type { Notification } from '@/types';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

type Meta = { icon: ComponentProps<typeof Ionicons>['name']; color: string };
const DEFAULT_META: Meta = { icon: 'notifications', color: '#7057D9' };
const META: Partial<Record<Notification['type'], Meta>> = {
  follow: { icon: 'person-add', color: '#7057D9' },
  follow_request: { icon: 'person-add', color: '#7057D9' },
  follow_accepted: { icon: 'checkmark-circle', color: '#4CAF50' },
  like: { icon: 'heart', color: '#DE5B88' },
  comment: { icon: 'chatbubble-ellipses', color: '#2196F3' },
  mention: { icon: 'at', color: '#E6B95C' },
  welcome: { icon: 'sparkles', color: '#E6B95C' },
  story_published: { icon: 'book', color: '#4CAF50' },
  new_chapter: { icon: 'library', color: '#4CAF50' },
  chapter_reminder: { icon: 'alarm', color: '#7057D9' },
  premiere_started: { icon: 'chatbubbles', color: '#348D6A' },
  premiere_summary: { icon: 'stats-chart', color: '#7057D9' },
  poll_result: { icon: 'stats-chart', color: '#7057D9' },
  question_received: { icon: 'chatbubble-ellipses', color: '#7057D9' },
  question_answered: { icon: 'chatbubble-ellipses', color: '#348D6A' },
  loyal_reader: { icon: 'ribbon', color: '#B98228' },
  chapter_postponed: { icon: 'calendar', color: '#E6B95C' },
  schedule_failed: { icon: 'alert-circle', color: '#CF5549' },
  milestone: { icon: 'trophy', color: '#E6B95C' },
  conversation_announcement: { icon: 'chatbubble-ellipses', color: '#2196F3' },
  board_post: { icon: 'create', color: '#2196F3' },
  announcement: { icon: 'megaphone', color: '#7057D9' },
  verify_email: { icon: 'mail', color: '#E6B95C' },
  report_resolved: { icon: 'shield-checkmark', color: '#7057D9' },
  post_reply: { icon: 'chatbubble', color: '#2196F3' },
  post_quote: { icon: 'chatbox-ellipses', color: '#2196F3' },
  post_mention: { icon: 'at', color: '#E6B95C' },
  post_like: { icon: 'heart', color: '#DE5B88' },
  post_repost: { icon: 'repeat', color: '#348D6A' },
};

export const notificationMeta = (type: Notification['type']) => META[type] || DEFAULT_META;

export const notificationTimeAgo = (timestamp: unknown) => shortTimeAgo(timestamp);
