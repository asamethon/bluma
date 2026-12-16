import { logger } from '@/utils/logger';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { QuestionSettings } from '../types';

// Yazara Sor ölçümü (docs/V4-FAZ4-PLANI.md §9). Fire-and-forget; soru ve yanıt metni asla gönderilmez.
const log = (name: string, params: Record<string, string | number> = {}) => {
  logger.debug('[analytics]', name, params);
  logEvent(getAnalytics(), name, params).catch(() => {});
};
const bit = (value: boolean) => (value ? 1 : 0);

export const questionEvents = {
  ask: (anonymous: boolean) => log('question_ask', { anonymous: bit(anonymous) }),
  answer: () => log('question_answer'),
  remove: () => log('question_delete'),
  report: () => log('question_report'),
  settings: (s: Pick<QuestionSettings, 'enabled' | 'allowAnonymous' | 'followersOnly'>) => log('question_box_settings', {
    enabled: bit(s.enabled), anonymous: bit(s.allowAnonymous), followers_only: bit(s.followersOnly),
  }),
};
