import { emptyPollDraft, pollDraftBody, pollDraftFrom } from '@/features/story/utils/chapterPollDraft';

describe('bölüm anketi taslağı', () => {
  it('boş taslak iki boş seçenekle, sonuç açıklama açık başlar', () => {
    expect(emptyPollDraft()).toEqual({ question: '', options: ['', ''], revealNext: true });
    expect(pollDraftBody(emptyPollDraft())).toBeNull();
  });

  it('boşlukları toplar, boş seçenek satırını atar', () => {
    expect(pollDraftBody({ question: '  Kim  yaktı? ', options: [' Nil ', '', 'Makinist'], revealNext: false }))
      .toEqual({ question: 'Kim yaktı?', options: ['Nil', 'Makinist'], revealNext: false });
  });

  it('tek seçenek ya da aynı seçenek (büyük/küçük harf) geçmez', () => {
    expect(pollDraftBody({ question: 'Soru', options: ['Evet', ' '], revealNext: true })).toBeNull();
    expect(pollDraftBody({ question: 'Soru', options: ['IRMAK', 'ırmak'], revealNext: true })).toBeNull();
    expect(pollDraftBody({ question: ' ', options: ['a', 'b'], revealNext: true })).toBeNull();
  });

  it('kayıtlı anketten taslak', () => {
    const poll = {
      question: 'Kim?', options: [{ label: 'A' }, { label: 'B', votes: 3 }],
      totalVotes: 3, closed: false, myVote: null, notify: false, revealNext: false,
    };
    expect(pollDraftFrom(poll)).toEqual({ question: 'Kim?', options: ['A', 'B'], revealNext: false });
    expect(pollDraftFrom(null)).toEqual(emptyPollDraft());
  });
});
