import { publishDraft, saveDraft } from '@/features/story/services/chapterDraft';
import { loadChapterDraft } from '@/features/story/services/chapterDraftStorage';
import { loadAllChapters } from '@/features/story/services/chapters';
import {
  cancelScheduledChapter, discardScheduledChapter, publishScheduledNow, rescheduleChapter, scheduleChapter,
  setScheduledPremiere,
} from '@/features/story/services/scheduledChapters';
import { openStory } from '@/features/story/services/storyDraft';
import { notificationActions } from '@/store/notificationStore';
import { storyActions } from '@/store/storyStore';
import { documents, resetChapterDatabase } from './support/chapterFirestore';

jest.mock('@react-native-firebase/firestore', () => jest.requireActual('./support/chapterFirestore').firestoreMock);
jest.mock('@/store', () => ({ store: jest.requireActual('./support/chapterFirestore').testStore }));
jest.mock('@/features/auth/services/emailVerification', () => ({ assertEmailVerified: async () => ({ ok: true }) }));
jest.mock('@/store/notificationStore', () => ({ notificationActions: { announceStory: jest.fn() } }));
jest.mock('@/features/story/services/storyMutations', () => ({ publishSideEffects: jest.fn() }));
jest.mock('@/store/storyStore', () => ({ storyActions: { getStoryById: jest.fn(), loadAllChapters: jest.fn() } }));
jest.mock('@/features/story/services/storyCache', () => ({ forgetStory: jest.fn() }));
jest.mock('@/features/story/services/listeners/storyFeedListeners', () => ({ applyStoryChange: jest.fn() }));
jest.mock('@/features/story/services/readerApi', () => ({ readerRequest: jest.fn(async () => undefined) }));
jest.mock('@/utils/logger', () => ({ logger: { error: jest.fn(), warn: jest.fn(), debug: jest.fn() } }));

const HOUR = 3_600_000;
const first = { id: 'one', title: 'İlk bölüm', content: 'Yayındaki metin' };
const second = { id: 'two', title: 'İkinci bölüm', content: 'Planlanacak yeni bölüm' };
const third = { id: 'three', title: 'Üçüncü bölüm', content: 'Sonradan yazılan taslak' };
const at = () => Date.now() + 2 * HOUR;
const story = () => documents.get('stories/story')!;
const plannedDoc = () => documents.get('stories/story/scheduledChapters/two');
const draftTitles = async () => (await loadChapterDraft('story'))?.map(chapter => chapter.title);
const millis = (value: unknown) => (value as { toMillis: () => number }).toMillis();

async function scheduleSecond(premiere = true) {
  await publishDraft('story', [first]);
  await saveDraft('story', [first, second]);
  const publishAt = at();
  const result = await scheduleChapter('story', [first, second], 'two', { publishAt, premiere });
  expect(result).toEqual({ success: true });
  return publishAt;
}

beforeEach(() => { jest.clearAllMocks(); resetChapterDatabase(); });

it('planla: planlı doküman yazılır, bölüm taslaktan çıkar, nextChapter dolar', async () => {
  const publishAt = await scheduleSecond();
  expect(await draftTitles()).toEqual([first.title]);
  expect(documents.get('stories/story/draftChapters/_meta')).toMatchObject({ chaptersCount: 1 });
  expect(plannedDoc()).toMatchObject({ sourceId: 'two', title: second.title, content: second.content, wordCount: 3, premiere: true });
  expect(millis(plannedDoc()!.publishAt)).toBe(publishAt);
  expect(story().nextChapter).toMatchObject({ chapterId: 'two', number: 2, title: second.title, premiere: true });
  expect(millis(story().nextChapter.publishAt)).toBe(publishAt);
  expect(await loadAllChapters('story')).toEqual([first]);
});

it('ilk bölüm, yayındaki bölüm, ikinci plan ve yakın zaman reddedilir', async () => {
  expect((await scheduleChapter('story', [first], 'one', { publishAt: at(), premiere: false })).success).toBe(false);
  await publishDraft('story', [first]);
  expect(await scheduleChapter('story', [first], 'one', { publishAt: at(), premiere: false }))
    .toEqual({ success: false, error: 'studio.scheduleOnlyNew' });
  expect(await scheduleChapter('story', [first, second], 'two', { publishAt: Date.now() + 60_000, premiere: false }))
    .toEqual({ success: false, error: 'studio.scheduleTooSoon' });
  expect((await scheduleChapter('story', [first, second], 'two', { publishAt: at(), premiere: false })).success).toBe(true);
  expect(await scheduleChapter('story', [first, second, third], 'three', { publishAt: at(), premiere: false }))
    .toEqual({ success: false, error: 'studio.scheduleExists' });
});

