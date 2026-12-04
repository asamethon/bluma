import { bodyLength, canSubmit, emptyDraft, toInput, toolEnabled, type Draft } from '@/features/feed/utils/composeDraft';

const draft = (patch: Partial<Draft>): Draft => ({ ...emptyDraft(), ...patch });
const image = (status: 'uploading' | 'done' = 'done') => ({ localUri: 'file://a', url: 'https://img/a', width: 10, height: 10, status });

describe('composeDraft', () => {
  it('emojiyi tek karakter sayar', () => {
    expect(bodyLength('a😀b')).toBe(3);
  });

  it('boş taslak paylaşılamaz; yalnız ekle paylaşılabilir', () => {
    expect(canSubmit(emptyDraft())).toBe(false);
    expect(canSubmit(draft({ media: { kind: 'image', items: [image()] } }))).toBe(true);
  });

  it('yükleme bitmeden ve sınır aşılınca paylaşılamaz', () => {
    expect(canSubmit(draft({ body: 'x', media: { kind: 'image', items: [image('uploading')] } }))).toBe(false);
    expect(canSubmit(draft({ body: 'x'.repeat(501) }))).toBe(false);
  });

  it('anket soru metni ve iki dolu seçenek ister', () => {
    expect(canSubmit(draft({ poll: { options: ['a', 'b'], durationHours: 24 } }))).toBe(false);
    expect(canSubmit(draft({ body: 'Soru?', poll: { options: ['a', ' '], durationHours: 24 } }))).toBe(false);
    expect(canSubmit(draft({ body: 'Soru?', poll: { options: ['a', 'b', ''], durationHours: 72 } }))).toBe(true);
  });

  it('ek kuralları sunucuyla aynı', () => {
    const withPoll = draft({ poll: { options: ['', ''], durationHours: 24 } });
    expect(toolEnabled(withPoll, 'image')).toBe(false);
    expect(toolEnabled(withPoll, 'story')).toBe(false);
    expect(toolEnabled(withPoll, 'chapter')).toBe(true);
    const withImage = draft({ media: { kind: 'image', items: [image()] } });
    expect(toolEnabled(withImage, 'story')).toBe(true);
    expect(toolEnabled(withImage, 'gif')).toBe(false);
    expect(toolEnabled(draft({ storyId: 's1' }), 'song')).toBe(false);
  });

  it('API gövdesi: boş seçenekler atılır, yanıtta bölüm bağı gönderilmez', () => {
    const d = draft({
      body: ' Soru? ',
      poll: { options: ['a', '', 'b'], durationHours: 24 },
      chapterLink: { storyId: 's', storyTitle: 'S', chapterId: 'c', chapterNumber: 7, spoiler: true, theory: false },
    });
    expect(toInput(d)).toEqual({
      body: 'Soru?', replyPolicy: 'everyone',
      poll: { options: ['a', 'b'], durationHours: 24 },
      chapterLink: { storyId: 's', chapterId: 'c', spoiler: true, theory: false },
    });
    expect(toInput(d, 'p1').chapterLink).toBeUndefined();
  });
});
