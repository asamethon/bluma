import { getChapterFromCache, getChapter } from '@/features/story/services/chapters';
import { getChapterWithOfflineFallback } from '@/features/story/services/offline/fallback';
import { readOfflineChapter } from '@/features/story/services/offline/storage';

jest.mock('@/features/story/services/chapters', () => ({ getChapter: jest.fn(), getChapterFromCache: jest.fn() }));
jest.mock('@/features/story/services/offline/storage', () => ({ readOfflineChapter: jest.fn(), readOfflineStories: jest.fn() }));
jest.mock('@/features/story/services/storyApi', () => ({ getStoryById: jest.fn() }));
jest.mock('@react-native-community/netinfo', () => ({ fetch: jest.fn() }));
jest.mock('@/utils/logger', () => ({ logger: { warn: jest.fn(), error: jest.fn() } }));

const server = getChapter as jest.Mock;
const cache = getChapterFromCache as jest.Mock;
const library = readOfflineChapter as jest.Mock;
const DOC = { title: 'Bir', content: 'Metin', order: 0, wordCount: 1 };
const offline = () => Object.assign(new Error('client is offline'), { code: 'firestore/unavailable' });

beforeEach(() => {
  jest.resetAllMocks();
  cache.mockResolvedValue(null);
  library.mockResolvedValue(null);
});

describe('getChapterWithOfflineFallback (PR 3.15)', () => {
  it('sunucudan gelen bölüm', async () => {
    server.mockResolvedValue(DOC);
    await expect(getChapterWithOfflineFallback('s', 0)).resolves.toEqual({ status: 'ok', chapter: DOC });
    expect(cache).not.toHaveBeenCalled();
  });

  it('internetsiz: daha önce okunmuş bölüm Firestore önbelleğinden açılır', async () => {
    server.mockRejectedValue(offline());
    cache.mockResolvedValue(DOC);
    await expect(getChapterWithOfflineFallback('s', 2)).resolves.toEqual({ status: 'ok', chapter: DOC });
    expect(cache).toHaveBeenCalledWith('s', 2);
  });

  it('internetsiz: önbellekte yoksa offline kütüphaneden', async () => {
    server.mockRejectedValue(offline());
    library.mockResolvedValue({ title: 'Bir', content: 'İndirilmiş' });
    await expect(getChapterWithOfflineFallback('s', 1)).resolves.toEqual({
      status: 'ok', chapter: { title: 'Bir', content: 'İndirilmiş' },
    });
  });

  it('internetsiz ve hiç yüklenmemiş bölüm: unavailable (durum ekranı)', async () => {
    server.mockRejectedValue(offline());
    await expect(getChapterWithOfflineFallback('s', 3)).resolves.toEqual({ status: 'unavailable' });
  });

  it('sunucu bölüm yok dediyse missing; önbelleğe bakılmaz', async () => {
    server.mockResolvedValue(null);
    await expect(getChapterWithOfflineFallback('s', 9)).resolves.toEqual({ status: 'missing' });
    expect(cache).not.toHaveBeenCalled();
  });
});
