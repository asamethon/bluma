/**
 * Yazara Sor uçları (docs/AKIS-API.md). Yalnız ağ; durum ve iyimser
 * güncellemeler questionActions.ts'te.
 */
import { FEED_API_URL } from '@/constants/config';
import { createFeedHttp } from '@/features/feed/services/feedHttp';
import type { Post, ReportReason } from '@/features/feed/types';
import { getAuth, getIdToken } from '@react-native-firebase/auth';
import type { InboxPage, Question, QuestionBox, QuestionSettings, QuestionStatus, SettingsPatch } from '../types';

const request = createFeedHttp({
  baseUrl: FEED_API_URL,
  getToken: async forceRefresh => {
    const user = getAuth().currentUser;
    return user ? getIdToken(user, forceRefresh) : null;
  },
});

const required = { auth: 'required' as const };
const id = (value: string) => encodeURIComponent(value);

export const questionsApi = {
  box: (userId: string) => request<QuestionBox>('GET', `/v1/users/${id(userId)}/question-box`, { auth: 'optional' }),
  ask: (userId: string, body: string, anonymous: boolean) =>
    request<{ question: Pick<Question, 'id' | 'anonymous' | 'createdAt'> }>(
      'POST', `/v1/users/${id(userId)}/questions`, { body: { body, anonymous }, ...required }),
  settings: () => request<QuestionSettings>('GET', '/v1/me/question-settings', required),
  saveSettings: (patch: SettingsPatch) =>
    request<QuestionSettings>('PUT', '/v1/me/question-settings', { body: patch, ...required }),
  inbox: (status: QuestionStatus, cursor: string | null) =>
    request<InboxPage>('GET', '/v1/questions/inbox', { query: { status, cursor }, ...required }),
  answer: (questionId: string, body: string) =>
    request<{ post: Post }>('POST', `/v1/questions/${id(questionId)}/answer`, { body: { body }, ...required }),
  remove: (questionId: string) => request<void>('DELETE', `/v1/questions/${id(questionId)}`, required),
  report: (questionId: string, reason: ReportReason) =>
    request<{ ok: true }>('POST', `/v1/questions/${id(questionId)}/report`, { body: { reason }, ...required }),
};
