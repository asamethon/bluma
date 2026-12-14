import { buildIndex, safeImageUrl, storyRef } from '@/server/push-worker/wrapped/index.js';
import { MAX_DOC_BYTES, docBytes, largestDocs, oversizedDocs } from '@/server/push-worker/wrapped/size.js';
import { writeUserDocs } from '@/server/push-worker/wrapped/write.js';

const BASE64 = `data:image/jpeg;base64,${'A'.repeat(120_000)}`;
const URL = 'https://blumaimg.d4tecompany.com/i/kapak.jpg';

describe('safeImageUrl', () => {
  it('data URI → null', () => expect(safeImageUrl(BASE64)).toBeNull());
  it('2048 ve üstü karakterlik URL → null', () => {
    expect(safeImageUrl(`https://x.com/${'a'.repeat(2048)}`)).toBeNull();
    expect(safeImageUrl(`https://x.com/${'a'.repeat(2048 - 'https://x.com/'.length)}`)).toBeNull();
  });
  it('normal https URL korunur', () => expect(safeImageUrl(URL)).toBe(URL));
  it('http URL korunur', () => expect(safeImageUrl('http://example.com/a.png')).toBe('http://example.com/a.png'));
  it('boş, null, undefined ve metin olmayan → null', () => {
    for (const v of ['', null, undefined, 42, {}, 'file:///tmp/a.png', ' https://x.com/a.png']) expect(safeImageUrl(v)).toBeNull();
  });
});

describe('storyRef / person: base64 alan kalmaz', () => {
  const ix = buildIndex({
    users: [
      { id: 'yazar', data: { displayName: 'Yazar', username: 'yazar', profileImage: BASE64 } },
      { id: 'temiz', data: { displayName: 'Temiz', username: 'temiz', profileImage: URL } },
    ],
    auth: new Map([['yazar', { disabled: false }], ['temiz', { disabled: false }]]),
    stories: [
      { id: 'eski', data: { authorId: 'yazar', title: 'Eski', isPublished: true, coverImage: BASE64 } },
      { id: 'yeni', data: { authorId: 'temiz', title: 'Yeni', isPublished: true, coverImage: URL } },
    ],
    blocks: [],
  });

  it('base64 kapak ve avatar null olur', () => {
    expect(storyRef(ix, 'eski').coverImage).toBeNull();
    expect(ix.person('yazar').profileImage).toBeNull();
    expect(JSON.stringify([storyRef(ix, 'eski'), ix.person('yazar')])).not.toContain('base64');
  });

  it('gerçek adresler korunur', () => {
    expect(storyRef(ix, 'yeni').coverImage).toBe(URL);
    expect(ix.person('temiz').profileImage).toBe(URL);
  });
});

/** Sahte Firestore: batch.set yolları kaydeder; failOn'daki batch sırası commit'te hata verir. */
function fakeDb(failOn: number[] = []) {
  const written: string[] = [];
  let batches = 0;
  return {
    written,
    doc: (path: string) => path,
    batch() {
      const index = batches++;
      const pending: string[] = [];
      return {
        set: (path: string) => { pending.push(path); },
        commit: async () => {
          if (failOn.includes(index)) throw new Error('INVALID_ARGUMENT');
          written.push(...pending);
        },
      };
    },
  };
}

const small = (n: number) => ({ version: 1, visitedStories: n });
const huge = { version: 1, topAuthor: { profileImage: 'A'.repeat(MAX_DOC_BYTES) } };

describe('boyut koruması', () => {
  it('900 KiB üstü doküman atlanır, diğerleri yazılır', async () => {
    const db = fakeDb();
    const log = jest.fn();
    const result = await writeUserDocs(db, [['a', small(1)], ['dev', huge], ['b', small(2)]], { log });
    expect(db.written).toEqual(['users/a/wrapped/2026', 'users/b/wrapped/2026']);
    expect(result).toEqual({ written: 2, skipped: ['dev'], failed: [] });
    expect(log.mock.calls[0][0]).toMatch(/^ATLANDI dev: \d+ bayt/);
  });

  it('hata veren batch loglanır, sonraki batch yine yazılır', async () => {
    const db = fakeDb([0]);
    const log = jest.fn();
    const targets = ['a', 'b', 'c', 'd', 'e'].map((uid, i) => [uid, small(i)] as [string, object]);
    const result = await writeUserDocs(db, targets, { log, batchSize: 2 });
    expect(result.failed).toEqual(['a', 'b']);
    expect(result.written).toBe(3);
    expect(db.written).toEqual(['users/c/wrapped/2026', 'users/d/wrapped/2026', 'users/e/wrapped/2026']);
    expect(log.mock.calls[0][0]).toBe('BATCH HATASI 1–2 (a … b): INVALID_ARGUMENT');
  });

  it('rapor yardımcıları: en büyükler ve sınırı aşanlar', () => {
    const docs = new Map<string, object>([['a', small(1)], ['dev', huge], ['b', small(22)]]);
    expect(largestDocs(docs, 2).map(([uid]) => uid)).toEqual(['dev', 'b']);
    expect(oversizedDocs(docs)).toEqual([['dev', docBytes(huge)]]);
    expect(docBytes(huge)).toBeGreaterThan(MAX_DOC_BYTES);
  });
});
