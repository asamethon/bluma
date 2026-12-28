import { FeedApiError } from '@/features/feed/services/feedHttp';
import { publishDraft, saveDraft } from '@/features/story/services/chapterDraft';
import { readerRequest } from '@/features/story/services/readerApi';
import { scheduleChapter } from '@/features/story/services/scheduledChapters';
import { publishNowErrorKey, publishScheduledOnServer } from '@/features/story/services/scheduledPublishNow';
import { notificationActions } from '@/store/notificationStore';
import { documents, resetChapterDatabase, testStore } from './support/chapterFirestore';

jest.mock('@react-native-firebase/firestore', () => jest.requireActual('./support/chapterFirestore').firestoreMock);
jest.mock('@/store', () => ({ store: jest.requireActual('./support/chapterFirestore').testStore }));
jest.mock('@/features/auth/services/emailVerification', () => ({ assertEmailVerified: async () => ({ ok: true }) }));
jest.mock('@/store/notificationStore', () => ({ notificationActions: { announceStory: jest.fn() } }));
jest.mock('@/features/story/services/storyMutations', () => ({ publishSideEffects: jest.fn() }));
jest.mock('@/store/storyStore', () => ({ storyActions: { getStoryById: jest.fn(), loadAllChapters: jest.fn() } }));
jest.mock('@/features/story/services/storyCache', () => ({ forgetStory: jest.fn() }));
jest.mock('@/features/story/services/authorStoryRefresh', () => ({ refreshAuthorStory: jest.fn(async () => {}) }));
jest.mock('@/features/story/services/listeners/storyFeedListeners', () => ({ applyStoryChange: jest.fn() }));
jest.mock('@/features/story/services/readerApi', () => ({ readerRequest: jest.fn() }));
jest.mock('@/utils/logger', () => ({ logger: { error: jest.fn(), warn: jest.fn(), debug: jest.fn() } }));

const request = readerRequest as jest.Mock;
const first = { id: 'one', title: 'İlk bölüm', content: 'Yayındaki metin, ilk yayın alt sınırını geçecek kadar uzun bir bölüm metnidir işte' };
const second = { id: 'two', title: 'İkinci bölüm', content: 'Planlanacak yeni bölüm' };

async function scheduleSecond() {
  request.mockResolvedValue(undefined);
  await publishDraft('story', [first]);
  await saveDraft('story', [first, second]);
  const result = await scheduleChapter('story', [first, second], 'two',
    { publishAt: Date.now() + 2 * 3_600_000, premiere: false });
  expect(result).toEqual({ success: true });
  jest.clearAllMocks();
}

beforeEach(() => { jest.clearAllMocks(); resetChapterDatabase(); });

it('şimdi yayınla sunucuya gider; istemci duyurusu yapılmaz', async () => {
  await scheduleSecond();
  request.mockResolvedValue({ status: 'published', chapterNumber: 2 });
  expect(await publishScheduledOnServer('story')).toEqual({ success: true });
  expect(request).toHaveBeenCalledWith('POST', '/v1/scheduled/two/publish-now',
    { body: { storyId: 'story' }, auth: 'required' });
  expect(notificationActions.announceStory).not.toHaveBeenCalled();
});

it('editör yolu: önce taslak kaydedilir (planlı bölümün son metni), sonra sunucu; istemci duyurusu yok', async () => {
  await scheduleSecond();
  request.mockResolvedValue({ status: 'published', chapterNumber: 2 });
  const third = { id: 'three', title: 'Üçüncü bölüm', content: 'Sonradan yazılan taslak' };
  const edited = { ...second, content: 'Son anda düzeltilen metin', schedule: { publishAt: Date.now() + 3_600_000, premiere: false } };
  expect(await publishScheduledOnServer('story', [first, third, edited])).toEqual({ success: true });
  expect(documents.get('stories/story/scheduledChapters/two')).toMatchObject({ content: 'Son anda düzeltilen metin' });
  expect(request).toHaveBeenCalledWith('POST', '/v1/scheduled/two/publish-now',
    { body: { storyId: 'story' }, auth: 'required' });
  expect(notificationActions.announceStory).not.toHaveBeenCalled();
  expect(documents.get('stories/story')).toMatchObject({ chaptersCount: 1 });
});

it('editör yolu: planlı bölüm boşsa istek atılmaz', async () => {
  await scheduleSecond();
  const empty = { ...second, content: '  ', schedule: { publishAt: Date.now() + 3_600_000, premiere: false } };
  expect(await publishScheduledOnServer('story', [first, empty]))
    .toEqual({ success: false, error: 'studio.publishEmptyChapters' });
  expect(request).not.toHaveBeenCalled();
});

it('sunucu "zaten yayında" derse ya da plan yoksa "az önce yayınlandı"', async () => {
  await scheduleSecond();
  request.mockResolvedValue({ status: 'already_published' });
  expect(await publishScheduledOnServer('story'))
    .toEqual({ success: false, error: 'studio.scheduleAlreadyPublished' });
  resetChapterDatabase();
  expect(await publishScheduledOnServer('story'))
    .toEqual({ success: false, error: 'studio.scheduleAlreadyPublished' });
  expect(request).toHaveBeenCalledTimes(1);
});

it('girişsiz istek atılmaz; sunucu hataları metne çevrilir', async () => {
  testStore.user = null;
  expect(await publishScheduledOnServer('story')).toEqual({ success: false, error: 'studio.publishLoginRequired' });
  expect(request).not.toHaveBeenCalled();
  expect(publishNowErrorKey(new FeedApiError(403, 'not_author'))).toBe('studio.publishNotAuthor');
  expect(publishNowErrorKey(new FeedApiError(409, 'not_scheduled'))).toBe('studio.scheduleAlreadyPublished');
  expect(publishNowErrorKey(new FeedApiError(0, 'network'))).toBe('studio.publishError');
  expect(publishNowErrorKey(new Error('x'))).toBe('studio.publishError');
});
