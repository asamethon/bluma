import type { Story } from '@/types';
import {
  interleaveSuggestions, parseSuggestionKey, pickSuggestions, suggestionKey, suggestionSlots,
} from '@/features/feed/utils/suggestions';

const story = (id: string, authorId = 'a') => ({ id, authorId }) as Story;
const keys = (n: number) => Array.from({ length: n }, (_, i) => `p:${i}`);
const S = ['s:p:x', 's:p:y', 's:p:z'];

describe('interleaveSuggestions', () => {
  it('boş listede tek öneri kartı', () => {
    expect(interleaveSuggestions([], S)).toEqual(['s:p:x']);
  });
  it('az içerikte (1 öğe) öğeden sonra', () => {
    expect(interleaveSuggestions(keys(1), S)).toEqual(['p:0', 's:p:x']);
  });
  it('4. öğeden sonra, ardından her 8 öğede bir', () => {
    const rows = interleaveSuggestions(keys(20), S);
    expect(rows.indexOf('s:p:x')).toBe(4);
    expect(rows.indexOf('s:p:y')).toBe(13);
    expect(rows.indexOf('s:p:z')).toBe(22);
  });
  it('öneri bitince listeyi bozmaz', () => {
    expect(interleaveSuggestions(keys(12), ['s:p:x']).filter(k => k.startsWith('s:'))).toEqual(['s:p:x']);
  });
  it('slot sayısı serpiştirmeyle aynı', () => {
    for (const n of [0, 1, 3, 4, 5, 11, 12, 20, 30]) {
      const many = Array.from({ length: 20 }, (_, i) => `s:p:${i}`);
      expect(interleaveSuggestions(keys(n), many).length - n).toBe(suggestionSlots(n));
    }
  });
});

describe('pickSuggestions', () => {
  it('akıştakileri, kendi hikâyesini ve tekrarları çıkarır; zevk önce', () => {
    const result = pickSuggestions({
      recommended: [story('r1'), story('feed1')],
      popular: [story('r1'), story('mine', 'me'), story('p1')],
      exclude: new Set(['feed1']),
      ownId: 'me',
    });
    expect(result.map(entry => `${entry.reason}:${entry.story.id}`)).toEqual(['r:r1', 'p:p1']);
  });
});

describe('suggestion keys', () => {
  it('gidip gelir', () => {
    const key = suggestionKey({ story: story('abc:1'), reason: 'r' });
    expect(parseSuggestionKey(key)).toEqual({ reason: 'r', storyId: 'abc:1' });
    expect(parseSuggestionKey('p:1')).toBeNull();
  });
});
