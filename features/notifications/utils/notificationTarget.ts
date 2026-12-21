import { premiereRoomPath } from '@/features/premiere/utils/routes';
import { encodeCardSpec } from '@/features/sharecards/utils/cardSpec';
import { milestoneSpecFromNotice } from '@/features/sharecards/utils/milestoneSpec';
import { WRAPPED_PUSH_ROUTE, WRAPPED_ROUTE } from '@/features/wrapped/constants';
import type { Notification } from '@/types';

type NotificationData = Notification['data'] & { type?: string; senderId?: string };
type Target = { kind: 'route'; value: string } | { kind: 'url'; value: string };

const POST_NOTICE_TYPES: ReadonlySet<string> = new Set(['post_reply', 'post_quote', 'post_mention', 'post_like', 'post_repost']);

const segment = (value: unknown) => typeof value === 'string' && value.length > 0
  ? encodeURIComponent(value) : null;

const internalRoute = (value: unknown) => typeof value === 'string'
  && /^\/(?!\/)[a-zA-Z0-9_()/?=&%.-]+$/.test(value) ? value : null;

/** Liste ve push aynı bildirimden aynı hedefi üretir. */
export function notificationTarget(input: {
  type?: string;
  senderId?: string;
  data?: NotificationData | null;
}): Target | null {
  const { data } = input;
  const type = input.type || data?.type;
  const story = segment(data?.storyId);
  const conversation = segment(data?.conversationId);
  const sender = segment(data?.followerId || input.senderId || data?.senderId);
  const chapter = Number(data?.chapterIndex);
  const chapterIndex = data?.chapterIndex !== undefined && Number.isInteger(chapter) && chapter >= 0
    ? chapter : undefined;
  const chapterNumber = Number(data?.chapterNumber);
  const newChapterIndex = Number.isInteger(chapterNumber) && chapterNumber > 0
    ? chapterNumber - 1 : 0;
  const route = (value: string): Target => ({ kind: 'route', value });

  if (type === 'message' && sender) return route(`/messages/${sender}`);
  if (type === 'follow_request') return route('/profile/follow-requests');
  if ((type === 'follow' || type === 'follow_accepted') && sender) return route(`/user/${sender}`);
  if (type === 'verify_email') return route('/profile/verify-email');
  if (type === 'writer_nudge') return route(internalRoute(data?.route) || '/(tabs)/write');
  if (type === 'welcome') return route('/(tabs)/write');
  if (conversation && ['like', 'comment', 'mention', 'conversation_announcement', 'board_post'].includes(type || '')) {
    return route(`/conversation/${conversation}`);
  }
  // Yorum yanıtı, @etiket ve yorum beğenisi aynı yoldan: paragraf yorumuysa okuyucu.
  if (story && (type === 'comment' || type === 'mention' || (type === 'like' && (data as any)?.commentId))) {
    const commentId = segment((data as any)?.commentId);
    const paragraph = segment((data as any)?.paragraphKey);
    // Paragraf yorumu: okuyucu bölümü açar, satıra kayar, o satırın sayfasını açar
    // (satır kaybolduysa genel listeye döner). Eski bildirimlerde alan yok.
    if (paragraph && chapterIndex !== undefined) {
      return route(`/story/${story}?chapter=${chapterIndex}&paragraph=${paragraph}${commentId ? `&commentId=${commentId}` : ''}`);
    }
    const base = chapterIndex === undefined ? '' : `?chapter=${chapterIndex}`;
    const suffix = commentId ? (base ? `${base}&commentId=${commentId}` : `?commentId=${commentId}`) : base;
    return route(`/story/${story}/comments${suffix}`);
  }
  if (story && type === 'new_chapter') return route(`/story/${story}?chapter=${newChapterIndex}`);
  // Prömiyer (PR 4.9): okur odaya (bitirmediyse kilitli görünüm "Okumaya devam et"), yazar özete.
  const premiereChapter = typeof data?.chapterId === 'string' && data.chapterId ? data.chapterId : null;
  if (data?.storyId && premiereChapter && (type === 'premiere_started' || type === 'premiere_summary')) {
    const storyTitle = data.storyTitle || String(data.i18n?.params?.story ?? '');
    return route(premiereRoomPath(premiereChapter, {
      storyId: data.storyId, storyTitle, chapterNumber: chapterNumber > 0 ? chapterNumber : undefined,
    }, type === 'premiere_started' ? 'room' : 'summary'));
  }
  // Yazara Sor (PR 4.10): yazar Gelen sorular'a (özet de); soran yanıt gönderisine.
  if (type === 'question_received') return route('/questions');
  // Dönüm noktası (PR 4.12): yazara kutlama ekranı + kart. Veri eksikse (eski push) listeye.
  if (type === 'milestone') {
    const spec = milestoneSpecFromNotice(data, input.senderId || data?.senderId);
    return route(spec ? `/share/celebrate?card=${encodeURIComponent(encodeCardSpec(spec))}` : '/notifications');
  }
  const answerPost = segment(data?.postId);
  if (type === 'question_answered') return route(answerPost ? `/post/${answerPost}` : '/notifications');
  // Gönderi etkileşimi (FEED_NOTICES): yanıt, alıntı ve bahsetmede o gönderi (yanıtsa yanıtın
  // kendisi), beğeni/paylaşım özetinde yazarın gönderisi. Sunucu `data.route` yazmaz (3.0.1).
  if (POST_NOTICE_TYPES.has(type || '')) return route(answerPost ? `/post/${answerPost}` : '/notifications');
  // Sadık Okur (PR 4.11): listeye giren okura kutlama ekranı (kart + Story'de paylaş · Kaydet).
  if (story && type === 'loyal_reader') {
    const title = segment(data?.storyTitle || data?.i18n?.params?.story);
    return route(`/loyal/celebrate?storyId=${story}${title ? `&storyTitle=${title}` : ''}`);
  }
  // Okuyucu bildirimleri (Akış servisi, PR 3.13): hatırlatılan yeni bölüm ya da anketin bölümü.
  if (story && (type === 'chapter_reminder' || type === 'poll_result')) {
    return route(data?.chapterNumber !== undefined ? `/story/${story}?chapter=${newChapterIndex}` : `/story/${story}/preview`);
  }
  // Planlı yayın (PR 4.7): ertelendi → hikâye sayfası; yazara "yayınlanamadı" → Stüdyo'da o planlı bölüm.
  if (story && type === 'chapter_postponed') return route(`/story/${story}/preview`);
  if (story && type === 'schedule_failed') return route(`/(tabs)/write?scheduled=${story}`);
  if (story && type === 'like' && chapterIndex !== undefined) return route(`/story/${story}?chapter=${chapterIndex}`);
  if (story && ['like', 'story_published'].includes(type || '')) {
    return route(`/story/${story}/preview`);
  }
  if (type === 'announcement') {
    if (typeof data?.url === 'string' && /^https?:\/\//i.test(data.url)) {
      return { kind: 'url', value: data.url };
    }
    const announced = internalRoute(data?.route);
    return route(announced === WRAPPED_PUSH_ROUTE ? WRAPPED_ROUTE : announced || '/notifications');
  }
  const explicit = internalRoute(data?.route);
  if (explicit) return route(explicit);

  // Eski push kayıtlarında tür yoktu; eldeki bağlamla en yakın ekrana git.
  if (!type && conversation) return route(`/conversation/${conversation}`);
  if (!type && story) {
    if (data?.commentText) return route(`/story/${story}/comments`);
    if (data?.chapterNumber !== undefined) return route(`/story/${story}?chapter=${newChapterIndex}`);
    if (chapterIndex !== undefined) return route(`/story/${story}?chapter=${chapterIndex}`);
    return route(`/story/${story}/preview`);
  }
  if (!type && sender) return route(`/user/${sender}`);
  return null;
}