it('otomatik kayıt planlı bölümü taslağa sızdırmaz; düzenlemesi planlı dokümana gider', async () => {
  await scheduleSecond();
  const edited = { ...second, content: 'Planlı bölümde düzeltme', schedule: { publishAt: at(), premiere: true } };
  await saveDraft('story', [first, edited]);
  expect(await draftTitles()).toEqual([first.title]);
  expect(documents.has('stories/story/draftChapters/1')).toBe(false);
  expect(plannedDoc()).toMatchObject({ content: 'Planlı bölümde düzeltme', wordCount: 3 });
  // Planı bilmeyen eski liste (işaretsiz) de sızdıramaz; yeni taslak bölüm yine taslağa yazılır.
  await saveDraft('story', [first, third, { ...second, content: 'Eski cihaz' }]);
  expect(await draftTitles()).toEqual([first.title, third.title]);
  expect(plannedDoc()).toMatchObject({ content: 'Eski cihaz' });
  expect(story().nextChapter).toMatchObject({ chapterId: 'two' });
});

it('sunucu planlıyı yayınladıysa otomatik kayıt bölümü taslağa geri yazar', async () => {
  await scheduleSecond();
  documents.delete('stories/story/scheduledChapters/two');
  await saveDraft('story', [first, { ...second, schedule: { publishAt: at(), premiere: true } }]);
  expect(await draftTitles()).toEqual([first.title, second.title]);
});

it('yayın planlı bölümü yayınlamaz, planı bozmaz', async () => {
  await scheduleSecond();
  expect((await publishDraft('story', [{ ...first, content: 'Düzeltilmiş' }, { ...second, schedule: { publishAt: at(), premiere: true } }])).success).toBe(true);
  expect(await loadAllChapters('story')).toEqual([{ ...first, content: 'Düzeltilmiş' }]);
  expect(plannedDoc()).toBeDefined();
  expect(story().nextChapter).toMatchObject({ chapterId: 'two' });
  expect(notificationActions.announceStory).not.toHaveBeenCalled();
});

it('iptal: bölüm taslağın sonuna döner, nextChapter null', async () => {
  await scheduleSecond();
  await saveDraft('story', [first, third]);
  expect(await cancelScheduledChapter('story')).toEqual({ success: true });
  expect(await draftTitles()).toEqual([first.title, third.title, second.title]);
  expect(plannedDoc()).toBeUndefined();
  expect(story().nextChapter).toBeNull();
  expect(await cancelScheduledChapter('story')).toEqual({ success: false, error: 'studio.scheduleAlreadyPublished' });
});

it('planlı bölümü silmek planı kapatır, bölüm taslağa dönmez', async () => {
  await scheduleSecond();
  documents.set('stories/story/chapterExtras/two', { mood: 'rain' });
  expect(await discardScheduledChapter('story')).toEqual({ success: true });
  expect(await draftTitles()).toEqual([first.title]);
  expect(story().nextChapter).toBeNull();
  await Promise.resolve();
  expect(documents.has('stories/story/chapterExtras/two')).toBe(false);
});

it('şimdi yayınla: planlı bölüm aynı transaction\'da yayına, taslağa girer; plan kapanır', async () => {
  await scheduleSecond();
  const chapters = [first, { ...second, schedule: { publishAt: at(), premiere: true } }];
  expect(await publishScheduledNow('story', chapters)).toEqual({ success: true });
  expect(await loadAllChapters('story')).toEqual([first, second]);
  expect(await draftTitles()).toEqual([first.title, second.title]);
  expect(plannedDoc()).toBeUndefined();
  expect(story()).toMatchObject({ nextChapter: null, chaptersCount: 2, chapterIds: ['one', 'two'] });
  expect(notificationActions.announceStory).toHaveBeenCalledWith('writer', 'Yazar', 'story', 'Test hikâyesi', 'new_chapter', 2);
  expect(await publishScheduledNow('story', chapters)).toEqual({ success: false, error: 'studio.scheduleAlreadyPublished' });
});

it('zamanı ve prömiyeri değiştirmek iki dokümanı birlikte günceller', async () => {
  await scheduleSecond(false);
  const later = Date.now() + 26 * HOUR;
  expect(await rescheduleChapter('story', later)).toEqual({ success: true });
  expect(await setScheduledPremiere('story', true)).toEqual({ success: true });
  expect(millis(plannedDoc()!.publishAt)).toBe(later);
  expect(plannedDoc()!.premiere).toBe(true);
  expect(story().nextChapter).toMatchObject({ chapterId: 'two', number: 2, premiere: true });
  expect(millis(story().nextChapter.publishAt)).toBe(later);
  expect(await rescheduleChapter('story', Date.now() + 40 * 24 * HOUR)).toEqual({ success: false, error: 'studio.scheduleTooLate' });
});

it('editör taslak + planlı bölümü birleştirir; yeni bölüm planlının önüne eklenir', async () => {
  const publishAt = await scheduleSecond();
  jest.mocked(storyActions.getStoryById).mockResolvedValue({ id: 'story', ...story() } as any);
  jest.mocked(storyActions.loadAllChapters).mockResolvedValue([first]);
  const opened = await openStory('story', '0');
  expect(opened?.chapters).toEqual([first, { ...second, schedule: { publishAt, premiere: true } }]);
  const added = await openStory('story', 'new');
  expect(added?.chapters.map(chapter => chapter.id)).toEqual(['one', added?.chapters[1].id, 'two']);
  expect(added?.index).toBe(1);
});
