/**
 * Yazara Sor durumu ve iyimser güncellemeler (ağ: questionsApi.ts). Yazar demo
 * verisi açıkken (Native testler) hiçbir istek atılmaz; demo kayıtlar döner.
 */
import { FeedApiError } from '@/features/feed/services/feedHttp';
import type { Post, ReportReason } from '@/features/feed/types';
import { listKeys } from '@/features/feed/utils/listKeys';
import { store } from '@/store';
import { postPrepended, postsUpserted } from '@/store/slices/feedSlice';
import {
  boxFailed, boxReceived, boxRequested, inboxFailed, inboxReceived, inboxRequested, questionAnswered,
  questionLeftPending, questionRestored, settingsPatched, settingsReceived,
} from '@/store/slices/questionsSlice';
import { logger } from '@/utils/logger';
import type { AskError, AskResult, Question, QuestionStatus, SettingsPatch } from '../types';
import { demoAnswerPost, demoBox, demoFeedPosts, demoInbox, demoSettings } from '../utils/demo';
import { questionEvents } from './questionEvents';
import { questionsApi } from './questionsApi';

const ASK_ERRORS: readonly AskError[] = ['rate_limited', 'duplicate_question', 'links_not_allowed', 'too_long',
  'empty_body', 'questions_closed', 'followers_only', 'anonymous_disabled'];
const demo = () => store.getState().authorSchedule.demoSince != null;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Kendi yanıtın Takip, Senin İçin ve (yüklendiyse) profil Gönderiler'in başına. */
function prependAnswer(post: Post) {
  store.dispatch(postPrepended({ list: listKeys.following, post }));
  store.dispatch(postPrepended({ list: listKeys.forYou, post }));
  if (store.getState().feed.lists[listKeys.user(post.author.id)]) {
    store.dispatch(postPrepended({ list: listKeys.user(post.author.id), post }));
  }
}

async function loadBox(userId: string) {
  store.dispatch(boxRequested(userId));
  if (demo()) {
    store.dispatch(boxReceived({ userId, box: demoBox() }));
    return;
  }
  try {
    store.dispatch(boxReceived({ userId, box: await questionsApi.box(userId) }));
  } catch (error) {
    // Bayrak kapalı (404 questions_disabled) ya da ağ: giriş hiç görünmez.
    logger.debug('[questions] kutu okunamadı:', error);
    store.dispatch(boxFailed(userId));
  }
}

async function ask(userId: string, body: string, anonymous: boolean): Promise<AskResult> {
  try {
    if (demo()) await wait(400);
    else await questionsApi.ask(userId, body.trim(), anonymous);
    questionEvents.ask(anonymous);
    return { ok: true };
  } catch (error) {
    const code = error instanceof FeedApiError ? error.code : '';
    // Kutu bu arada kapandıysa ekrandaki giriş de kalksın.
    if (code === 'questions_closed' || code === 'followers_only') void loadBox(userId);
    return { ok: false, error: (ASK_ERRORS as readonly string[]).includes(code) ? code as AskError : 'failed' };
  }
}

async function loadInbox(status: QuestionStatus, more = false) {
  const list = store.getState().questions.inbox[status];
  if (more && (!list.cursor || list.status === 'loadingMore')) return;
  // Demo oturumluk: yanıtlanan/silinen sorular kalsın diye yüklü sekme yeniden kurulmaz.
  if (demo() && list.status === 'ready') return;
  store.dispatch(inboxRequested({ status, more }));
  try {
    const page = demo() ? demoPage(status) : await questionsApi.inbox(status, more ? list.cursor : null);
    // Demo yanıtlarının gövdesi (Soru-Cevap kartı) yerel gönderilerden okunur.
    if (demo() && status === 'answered') store.dispatch(postsUpserted(demoFeedPosts()));
    store.dispatch(inboxReceived({ status, page, more }));
  } catch (error) {
    logger.debug('[questions] gelen kutusu okunamadı:', error);
    store.dispatch(inboxFailed(status));
  }
}

