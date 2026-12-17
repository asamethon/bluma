import { appleMusicUrl, resolveAppleMusicUrl } from '@/features/story/services/song/appleMusicLink';
import { listeningPaths, usableSongPath } from '@/features/story/services/song/listeningPaths';

jest.mock('react-native', () => ({ Linking: { openURL: jest.fn() } }));

const BASE = { title: 'Gymnopédie No. 1', artist: 'Erik Satie', appleMusicUrl: null, trackId: 847718927, storefront: 'tr' };

describe("Apple Music'te aç bağlantısı", () => {
  it("iTunes'un verdiği music.apple.com bağlantısı olduğu gibi kullanılır", () => {
    const url = 'https://music.apple.com/tr/album/gymnopedie-no-1/847714522?i=847718927';
    expect(resolveAppleMusicUrl({ ...BASE, appleMusicUrl: url })).toBe(url);
  });

  it('Apple alan adında olmayan bağlantı yok sayılır, katalog kimliğinden kurulur', () => {
    expect(resolveAppleMusicUrl({ ...BASE, appleMusicUrl: 'https://evil.example/music.apple.com' }))
      .toBe('https://music.apple.com/tr/song/847718927');
    expect(resolveAppleMusicUrl({ ...BASE, appleMusicUrl: 'http://music.apple.com/x' }))
      .toBe('https://music.apple.com/tr/song/847718927');
  });

  it('mağaza kodu bozuksa us kullanılır', () => {
    expect(resolveAppleMusicUrl({ ...BASE, storefront: '' })).toBe('https://music.apple.com/us/song/847718927');
  });

  it('bağlantı da kimlik de yoksa null; YouTube yedeği aramaya düşer', () => {
    const none = { ...BASE, trackId: 0 };
    expect(resolveAppleMusicUrl(none)).toBeNull();
    expect(appleMusicUrl(none)).toBe('https://music.apple.com/search?term=Erik%20Satie%20Gymnop%C3%A9die%20No.%201');
  });
});

// `appleMusic`: uygulama içi çalma kullanılabilir mi (useReaderFeatures: şarkı bayrağı + `appleMusic`
// bayrağı + iOS'ta MusicKit). Android'de ve iOS'ta bayrak kapalıyken false.
const IOS_FLAG_ON = { appleMusic: true, appleMusicLink: true };
const IOS_FLAG_OFF = { appleMusic: false, appleMusicLink: true };
const ANDROID = { appleMusic: false, appleMusicLink: true };

describe('dinleme yolları', () => {
  it('iOS + appleMusic açık: yalnız uygulama içi Apple Music, "Apple Music\'te aç" yok', () => {
    expect(listeningPaths(IOS_FLAG_ON)).toEqual(['appleMusic', 'youtube', 'spotify']);
    // Şarkıda bağlantı çözülemese de uygulama içi seçenek görünür (katalog kimliğiyle çalar).
    expect(listeningPaths({ appleMusic: true, appleMusicLink: false })).toEqual(['appleMusic', 'youtube', 'spotify']);
  });

  it('iOS + appleMusic kapalı ya da Android: "Apple Music\'te aç" görünür', () => {
    expect(listeningPaths(IOS_FLAG_OFF)).toEqual(['appleMusicLink', 'youtube', 'spotify']);
    expect(listeningPaths(ANDROID)).toEqual(['appleMusicLink', 'youtube', 'spotify']);
  });

  it('Apple Music\'in iki biçimi hiçbir durumda birlikte listelenmez', () => {
    for (const appleMusic of [true, false]) {
      for (const appleMusicLink of [true, false]) {
        const paths = listeningPaths({ appleMusic, appleMusicLink });
        expect(paths.includes('appleMusic') && paths.includes('appleMusicLink')).toBe(false);
      }
    }
  });

  it('"Apple Music\'te aç" kayıtlı iOS okuru, bayrak açıkken uygulama içi Apple Music\'e geçer', () => {
    expect(usableSongPath('appleMusicLink', IOS_FLAG_ON)).toBe('appleMusic');
    // Şarkının bağlantısı olmasa da geçiş aynı.
    expect(usableSongPath('appleMusicLink', { appleMusic: true, appleMusicLink: false })).toBe('appleMusic');
  });

  it('bayrak kapanınca (ya da Android\'de) kayıtlı bağlantı seçimi yerinde kalır', () => {
    expect(usableSongPath('appleMusicLink', IOS_FLAG_OFF)).toBe('appleMusicLink');
    expect(usableSongPath('appleMusicLink', ANDROID)).toBe('appleMusicLink');
  });

  it('uygulama içi Apple Music kayıtlıyken yol kapandıysa yeniden sorulur', () => {
    expect(usableSongPath('appleMusic', IOS_FLAG_OFF)).toBeNull();
    expect(usableSongPath('appleMusic', ANDROID)).toBeNull();
    expect(usableSongPath('appleMusic', IOS_FLAG_ON)).toBe('appleMusic');
  });

  it('bağlantı yoksa seçenek gizli, kayıtlı seçim yeniden sorulur', () => {
    expect(listeningPaths({ appleMusic: false, appleMusicLink: false })).toEqual(['youtube', 'spotify']);
    expect(usableSongPath('appleMusicLink', { appleMusic: false, appleMusicLink: false })).toBeNull();
    expect(usableSongPath('spotify', { appleMusic: false, appleMusicLink: false })).toBe('spotify');
    expect(usableSongPath('youtube', IOS_FLAG_ON)).toBe('youtube');
    expect(usableSongPath(null, IOS_FLAG_ON)).toBeNull();
  });
});
