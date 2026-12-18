// eslint-disable-next-line @typescript-eslint/no-require-imports -- düz dosya okuma; jest depo kökünde çalışır
const fs = require('fs');
// Node CLI ayrıştırıcısı CommonJS olarak çalışır.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const aso = require('../scripts/store/lib/asoParse.cjs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const appInfo = require('../scripts/store/lib/appInfoParse.cjs');

const md: string = fs.readFileSync('docs/V4-MAGAZA-GONDERIM.md', 'utf8');
const namesMd: string = fs.readFileSync('docs/BLUMA-3.0.0-MAGAZA-METINLERI.md', 'utf8');
const names = appInfo.buildAppInfoNames(namesMd);
type Field = { text: string; declared: number };
type Loc = { asc: string; fields: Record<string, Field> };

const texts: Loc[] = aso.buildStoreTexts(md, names);
const byAsc = Object.fromEntries(texts.map((l) => [l.asc, l]));

test('13 yerel ayarın hepsi bulunuyor, kodlar App Store Connect kodu', () => {
  expect(texts.map((l) => l.asc)).toEqual([
    'tr', 'en-US', 'en-GB', 'es-MX', 'es-ES', 'pt-BR', 'pt-PT', 'id', 'de-DE', 'ar-SA', 'ja', 'ko', 'zh-Hant',
  ]);
});

test('her dilde dört alan dolu; Ad/Alt başlık tr dışındaki 12 dilde', () => {
  for (const l of texts) {
    const keys = Object.keys(l.fields).sort();
    const expected = ['description', 'keywords', 'promotionalText', 'releaseNotes'];
    if (l.asc !== 'tr') expected.push('name', 'subtitle');
    expect(keys).toEqual(expected.sort());
  }
});

test('hiçbir alan Apple sınırını aşmıyor', () => {
  for (const l of texts) {
    for (const r of aso.checkLimits(l.fields)) {
      expect({ loc: l.asc, ...r, ok: r.length <= r.limit }).toEqual({ loc: l.asc, ...r, ok: true });
    }
  }
});

test('ölçülen uzunluk belgede yazan sayıyla aynı (ayrıştırma metni kesmiyor)', () => {
  for (const l of texts) {
    for (const [k, v] of Object.entries(l.fields)) {
      expect(`${l.asc}.${k}=${aso.charCount(v.text)}`).toBe(`${l.asc}.${k}=${v.declared}`);
    }
  }
});

test('atıflar ve eşleşmeler: en-GB = en-US, es-ES açıklama ve notlar = es-MX', () => {
  const en = byAsc['en-US'].fields;
  const gb = byAsc['en-GB'].fields;
  expect(gb.promotionalText.text).toBe(en.promotionalText.text);
  expect(gb.description.text).toBe(en.description.text);
  expect(gb.releaseNotes.text).toBe(en.releaseNotes.text);
  expect(gb.keywords.text).not.toBe(en.keywords.text);
  expect(byAsc['es-ES'].fields.description.text).toBe(byAsc['es-MX'].fields.description.text);
  expect(byAsc['es-ES'].fields.releaseNotes.text).toBe(byAsc['es-MX'].fields.releaseNotes.text);
  expect(byAsc['es-ES'].fields.keywords.text).not.toBe(byAsc['es-MX'].fields.keywords.text);
});

test('Play alanları App Store alanına karışmıyor', () => {
  expect(byAsc.tr.fields.description.text.startsWith('Ücretsiz. Reklamsız.')).toBe(true);
  for (const l of texts) expect(l.fields.keywords.text).not.toMatch(/\n/);
});

test('eksik dil ve çözülmeyen atıf hata verir', () => {
  const broken = md.replace('### 繁體中文 · `zh-Hant`', '### 繁體中文 · `zh-XX`');
  expect(() => aso.buildStoreTexts(broken)).toThrow(/zh-Hant/);
  const badRef = md.replace('**Description:** es-MX ile aynı', '**Description:** es-AR ile aynı');
  expect(() => aso.buildStoreTexts(badRef)).toThrow(/es-AR/);
});

test('Ad/Alt başlık 3.0.0 belgesinden: doğru bölüm, ≤30, belgedeki sayı ve §6b güncel adıyla aynı', () => {
  expect(Object.keys(names).sort()).toEqual(texts.filter((l) => l.asc !== 'tr').map((l) => l.asc).sort());
  expect(names['es-ES'].section).toMatch(/^Spanish/);
  expect(names['pt-PT'].section).toMatch(/^Portuguese \(Portugal\)/);
  expect(names['ar-SA'].section).toMatch(/^Arabic/);
  expect(names['zh-Hant'].section).toMatch(/^Chinese \(Traditional\)/);
  expect(names['en-GB'].name.text).toBe('Bluma: Read & Write Stories');
  expect(names['en-GB'].subtitle.text).toBe('Free romance, fanfic, novels');
  const aso6b = aso.parseAso(md);
  for (const l of texts.filter((x) => x.asc !== 'tr')) {
    for (const k of ['name', 'subtitle']) {
      const f = l.fields[k];
      expect(`${l.asc}.${k}=${aso.charCount(f.text)}`).toBe(`${l.asc}.${k}=${f.declared}`);
      expect(aso.charCount(f.text)).toBeLessThanOrEqual(30);
    }
    const doc = aso6b[l.asc === 'ar-SA' ? 'ar' : l.asc];
    const current = doc.current || { name: doc.name.text, subtitle: doc.subtitle.text };
    expect({ loc: l.asc, name: l.fields.name.text, subtitle: l.fields.subtitle.text }).toEqual({ loc: l.asc, ...current });
  }
});

test('keyword ∩ Name/Subtitle: küçük harf, noktalama ayıklanır; CJK tam token', () => {
  expect(appInfo.keywordOverlaps('Romance,fantasy,read stories', 'Bluma: Read & Write', 'Free romance, fanfic', 'en'))
    .toEqual([{ keyword: 'Romance', word: 'romance' }, { keyword: 'read stories', word: 'read' }]);
  expect(appInfo.keywordOverlaps('言情,言情小說,免費看', 'Bluma: 小說閱讀與寫作', '言情·奇幻·同人 免費看', 'zh'))
    .toEqual([{ keyword: '言情', word: '言情' }, { keyword: '免費看', word: '免費看' }]);
  expect(appInfo.keywordOverlaps('ılık,İstanbul', 'Istanbul', 'ılık', 'tr')).toEqual([{ keyword: 'ılık', word: 'ılık' }]);
});
