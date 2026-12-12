import { FeedApiError } from '@/features/feed/services/feedHttp';
import type { ReportReason } from '@/features/feed/types';
import { store } from '@/store';
import {
  messageAdded, messageHidden, messageRemoved, messageSettled, messagesReceived, roomFailed, roomReceived,
  roomRequested, summaryFailed, summaryReceived, summaryRequested,
} from '@/store/slices/premiereSlice';
import { logger } from '@/utils/logger';
import type { PremiereMessage } from '../types';
import { lastServerId, PENDING_PREFIX } from '../utils/messages';
import { premiereApi, type MessageInput } from './premiereApi';
import { rememberHidden, restoreHidden } from './hiddenMessages';
import { loadPremiereMoment } from './premiereMoment';
import { trackPremiereLockedView, trackPremiereMessage } from './premiereEvents';
import { viewerKey } from './viewerKey';

const code = (error: unknown) => (error instanceof FeedApiError ? error.code : 'network');
const inFlight = new Set<string>();
const lockedSeen = new Set<string>();
const counter = { pending: 0 };

/**
 * Odanın görünümü. Kilit/kapanış ve oda yokluğu store'a durum olarak yazılır.
 * `fromRoom`: oda ekranından okundu; kilitli görüntüleme yalnız o zaman ölçülür
 * (Akış kartının ön yüklemesi saymaz).
 */
async function loadRoom(chapterId: string, fromRoom = false) {
  store.dispatch(roomRequested(chapterId));
  if (fromRoom) void restoreHidden(chapterId);
  try {
    const view = await premiereApi.room(chapterId);
    store.dispatch(roomReceived(view));
    if (fromRoom && view.state === 'locked' && !lockedSeen.has(viewerKey(chapterId))) {
      lockedSeen.add(viewerKey(chapterId));
      trackPremiereLockedView();
    }
  } catch (error) {
    const reason = code(error);
    const status = reason === 'premiere_disabled' ? 'disabled' : reason === 'premiere_not_found' ? 'missing' : 'error';
    if (status === 'error') logger.warn('Prömiyer odası okunamadı', reason);
    store.dispatch(roomFailed({ chapterId, status }));
  }
}

/** Yoklama: ilk çağrı son 50, sonra `after` ile yeniler. Aynı oda için üst üste istek atılmaz. */
async function pollMessages(chapterId: string) {
  if (inFlight.has(chapterId)) return;
  inFlight.add(chapterId);
  try {
    const after = lastServerId(store.getState().premiere.messages[chapterId] ?? []);
    const page = await premiereApi.messages(chapterId, after);
    store.dispatch(messagesReceived({ chapterId, page }));
  } catch (error) {
    // Kilit ya da kapanış: odanın durumunu yeniden oku (ekran ona göre döner).
    if (['locked', 'room_closed', 'premiere_not_found', 'premiere_disabled'].includes(code(error))) {
      await loadRoom(chapterId);
    }
  } finally {
    inFlight.delete(chapterId);
  }
}

export type SendResult = 'ok' | 'rate_limited' | 'closed' | 'failed';

/** İyimser gönderim: satır hemen eklenir, hata olursa geri alınır. */
async function send(chapterId: string, input: MessageInput, me: PremiereMessage['user'], isAuthor: boolean): Promise<SendResult> {
  counter.pending += 1;
  const pendingId = `${PENDING_PREFIX}${counter.pending}`;
  store.dispatch(messageAdded({ chapterId, message: {
    id: pendingId, user: me, body: input.body, quoteText: input.quoteText ?? null, paragraphKey: input.paragraphKey ?? null,
    createdAt: new Date().toISOString(), isAuthor, isLoyalReader: false, mine: true,
  } }));
  try {
    const { message } = await premiereApi.send(chapterId, input);
    store.dispatch(messageSettled({ chapterId, pendingId, message }));
    trackPremiereMessage(!!input.quoteText, isAuthor ? 'author' : 'reader');
    return 'ok';
  } catch (error) {
    store.dispatch(messageRemoved({ chapterId, id: pendingId }));
    const reason = code(error);
    if (reason === 'room_closed' || reason === 'locked') {
      void loadRoom(chapterId);
      return 'closed';
    }
    return reason === 'rate_limited' ? 'rate_limited' : 'failed';
  }
}

/** Kendi mesajını (yazar her mesajı) siler; iyimser, hatada geri gelir. */
async function remove(chapterId: string, message: PremiereMessage): Promise<boolean> {
  store.dispatch(messageRemoved({ chapterId, id: message.id }));
  try {
    await premiereApi.remove(chapterId, message.id);
    return true;
  } catch (error) {
    store.dispatch(messageAdded({ chapterId, message }));
    if (code(error) === 'room_closed') void loadRoom(chapterId);
    return false;
  }
}

/** Şikâyet: mesaj kişiden hemen gizlenir; gönderilemezse geri gelir. */
async function report(chapterId: string, id: string, reason: ReportReason): Promise<boolean> {
  store.dispatch(messageHidden({ chapterId, id, hidden: true }));
  try {
    await premiereApi.report(chapterId, id, reason);
    rememberHidden(chapterId, id);
    return true;
  } catch {
    store.dispatch(messageHidden({ chapterId, id, hidden: false }));
    return false;
  }
}

async function loadSummary(chapterId: string) {
  store.dispatch(summaryRequested(chapterId));
  try {
    const summary = await premiereApi.summary(chapterId);
    store.dispatch(summaryReceived(summary));
    void loadPremiereMoment(summary.storyId, chapterId, summary.topParagraph);
  } catch (error) {
    logger.warn('Prömiyer özeti okunamadı', code(error));
    store.dispatch(summaryFailed(chapterId));
  }
}

export const premiereActions = { loadRoom, pollMessages, send, remove, report, loadSummary };
