import { canSubmit, emptyDraft, initialDraft, toInput, toolEnabled, type Draft } from '@/features/feed/utils/composeDraft';

const draft = (patch: Partial<Draft>): Draft => ({ ...emptyDraft(), ...patch });
const quote = { text: 'Rüzgâr sararmış bir mektup getirdi.', storyId: 's1' };

describe('composeDraft · okuyucudan alıntı (3.11)', () => {
  it('alıntı + bölüm bağı rota parametrelerinden kurulur; spoiler açık, teori kapalı', () => {
    const initial = initialDraft({ quoteText: `  ${quote.text} `, quoteStory: 's1', chapterId: 'c1', chapterNumber: '3', storyTitle: 'Hikâye' });
    expect(initial.quote).toEqual(quote);
    expect(initial.chapterLink).toEqual({ storyId: 's1', storyTitle: 'Hikâye', chapterId: 'c1', chapterNumber: 3, spoiler: true, theory: false });
  });

  it('bölüm kimliği yoksa yalnız alıntı', () => {
    const initial = initialDraft({ quoteText: quote.text, quoteStory: 's1' });
    expect(initial.quote).toEqual(quote);
    expect(initial.chapterLink).toBeUndefined();
  });

  it('teori akışı değişmedi', () => {
    expect(initialDraft({ theoryStory: 's1', chapterId: 'c1', chapterNumber: '2' }).chapterLink?.theory).toBe(true);
  });

  it('alıntı tek başına paylaşılabilir ve API gövdesine girer', () => {
    const value = draft({ quote });
    expect(canSubmit(value)).toBe(true);
    expect(toInput(value).quote).toEqual(quote);
  });

  it('alıntı görsel, GIF, şarkı, anket ve hikâye ekini dışlar; bölüm bağına izin verir', () => {
    const value = draft({ quote });
    for (const tool of ['image', 'gif', 'song', 'poll', 'story'] as const) expect(toolEnabled(value, tool)).toBe(false);
    expect(toolEnabled(value, 'chapter')).toBe(true);
  });

  it('teşekkür taslağı: hazır metin ve spoilersız düz bölüm bağı', () => {
    const initial = initialDraft({ text: 'Teşekkürler! #İlkOkurlar', linkStory: 's1', chapterId: 'c1', chapterNumber: '12', storyTitle: 'Son Tren' });
    expect(initial.body).toBe('Teşekkürler! #İlkOkurlar');
    expect(initial.chapterLink).toEqual({
      storyId: 's1', storyTitle: 'Son Tren', chapterId: 'c1', chapterNumber: 12, spoiler: false, theory: false,
    });
  });
});
