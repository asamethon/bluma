/**
 * Yazara Sor demo verisi (Native testler › "Yazar demo verisi", yalnız iç
 * build'ler): sunucu ve bayrak olmadan bütün soru ekranlarını denemek için.
 * Hiçbir yere yazmaz; yanıt yalnız yerel Akış listesine eklenir.
 */
import type { FeedUser, Post } from '@/features/feed/types';
import type { InboxPage, Question, QuestionBox, QuestionSettings, QuestionStatus } from '../types';

const MINUTE = 60_000;
export const DEMO_AUTHOR: FeedUser = { id: 'demo-mert', username: 'mertyazar', displayName: 'Mert', profileImage: null };
const ECE: FeedUser = { id: 'demo-ece', username: 'ece', displayName: 'Ece', profileImage: null };

const PENDING: [string, FeedUser | null, number][] = [
  ['Fenerin sahibi ilk bölümden beri hikâyede miydi?', null, 12],
  ['13. bölümde Nil’in annesini görecek miyiz?', ECE, 60],
  ['Yazarken hangi şarkıları dinliyorsun?', null, 180],
  ['Son Tren bitince yeni hikâye ne zaman?', null, 26 * 60],
  ['Bölüm uzunlukları neden bu kadar farklı?', null, 30 * 60],
  ['Kapakları sen mi çiziyorsun?', ECE, 50 * 60],
];
const ANSWERED: [string, FeedUser | null][] = [
  ['Son Tren gerçek bir hattan mı esinlendi?', null],
  ['Nil’in mektupları gerçek mi?', ECE],
];

const question = (id: string, body: string, asker: FeedUser | null, minutesAgo: number, now: number,
  status: QuestionStatus): Question => ({
  id, body, anonymous: !asker, asker, status,
  createdAt: new Date(now - minutesAgo * MINUTE).toISOString(),
  answeredAt: status === 'answered' ? new Date(now - minutesAgo * MINUTE / 2).toISOString() : null,
  answerPostId: status === 'answered' ? id.replace('demo-a', 'demo-qa-') : null,
});

export function demoInbox(status: QuestionStatus, now = Date.now()): InboxPage {
  const items = status === 'pending'
    ? PENDING.map(([body, asker, ago], index) => question(`demo-q${index + 1}`, body, asker, ago, now, 'pending'))
    : ANSWERED.map(([body, asker], index) => question(`demo-a${index + 1}`, body, asker, (index + 1) * 600, now, 'answered'));
  return { items, nextCursor: null, pendingCount: PENDING.length };
}

export const demoBox = (): QuestionBox => ({ open: true, allowAnonymous: true, followersOnly: false, answered: 14 });

export const demoSettings = (): QuestionSettings => ({
  enabled: true, allowAnonymous: true, followersOnly: false, isDefault: false,
});

/** Yanıtın yerel Akış gönderisi (sunucunun döndüğü biçimde). */
export function demoAnswerPost(author: FeedUser, q: Pick<Question, 'id' | 'body' | 'anonymous' | 'asker'>,
  body: string, now = Date.now()): Post {
  return {
    id: `demo-answer-${q.id}-${now}`, kind: 'post', eventType: null, author, body, tags: [], mentions: [],
    media: null, story: null, chapter: null, quote: null, song: null, poll: null, chapterLink: null,
    spoiler: false, theory: false, authorLiked: false, quotedPost: null, parentId: null, rootId: null, depth: 0,
    replyPolicy: 'everyone', canReply: true, counts: { likes: 0, replies: 0, reposts: 0, quotes: 0 },
    viewer: { liked: false, reposted: false }, createdAt: new Date(now).toISOString(),
    question: { id: q.id, body: q.body, anonymous: q.anonymous, asker: q.anonymous ? null : q.asker },
  };
}

/** Akış'ta başkasının (Mert) iki Soru-Cevap'ı: anonim ve adlı varyant, "Sen de Mert'e sor". */
export function demoFeedPosts(now = Date.now()): Post[] {
  const anonymous = demoAnswerPost(DEMO_AUTHOR,
    { id: 'demo-a1', body: 'Son Tren gerçek bir hattan mı esinlendi? Her gece aynı trene binen biri olarak soruyorum.', anonymous: true, asker: null },
    'Evet ama hangisi olduğunu söylemem. İpucu: son durağı bir deniz feneri. Bu hafta iki soru daha yanıtlayacağım.',
    now - 6 * 60 * MINUTE);
  const named = demoAnswerPost(DEMO_AUTHOR,
    { id: 'demo-a2', body: 'Nil’in mektupları gerçek mi?', anonymous: false, asker: ECE },
    'Bir kısmı annemin çekmecesinden. Hangileri olduğunu söylemeyeceğim.', now - 9 * 60 * MINUTE);
  return [{ ...anonymous, id: 'demo-qa-1' }, { ...named, id: 'demo-qa-2' }];
}
