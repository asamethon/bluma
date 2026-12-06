import { splitBody } from '@/features/feed/utils/bodyTokens';

describe('splitBody', () => {
  const mentions = [{ id: 'u1', username: 'Ayse_K' }, { id: 'u2', username: null }];

  it('yazarken her @kelimeyi anma sayar', () => {
    expect(splitBody('selam @kimse').map(p => p.kind)).toEqual(['text', 'mention']);
  });

  it('yayınlanmış gönderide yalnız çözülen kullanıcı anma olur, kimliğini taşır', () => {
    expect(splitBody('@ayse_k ve @yok #etiket', { mentions })).toEqual([
      { text: '@ayse_k', kind: 'mention', userId: 'u1' },
      { text: ' ve ', kind: 'text' },
      { text: '@yok', kind: 'text' },
      { text: ' ', kind: 'text' },
      { text: '#etiket', kind: 'tag' },
    ]);
  });

  it('kullanıcı adı olmayan kayıt hiçbir @kelimeyle eşleşmez', () => {
    expect(splitBody('@null', { mentions })).toEqual([{ text: '@null', kind: 'text' }]);
  });
});