/** Demo sayfası; bu oturumda yanıtlananlar "Yanıtlanan"ın başına eklenir. */
function demoPage(status: QuestionStatus) {
  const page = demoInbox(status);
  const answered = status === 'answered'
    ? Object.values(store.getState().questions.items).filter(q => q.status === 'answered' && !page.items.some(i => i.id === q.id))
    : [];
  // Bekleyen sayısı yalnız bekleyen sekmesinden gelir (yanıtlananlar sayacı ezmesin).
  return { ...page, items: [...answered, ...page.items], pendingCount: status === 'pending' ? page.pendingCount : undefined };
}

/** Sil (yalnız yanıt bekleyen): anında düşer, hata olursa yerine döner. */
async function remove(question: Question): Promise<boolean> {
  const index = store.getState().questions.inbox.pending.ids.indexOf(question.id);
  store.dispatch(questionLeftPending(question.id));
  try {
    if (!demo()) await questionsApi.remove(question.id);
    questionEvents.remove();
    return true;
  } catch (error) {
    logger.debug('[questions] silinemedi:', error);
    store.dispatch(questionRestored({ id: question.id, index: Math.max(0, index) }));
    return false;
  }
}

/** Engellenen adlı soranın bekleyen soruları kutudan hemen düşer (sunucu eşitlemeyi beklemeden). */
function dropAsker(askerId: string) {
  const { items, inbox } = store.getState().questions;
  inbox.pending.ids.filter(id => items[id]?.asker?.id === askerId).forEach(id => store.dispatch(questionLeftPending(id)));
}

/** Şikâyet: soran kişi bilmez; soru kutuda kalır (yazar ayrıca silebilir). */
async function report(questionId: string, reason: ReportReason): Promise<boolean> {
  try {
    if (!demo()) await questionsApi.report(questionId, reason);
    questionEvents.report();
    return true;
  } catch (error) {
    logger.debug('[questions] şikâyet gönderilemedi:', error);
    return false;
  }
}

/** Yanıt: Akış gönderisi döner; soru "Yanıtlanan"a geçer. Hata `FeedApiError` olarak yukarı çıkar. */
async function answer(question: Question, body: string): Promise<Post> {
  const me = store.getState().auth.user;
  const post = demo() && me
    ? demoAnswerPost({ id: me.id, username: me.username ?? null, displayName: me.displayName, profileImage: me.profileImage ?? null }, question, body.trim())
    : (await questionsApi.answer(question.id, body.trim())).post;
  store.dispatch(questionLeftPending(question.id));
  store.dispatch(questionAnswered({ id: question.id, postId: post.id, at: post.createdAt }));
  prependAnswer(post);
  questionEvents.answer();
  return post;
}

async function loadSettings() {
  try {
    store.dispatch(settingsReceived(demo() ? demoSettings() : await questionsApi.settings()));
  } catch (error) {
    logger.debug('[questions] ayarlar okunamadı:', error);
  }
}

/** Ayar anahtarı: anında değişir, hata olursa geri döner. */
async function saveSettings(patch: SettingsPatch): Promise<boolean> {
  const before = store.getState().questions.settings;
  if (!before) return false;
  store.dispatch(settingsPatched(patch));
  try {
    const saved = demo() ? { ...before, ...patch, isDefault: false } : await questionsApi.saveSettings(patch);
    store.dispatch(settingsReceived(saved));
    questionEvents.settings(saved);
    return true;
  } catch (error) {
    logger.debug('[questions] ayar kaydedilemedi:', error);
    store.dispatch(settingsReceived(before));
    return false;
  }
}

/** Demo açılınca Akış'a başkasının iki Soru-Cevap'ı (anonim + adlı) eklenir. */
function seedDemoFeed() {
  for (const post of demoFeedPosts().reverse()) {
    store.dispatch(postPrepended({ list: listKeys.following, post }));
    store.dispatch(postPrepended({ list: listKeys.forYou, post }));
  }
}

export const questionActions = { loadBox, ask, loadInbox, remove, dropAsker, report, answer, loadSettings, saveSettings, seedDemoFeed };
