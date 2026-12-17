import { notificationTarget } from '@/features/notifications/utils/notificationTarget';
import { decodeCardSpec } from '@/features/sharecards/utils/cardSpec';
import { milestoneSpecFromNotice } from '@/features/sharecards/utils/milestoneSpec';
import { createInstance } from 'i18next';

const tr = require('../i18n/locales/tr.json');
const en = require('../i18n/locales/en.json');

// server/feed/lib/milestones.js'in yazdığı `data` (Firestore notifications/milestone_…).
const readers = {
  metric: 'readers', value: 100, days: 41, authorName: 'Mert', handle: 'mertyazar',
  storyId: 's1', storyTitle: 'Son Tren', coverImage: 'https://img.test/c.jpg',
  i18n: { titleKey: 'notifications.milestoneReadersTitle', messageKey: 'notifications.milestoneReadersMessage',
    params: { value: 100, story: 'Son Tren' } },
};

describe('dönüm noktası bildirimi', () => {
  it('veriden kutlama kartı: okur · takipçi · bölüm', () => {
    expect(milestoneSpecFromNotice(readers, 'u1')).toEqual({
      kind: 'milestone', metric: 'readers', value: 100, userId: 'u1', author: 'Mert', handle: 'mertyazar',
      story: { id: 's1', title: 'Son Tren', coverImage: 'https://img.test/c.jpg' }, days: 41,
    });
    expect(milestoneSpecFromNotice({ metric: 'followers', value: 10, days: null, authorName: 'Mert' }, 'u1'))
      .toMatchObject({ metric: 'followers', value: 10, story: undefined, days: undefined });
    expect(milestoneSpecFromNotice({ metric: 'chapters', value: 25, storyId: 's1', storyTitle: 'Son Tren' }, 'u1'))
      .toMatchObject({ metric: 'chapters', value: 25, story: { id: 's1' } });
  });

  it('eksik ya da bozuk veri null (hikâyesiz okur eşiği, bilinmeyen ölçü, sıfır)', () => {
    expect(milestoneSpecFromNotice(readers, undefined)).toBeNull();
    expect(milestoneSpecFromNotice({ ...readers, storyId: undefined }, 'u1')).toBeNull();
    expect(milestoneSpecFromNotice({ ...readers, metric: 'likes' }, 'u1')).toBeNull();
    expect(milestoneSpecFromNotice({ ...readers, value: 0 }, 'u1')).toBeNull();
    expect(milestoneSpecFromNotice(undefined, 'u1')).toBeNull();
  });

  it('dokununca kutlama ekranı; rota parametresi kartı aynen taşır', () => {
    const target = notificationTarget({ type: 'milestone', senderId: 'u1', data: readers as never });
    expect(target?.kind).toBe('route');
    const url = new URL(`bluma://x${target!.value}`);
    expect(url.pathname).toBe('/share/celebrate');
    expect(decodeCardSpec(url.searchParams.get('card'))).toEqual(milestoneSpecFromNotice(readers, 'u1'));
  });

  it('eski push (veri yok) bildirim listesine düşer', () => {
    expect(notificationTarget({ type: 'milestone', senderId: 'u1', data: {} as never }))
      .toEqual({ kind: 'route', value: '/notifications' });
  });

  it('metin okuyan cihazın dilinde, sayı yerel biçimle', async () => {
    const t = async (lng: string, resources: object) => {
      const i18n = createInstance();
      await i18n.init({ lng, resources: { [lng]: { translation: resources } }, interpolation: { escapeValue: false } });
      return i18n;
    };
    const params = { value: 1000, story: 'Son Tren' };
    const trI18n = await t('tr', tr);
    expect(trI18n.t('notifications.milestoneReadersTitle', params)).toBe('Hikâyen 1.000 okura ulaştı');
    expect(trI18n.t('notifications.milestoneFollowersTitle', { value: 10 })).toBe('İlk 10 takipçin');
    expect(trI18n.t('notifications.milestoneChaptersMessage', { value: 25, story: 'Son Tren' }))
      .toBe('"Son Tren" hikâyesinin 25. bölümü yayında.');
    const enI18n = await t('en', en);
    expect(enI18n.t('notifications.milestoneReadersTitle', params)).toBe('Your story reached 1,000 readers');
  });
});
