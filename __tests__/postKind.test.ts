import { postKind } from '@/features/feed/utils/postKind';

describe('postKind', () => {
  it('yanıt her şeyden önce gelir', () => {
    expect(postKind({ body: 'x', replyTo: '1', poll: { options: ['a', 'b'], durationHours: 24 } })).toBe('reply');
  });
  it('teori, bölüm bağlı gönderiden ayrılır', () => {
    const link = { storyId: 's', chapterId: 'c', spoiler: true };
    expect(postKind({ body: 'x', chapterLink: { ...link, theory: true } })).toBe('theory');
    expect(postKind({ body: 'x', chapterLink: { ...link, theory: false } })).toBe('text');
  });
  it('ekler', () => {
    expect(postKind({ body: 'x', media: { kind: 'image', items: [] } })).toBe('media');
    expect(postKind({ body: 'x', quotedPostId: '9' })).toBe('quote');
    expect(postKind({ body: 'x', storyId: 's' })).toBe('story');
    expect(postKind({ body: 'x' })).toBe('text');
  });
});
