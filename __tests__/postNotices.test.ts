import { notificationMeta } from '@/features/notifications/utils/notificationPresentation';
import { notificationTarget } from '@/features/notifications/utils/notificationTarget';

jest.mock('@/features/sharecards/utils/milestoneSpec', () => ({ milestoneSpecFromNotice: () => null }));
jest.mock('@/features/sharecards/utils/cardSpec', () => ({ encodeCardSpec: () => '' }));

// eslint-disable-next-line @typescript-eslint/no-require-imports -- düz dosya okuma; jest depo kökünde çalışır
const tr = JSON.parse(require('fs').readFileSync('i18n/locales/tr.json', 'utf8'));

const TYPES = ['post_reply', 'post_quote', 'post_mention', 'post_like', 'post_repost'] as const;

describe('gönderi etkileşim bildirimleri (FEED_NOTICES)', () => {
  it('dokununca data.postId gönderisi açılır (yanıtta yanıtın kendisi)', () => {
    for (const type of TYPES) {
      expect(notificationTarget({ type, senderId: 'ali', data: { postId: '41', targetPostId: '40' } }))
        .toEqual({ kind: 'route', value: '/post/41' });
    }
  });

  it('gönderi kimliği yoksa liste (eksik veri), gönderen profiline düşmez', () => {
    expect(notificationTarget({ type: 'post_like', senderId: 'ali', data: {} }))
      .toEqual({ kind: 'route', value: '/notifications' });
  });

  it('kendine özgü simgesi var (genel zil değil)', () => {
    for (const type of TYPES) expect(notificationMeta(type).icon).not.toBe('notifications');
  });

  it('Türkçe metinler sunucunun yazdığı tarif anahtarlarıyla mevcut', () => {
    const keys = ['postReply', 'postQuote', 'postMention', 'postLike', 'postRepost'].flatMap(name => [`${name}Title`, `${name}Message`]);
    keys.push('postLikeTwoMessage', 'postLikeManyMessage', 'postRepostTwoMessage', 'postRepostManyMessage');
    for (const key of keys) expect(typeof tr.notifications[key]).toBe('string');
    expect(tr.notifications.postLikeManyMessage).toBe('{{name}} ve {{count}} kişi daha gönderini beğendi.');
  });
});
