import { activeToken, applySuggestion } from '@/features/feed/utils/suggestToken';

describe('activeToken', () => {
  it('imlecin önündeki @anma ve #etiket', () => {
    expect(activeToken('selam @mer', 10)).toEqual({ kind: 'mention', query: 'mer', start: 6, end: 10 });
    expect(activeToken('#sonTr', 6)).toEqual({ kind: 'tag', query: 'sonTr', start: 0, end: 6 });
    expect(activeToken('çok iyi #', 9)).toEqual({ kind: 'tag', query: '', start: 8, end: 9 });
  });
  it('Türkçe harfler kelimenin parçası', () => {
    expect(activeToken('#kırıkcam', 9)?.query).toBe('kırıkcam');
  });
  it('kelime içinde ya da boşluktan sonra öneri yok', () => {
    expect(activeToken('mail@site', 9)).toBeNull();
    expect(activeToken('@mert ', 6)).toBeNull();
    expect(activeToken('düz metin', 9)).toBeNull();
  });
  it('imleç kelimenin ortasındaysa son kelimenin sonuna kadar', () => {
    expect(activeToken('@mertyazar selam', 3)).toEqual({ kind: 'mention', query: 'me', start: 0, end: 10 });
  });
});

describe('applySuggestion', () => {
  it('yazılanı tamamlar, boşluk ekler, imleci arkasına koyar', () => {
    const token = activeToken('selam @mer', 10)!;
    expect(applySuggestion('selam @mer', token, 'mertyazar')).toEqual({ text: 'selam @mertyazar ', cursor: 17 });
  });
  it('arkada boşluk varsa ikinci boşluk eklenmez', () => {
    const token = activeToken('#so devam', 3)!;
    expect(applySuggestion('#so devam', token, 'sontren')).toEqual({ text: '#sontren devam', cursor: 9 });
  });
});
