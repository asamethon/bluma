/**
 * Prömiyer uçları (docs/AKIS-API.md, PR 4.8) ve bölüm bitişi (PR 4.2). Yalnız ağ;
 * durum ve iyimser güncellemeler premiereActions.ts'te.
 */
import { FEED_API_URL } from '@/constants/config';
import { createFeedHttp } from '@/features/feed/services/feedHttp';
import type { ReportReason } from '@/features/feed/types';
import { getAuth, getIdToken } from '@react-native-firebase/auth';
import type { MessagesPage, PremiereMessage, PremiereSummary, RoomView } from '../types';

const request = createFeedHttp({
  baseUrl: FEED_API_URL,
  getToken: async forceRefresh => {
    const user = getAuth().currentUser;
    return user ? getIdToken(user, forceRefresh) : null;
  },
});

const required = { auth: 'required' as const };
const room = (chapterId: string) => `/v1/premieres/${encodeURIComponent(chapterId)}`;

export type MessageInput = { body: string; quoteText?: string; paragraphKey?: string };

export const premiereApi = {
  room: (chapterId: string) => request<RoomView>('GET', room(chapterId), required),
  messages: (chapterId: string, after: string | null) =>
    request<MessagesPage>('GET', `${room(chapterId)}/messages`, { query: { after }, ...required }),
  send: (chapterId: string, input: MessageInput) =>
    request<{ message: PremiereMessage }>('POST', `${room(chapterId)}/messages`, { body: input, ...required }),
  remove: (chapterId: string, id: string) =>
    request<void>('DELETE', `${room(chapterId)}/messages/${encodeURIComponent(id)}`, required),
  report: (chapterId: string, id: string, reason: ReportReason) =>
    request<{ ok: true }>('POST', `${room(chapterId)}/messages/${encodeURIComponent(id)}/report`,
      { body: { reason }, ...required }),
  summary: (chapterId: string) => request<PremiereSummary>('GET', `${room(chapterId)}/summary`, required),
  finish: (chapterId: string, storyId: string) =>
    request<{ finishCount: number; firstReaderRank?: number }>(
      'POST', `/v1/chapters/${encodeURIComponent(chapterId)}/finish`, { body: { storyId }, ...required }),
};
