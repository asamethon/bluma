import { notificationTarget } from '@/features/notifications/utils/notificationTarget';

describe('notificationTarget', () => {
  it.each([
    [{ type: 'follow_request' }, '/profile/follow-requests'],
    [{ type: 'follow_accepted', senderId: 'u1' }, '/user/u1'],
    [{ type: 'message', data: { senderId: 'u2' } }, '/messages/u2'],
    [{ type: 'comment', data: { storyId: 's1', chapterIndex: '2', parentId: 'c1' } }, '/story/s1/comments?chapter=2'],
    [{ type: 'comment', data: { storyId: 's1', chapterIndex: '2', commentId: 'r1', chapterId: 'ch', paragraphKey: 'a b' } } as never,
      '/story/s1?chapter=2&paragraph=a%20b&commentId=r1'],
    [{ type: 'mention', data: { storyId: 's1', chapterIndex: '0', chapterId: 'ch', paragraphKey: 'k' } } as never, '/story/s1?chapter=0&paragraph=k'],
    [{ type: 'like', data: { storyId: 's1', chapterIndex: '1', commentId: 'c9', chapterId: 'ch', paragraphKey: 'k' } } as never,
      '/story/s1?chapter=1&paragraph=k&commentId=c9'],
    [{ type: 'like', data: { storyId: 's1', chapterIndex: '1', commentId: 'c9' } } as never, '/story/s1/comments?chapter=1&commentId=c9'],
    [{ type: 'like', data: { storyId: 's1', commentId: 'c9' } } as never, '/story/s1/comments?commentId=c9'],
    [{ type: 'like', data: { storyId: 's1', chapterIndex: '0' } }, '/story/s1?chapter=0'],
    [{ type: 'new_chapter', data: { storyId: 's1', chapterNumber: '3' } }, '/story/s1?chapter=2'],
    [{ type: 'conversation_announcement', data: { conversationId: 'c1' } }, '/conversation/c1'],
    [{ type: 'mention', data: { conversationId: 'c1', commentText: '@ayse' } }, '/conversation/c1'],
    [{ type: 'verify_email' }, '/profile/verify-email'],
    [{ type: 'announcement', data: { tag: 'v3' } }, '/notifications'],
    // Wrapped push'u: eski paket ana sayfayı, yeni paket Wrapped'i açar.
    [{ type: 'announcement', data: { tag: 'wrapped-2026', route: '/(tabs)?wrapped=2026' } }, '/wrapped'],
    [{ type: 'writer_nudge', data: { route: '/story/compose/s1?ch=0' } }, '/story/compose/s1?ch=0'],
    [{ data: { storyId: 's1', commentText: 'Yanıt' } }, '/story/s1/comments'],
    [{ data: { storyId: 's1', chapterNumber: '4' } }, '/story/s1?chapter=3'],
  ] as const)('ilgili ekrana yönlendirir: %p', (notification, expected) => {
    expect(notificationTarget(notification)).toEqual({ kind: 'route', value: expected });
  });

  it('okuyucu bildirimleri: hatırlatılan bölüm ya da anketin bölümü; sırası yoksa hikâye', () => {
    expect(notificationTarget({ type: 'chapter_reminder', data: { storyId: 's1', chapterId: 'c3', chapterNumber: 3 } }))
      .toEqual({ kind: 'route', value: '/story/s1?chapter=2' });
    expect(notificationTarget({ type: 'poll_result', data: { storyId: 's1', chapterId: 'c2', chapterNumber: 2 } }))
      .toEqual({ kind: 'route', value: '/story/s1?chapter=1' });
    expect(notificationTarget({ type: 'poll_result', data: { storyId: 's1', chapterId: 'c2' } }))
      .toEqual({ kind: 'route', value: '/story/s1/preview' });
  });

  it('prömiyer: okur odaya, yazar özete; bölüm kimliği yoksa olağan yol', () => {
    expect(notificationTarget({ type: 'premiere_started', data: {
      storyId: 's1', storyTitle: 'Son Tren', chapterId: 'c12', chapterNumber: 12 } }))
      .toEqual({ kind: 'route', value: '/premiere/c12?story=s1&title=Son%20Tren&n=12&src=notification' });
    expect(notificationTarget({ type: 'premiere_summary', data: {
      storyId: 's1', chapterId: 'c12', chapterNumber: 12, i18n: { titleKey: 't', params: { story: 'Son Tren', chapter: 12 } } } }))
      .toEqual({ kind: 'route', value: '/premiere/c12/summary?story=s1&title=Son%20Tren&n=12' });
    expect(notificationTarget({ type: 'premiere_started', data: { storyId: 's1' } })).toBeNull();
  });

  it('planlı yayın: ertelendi hikâye sayfasına, yayınlanamadı Stüdyo\'daki planlı bölüme', () => {
    expect(notificationTarget({ type: 'chapter_postponed', data: { storyId: 's1', chapterId: 'c3' } }))
      .toEqual({ kind: 'route', value: '/story/s1/preview' });
    expect(notificationTarget({ type: 'schedule_failed', data: { storyId: 's 1', chapterId: 'c3' } }))
      .toEqual({ kind: 'route', value: '/(tabs)/write?scheduled=s%201' });
  });

  it('Yazara Sor: yazar Gelen sorular\'a (özet de), soran yanıt gönderisine', () => {
    expect(notificationTarget({ type: 'question_received', data: { questionId: '42' } }))
      .toEqual({ kind: 'route', value: '/questions' });
    expect(notificationTarget({ type: 'question_received', data: { digest: true, count: 4 } }))
      .toEqual({ kind: 'route', value: '/questions' });
    expect(notificationTarget({ type: 'question_answered', senderId: 'author', data: { questionId: '42', postId: 'p 9' } }))
      .toEqual({ kind: 'route', value: '/post/p%209' });
    expect(notificationTarget({ type: 'question_answered', data: { questionId: '42' } }))
      .toEqual({ kind: 'route', value: '/notifications' });
  });

  it('Sadık Okur: kutlama ekranı (hikâye ve başlıkla), başlık yoksa i18n parametresinden', () => {
    expect(notificationTarget({ type: 'loyal_reader', data: { storyId: 's 1', storyTitle: 'Son Tren', rank: 3 } }))
      .toEqual({ kind: 'route', value: '/loyal/celebrate?storyId=s%201&storyTitle=Son%20Tren' });
    expect(notificationTarget({
      type: 'loyal_reader',
      data: { storyId: 's1', i18n: { titleKey: 't', messageKey: 'm', params: { story: 'Gece & Gündüz', rank: 1 } } },
    })).toEqual({ kind: 'route', value: '/loyal/celebrate?storyId=s1&storyTitle=Gece%20%26%20G%C3%BCnd%C3%BCz' });
    expect(notificationTarget({ type: 'loyal_reader', data: { storyId: 's1' } }))
      .toEqual({ kind: 'route', value: '/loyal/celebrate?storyId=s1' });
  });

  it('bozuk bölüm numarasını güvenli varsayılanla açar', () => {
    expect(notificationTarget({ type: 'new_chapter', data: { storyId: 's1', chapterNumber: 'x' } }))
      .toEqual({ kind: 'route', value: '/story/s1?chapter=0' });
  });

  it('geçersiz duyuru bağlantısı yerine bildirim listesini açar', () => {
    expect(notificationTarget({ type: 'announcement', data: { url: 'javascript:alert(1)', route: '//evil' } }))
      .toEqual({ kind: 'route', value: '/notifications' });
  });
});
