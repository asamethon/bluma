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

describe('dinleme yolları', () => {
  it('bayrak kapalıyken de Apple Music bağlantısı listede', () => {
    expect(listeningPaths({ appleMusic: false, appleMusicLink: true })).toEqual(['appleMusicLink', 'youtube', 'spotify']);
    expect(listeningPaths({ appleMusic: true, appleMusicLink: true }))
      .toEqual(['appleMusic', 'appleMusicLink', 'youtube', 'spotify']);
  });

  it('bağlantı yoksa seçenek gizli, kayıtlı seçim yeniden sorulur', () => {
    expect(listeningPaths({ appleMusic: false, appleMusicLink: false })).toEqual(['youtube', 'spotify']);
    expect(usableSongPath('appleMusicLink', { appleMusic: false, appleMusicLink: false })).toBeNull();
    expect(usableSongPath('appleMusic', { appleMusic: false, appleMusicLink: true })).toBeNull();
    expect(usableSongPath('spotify', { appleMusic: false, appleMusicLink: false })).toBe('spotify');
  });
});
