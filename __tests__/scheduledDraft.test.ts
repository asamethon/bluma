import {
  imprintNumber, insertChapter, MAX_SCHEDULE_LEAD_MS, mergeScheduled, nextChapterOf, parseScheduledChapter, publishTimeError,
  scheduleBlocker, scheduledBody, scheduledEdited, splitScheduled, withScheduledPublished,
} from '@/features/story/utils/scheduledDraft';

const one = { id: 'one', title: 'Bir', content: 'Yayındaki metin' };
const two = { id: 'two', title: 'İki', content: 'Taslak metni' };
const planned = { chapterId: 'three', title: 'Üç', content: 'Planlı metin', wordCount: 2, publishAt: 5_000, premiere: true };
const plannedRow = { id: 'three', title: 'Üç', content: 'Planlı metin', schedule: { publishAt: 5_000, premiere: true } };

describe('parseScheduledChapter', () => {
  it('Firestore dokümanını okur; zamanı milisaniyeye çevirir', () => {
    const raw = { sourceId: 'three', title: 'Üç', content: 'Planlı metin', wordCount: 2,
      publishAt: { toMillis: () => 5_000 }, premiere: true };
    expect(parseScheduledChapter('three', raw)).toEqual(planned);
  });
  it('zamanı ya da metni olmayan doküman yok sayılır', () => {
    expect(parseScheduledChapter('x', { content: 'a' })).toBeNull();
    expect(parseScheduledChapter('x', { publishAt: 5 })).toBeNull();
    expect(parseScheduledChapter('x', null)).toBeNull();
  });
  it('eksik kelime sayısı metinden hesaplanır, kimlik doküman kimliğine düşer', () => {
    expect(parseScheduledChapter('x', { content: 'üç kelime var', publishAt: 9 })).toMatchObject({ chapterId: 'x', wordCount: 3, premiere: false });
  });
});

describe('splitScheduled', () => {
  it('sunucudaki planlı bölüm taslaktan çıkar; işaret taslağa sızmaz', () => {
    expect(splitScheduled([one, two, plannedRow], 'three')).toEqual({
      draft: [one, two], scheduled: { id: 'three', title: 'Üç', content: 'Planlı metin' },
    });
  });
  it('plan yoksa işaretli bölüm de taslağa döner (iptal edildi ya da sunucu yayınladı)', () => {
    expect(splitScheduled([one, plannedRow], null)).toEqual({ draft: [one, { id: 'three', title: 'Üç', content: 'Planlı metin' }], scheduled: null });
  });
  it('planı bilmeyen eski liste (işaretsiz) planlı bölümü yine taslağa yazamaz', () => {
    const stale = { id: 'three', title: 'Üç', content: 'Eski cihazdaki düzeltme' };
    expect(splitScheduled([one, stale], 'three')).toEqual({ draft: [one], scheduled: stale });
  });
  it('listede olmayan plan: taslak olduğu gibi', () => {
    expect(splitScheduled([one, two], 'three')).toEqual({ draft: [one, two], scheduled: null });
  });
});

describe('mergeScheduled', () => {
  it('planlı bölüm sonda, durum bilgisiyle', () => {
    expect(mergeScheduled([one, two], planned)).toEqual([one, two, plannedRow]);
  });
  it('taslakta aynı kimlik kalmışsa (eski sızıntı) tekrarlanmaz', () => {
    expect(mergeScheduled([one, { ...plannedRow, schedule: undefined }, two], planned)).toEqual([one, two, plannedRow]);
  });
  it('plan yoksa taslak aynen', () => {
    const draft = [one];
    expect(mergeScheduled(draft, null)).toBe(draft);
  });
  it('birleştir → ayır gidiş dönüşü taslağı değiştirmez', () => {
    expect(splitScheduled(mergeScheduled([one, two], planned), 'three').draft).toEqual([one, two]);
  });
});

