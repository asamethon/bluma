import {
  PUSH_LOCK_MS,
  decideBack,
  decidePush,
  hrefKey,
  stackKeys,
  type NavState,
} from '@/features/navigation/services/navDecision';
import { systemPathHref } from '@/features/navigation/services/systemPath';

describe('hrefKey', () => {
  it('string ve nesne href aynı anahtara iner', () => {
    expect(hrefKey('/story/a?chapter=2')).toBe('/story/a?chapter=2');
    expect(hrefKey({ pathname: '/story/[id]', params: { id: 'a', chapter: 2 } })).toBe('/story/a?chapter=2');
  });

  it('parametre sırası ve kodlama fark yaratmaz', () => {
    expect(hrefKey('/x?b=2&a=1')).toBe(hrefKey('/x?a=1&b=2'));
    expect(hrefKey(`/tag/${encodeURIComponent('çiçek')}`)).toBe('/tag/çiçek');
  });

  it('grup ve index bölümleri atılır', () => {
    expect(hrefKey('/(tabs)')).toBe('/');
    expect(hrefKey('/(tabs)/profile')).toBe('/profile');
    expect(hrefKey('/(auth)/signin')).toBe('/signin');
  });
});

describe('stackKeys', () => {
  const state: NavState = {
    type: 'stack',
    routes: [
      { name: '(tabs)', state: { type: 'tab', index: 2, routes: [{ name: 'index' }, { name: 'search' }, { name: 'profile' }] } },
      { name: 'story/[id]', params: { id: 'a', chapter: '2' } },
      { name: 'messages', state: { type: 'stack', routes: [{ name: 'index' }, { name: '[id]', params: { id: 'c1' } }] } },
    ],
  };

  it('sekmeden odaktakini, iç stack\'ten hepsini alır', () => {
    expect(stackKeys(state)).toEqual(['/profile', '/story/a?chapter=2', '/messages', '/messages/c1']);
  });

  it('durumu henüz olmayan iç hedefi params.screen ile çözer, iç parametreleri atar', () => {
    expect(stackKeys({ routes: [{ name: 'messages', params: { screen: '[id]', params: { id: 'c2' } } }] }))
      .toEqual(['/messages/c2']);
  });

  it('boş durum boş liste', () => {
    expect(stackKeys(undefined)).toEqual([]);
  });
});

describe('decidePush', () => {
  const stack = ['/', '/story/a?chapter=2'];

  it('tepedeki sayfa aynı rota + aynı parametreyse açmaz', () => {
    expect(decidePush(stack, '/story/a?chapter=2', 10_000, null)).toBe('same-page');
  });

  it('aynı rota farklı parametreyle açılır', () => {
    expect(decidePush(stack, '/story/a?chapter=3', 10_000, null)).toBe('go');
    expect(decidePush(stack, '/story/b?chapter=2', 10_000, null)).toBe('go');
  });

  it('çift dokunuş: yığın güncellenmeden gelen ikinci aynı hedef kilitlenir', () => {
    const last = { key: '/user/u1', at: 10_000 };
    expect(decidePush(stack, '/user/u1', 10_000 + 50, last)).toBe('locked');
    expect(decidePush(stack, '/user/u1', 10_000 + PUSH_LOCK_MS, last)).toBe('go');
  });

  it('kilit farklı hedefi engellemez (art arda meşru açılışlar)', () => {
    expect(decidePush(stack, '/celebration', 10_050, { key: '/milestone', at: 10_000 })).toBe('go');
  });

  it('boş yığında yalnız kilit bakılır', () => {
    expect(decidePush([], '/x', 10_000, null)).toBe('go');
  });
});

describe('decideBack', () => {
  it('önceki farklıysa bir adım', () => {
    expect(decideBack(['/', '/story/a'], true)).toEqual({ kind: 'pop', count: 1 });
  });

  it('aynı sayfanın tekrarlarını atlar', () => {
    expect(decideBack(['/', '/user/u', '/story/a', '/story/a', '/story/a'], true)).toEqual({ kind: 'pop', count: 3 });
  });

  it('farklı parametreli aynı rota tekrar sayılmaz', () => {
    expect(decideBack(['/', '/story/a?chapter=1', '/story/a?chapter=2'], true)).toEqual({ kind: 'pop', count: 1 });
  });

  it('yığının hepsi aynı sayfaysa ana sekmeye döner', () => {
    expect(decideBack(['/story/a', '/story/a'], true)).toEqual({ kind: 'home' });
  });

  it('boş yığın: geçmiş varsa gezgine bırakır, yoksa ana sekme', () => {
    expect(decideBack([], true)).toEqual({ kind: 'native' });
    expect(decideBack([], false)).toEqual({ kind: 'home' });
  });

  it('tek sayfa: sekme geçmişi varsa gezgine bırakır, yoksa ana sekme; ana sekmedeyse hiçbir şey', () => {
    expect(decideBack(['/profile'], true)).toEqual({ kind: 'native' });
    expect(decideBack(['/story/a'], false)).toEqual({ kind: 'home' });
    expect(decideBack(['/'], false)).toEqual({ kind: 'none' });
  });
});

describe('systemPathHref', () => {
  it('şema, alan ve Expo önekini yola çevirir', () => {
    expect(systemPathHref('bluma://story/a')).toBe('/story/a');
    expect(systemPathHref('bluma:///story/a?x=1')).toBe('/story/a?x=1');
    expect(systemPathHref('https://bluma-dc10e.web.app/user/u1')).toBe('/user/u1');
    expect(systemPathHref('exp://192.168.1.2:8081/--/story/a')).toBe('/story/a');
    expect(systemPathHref('/story/a')).toBe('/story/a');
    expect(systemPathHref('garip')).toBeNull();
  });
});
