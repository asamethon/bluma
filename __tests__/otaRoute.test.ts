import { buildRestoreHref, isTextEntryRoute } from '@/features/updates/services/otaRoute';

describe('OTA reload sonrası dönülecek rota', () => {
  it('girişli okurda okuyucu konum parametrelerini atar (kayıtlı ilerleme devreye girer)', () => {
    expect(buildRestoreHref('/story/s1', { id: 's1', chapter: '2', paragraph: 'p9' }, true)).toBe('/story/s1');
  });

  it('misafirde ilerleme kaydı olmadığı için bölüm parametresini korur', () => {
    expect(buildRestoreHref('/story/s1', { id: 's1', chapter: '2' }, false)).toBe('/story/s1?chapter=2');
  });

  it('okuyucu dışındaki sayfada sorgu parametrelerini korur, yoldaki kimliği tekrarlamaz', () => {
    expect(buildRestoreHref('/story/s1/comments', { id: 's1', commentId: 'c 1' }, true))
      .toBe('/story/s1/comments?commentId=c%201');
  });

  it('ana sayfada geri dönülecek yer yok', () => {
    expect(buildRestoreHref('/', {}, true)).toBeNull();
    expect(buildRestoreHref('', {}, true)).toBeNull();
  });

  it('yazı alanı olan ekranlarda dönüş reload\'u yapılmaz', () => {
    for (const path of ['/write', '/story/compose/s1', '/story/edit/s1', '/post/compose', '/post/p1',
      '/questions/q1/answer', '/conversation/c1', '/messages/m1', '/story/s1/comments', '/profile/edit']) {
      expect(isTextEntryRoute(path)).toBe(true);
    }
    for (const path of ['/story/s1', '/', '/feed', '/story/s1/info', '/profile/settings']) {
      expect(isTextEntryRoute(path)).toBe(false);
    }
  });
});