describe('scheduleBlocker', () => {
  const story = { isPublished: true, chapterIds: ['one'], chaptersCount: 1 };
  const chapters = [one, two];
  it('yayındaki hikâyenin sonundaki yeni bölüm planlanır', () => {
    expect(scheduleBlocker({ chapters, chapterId: 'two', story, scheduledId: null })).toBeNull();
  });
  it('ilk bölüm (hikâye yayında değil) planlanamaz', () => {
    expect(scheduleBlocker({ chapters, chapterId: 'two', story: { ...story, isPublished: false }, scheduledId: null })).toBe('not_published');
  });
  it('hikâye başına tek plan', () => {
    expect(scheduleBlocker({ chapters, chapterId: 'two', story, scheduledId: 'x' })).toBe('exists');
  });
  it('sondaki değil ya da yayındaki bölüm planlanamaz', () => {
    expect(scheduleBlocker({ chapters, chapterId: 'one', story, scheduledId: null })).toBe('not_last');
    expect(scheduleBlocker({ chapters: [one], chapterId: 'one', story, scheduledId: null })).toBe('not_new');
  });
  it('kimlik listesi olmayan eski hikâyede sayıya bakılır', () => {
    const legacy = { isPublished: true, chaptersCount: 2 };
    expect(scheduleBlocker({ chapters, chapterId: 'two', story: legacy, scheduledId: null })).toBe('not_new');
    expect(scheduleBlocker({ chapters: [one, two, plannedRow], chapterId: 'three', story: legacy, scheduledId: null })).toBeNull();
  });
  it('boş bölüm planlanamaz', () => {
    expect(scheduleBlocker({ chapters: [one, { ...two, content: '  ' }], chapterId: 'two', story, scheduledId: null })).toBe('empty');
  });
});

describe('publishTimeError', () => {
  const now = 1_000_000;
  it('15 dk öncesi ve 30 gün sonrası reddedilir', () => {
    expect(publishTimeError(now + 14 * 60_000, now)).toBe('too_soon');
    expect(publishTimeError(now - 1, now)).toBe('too_soon');
    expect(publishTimeError(now + 15 * 60_000, now)).toBeNull();
    expect(publishTimeError(now + MAX_SCHEDULE_LEAD_MS, now)).toBeNull();
    expect(publishTimeError(now + MAX_SCHEDULE_LEAD_MS + 1, now)).toBe('too_late');
    expect(publishTimeError(Number.NaN, now)).toBe('too_soon');
  });
  it('deneme için daha kısa alt sınır verilebilir', () => {
    expect(publishTimeError(now + 5 * 60_000, now, 4 * 60_000)).toBeNull();
  });
});

it('doküman gövdesi ve nextChapter künyesi', () => {
  expect(scheduledBody(two)).toEqual({ sourceId: 'two', title: 'İki', content: 'Taslak metni', wordCount: 2 });
  expect(nextChapterOf(two, 2, { publishAt: 7, premiere: false })).toEqual({ chapterId: 'two', number: 2, title: 'İki', publishAt: 7, premiere: false });
  expect(nextChapterOf(two, 0, { publishAt: 7, premiere: true }).number).toBe(1);
  expect(scheduledEdited({ ...two, content: 'yeni' }, { ...planned, title: 'İki', content: 'Taslak metni' })).toBe(true);
  expect(scheduledEdited(two, { ...planned, title: 'İki', content: 'Taslak metni' })).toBe(false);
});

it('yeni bölüm planlı bölümün önüne eklenir', () => {
  expect(insertChapter([one, plannedRow], two)).toEqual({ chapters: [one, two, plannedRow], index: 1 });
  expect(insertChapter([one], two)).toEqual({ chapters: [one, two], index: 1 });
  expect(insertChapter([], two)).toEqual({ chapters: [two], index: 0 });
});

describe('withScheduledPublished', () => {
  it('planlı bölüm yayındakilerin arkasına girer, işareti kalkar; taslak bölüm yerinde kalır', () => {
    const next = withScheduledPublished([one, two, plannedRow], [one], 'three', 'three');
    expect(next?.chapters).toEqual([one, { id: 'three', title: 'Üç', content: 'Planlı metin' }, two]);
    expect(next?.published.map(chapter => chapter.id)).toEqual(['one', 'three']);
    expect(next?.index).toBe(1);
  });
  it('yayında bölüm yoksa başa; planlı bölüm bulunamazsa null', () => {
    expect(withScheduledPublished([plannedRow], [], 'three', 'three')?.chapters.map(chapter => chapter.id)).toEqual(['three']);
    expect(withScheduledPublished([one], [one], 'three', 'one')).toBeNull();
  });
});

describe('imprintNumber', () => {
  it('taslak bölümde editördeki yer', () => {
    expect(imprintNumber([one, two, plannedRow], 1, [one])).toBe(2);
  });
  it('planlı bölüm, önündeki yeni taslak bölüme rağmen yayındakilerin arkasından sayılır', () => {
    expect(imprintNumber([one, two, plannedRow], 2, [one])).toBe(2);
  });
  it('Planla sekmesinde planlanacak son bölüm de yayındakilerin arkasından', () => {
    expect(imprintNumber([one, two, { ...plannedRow, schedule: undefined }], 2, [one], true)).toBe(2);
    expect(imprintNumber([one, two, { ...plannedRow, schedule: undefined }], 2, [one])).toBe(3);
  });
});
