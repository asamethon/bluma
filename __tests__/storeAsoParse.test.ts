// eslint-disable-next-line @typescript-eslint/no-require-imports -- düz dosya okuma; jest depo kökünde çalışır
const fs = require('fs');
// Node CLI ayrıştırıcısı CommonJS olarak çalışır.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const aso = require('../scripts/store/lib/asoParse.cjs');

const md: string = fs.readFileSync('docs/V4-MAGAZA-GONDERIM.md', 'utf8');
type Field = { text: string; declared: number };
type Loc = { asc: string; fields: Record<string, Field> };

const texts: Loc[] = aso.buildStoreTexts(md);
const byAsc = Object.fromEntries(texts.map((l) => [l.asc, l]));

test('13 yerel ayarın hepsi bulunuyor, kodlar App Store Connect kodu', () => {
  expect(texts.map((l) => l.asc)).toEqual([
    'tr', 'en-US', 'en-GB', 'es-MX', 'es-ES', 'pt-BR', 'pt-PT', 'id', 'de-DE', 'ar-SA', 'ja', 'ko', 'zh-Hant',
  ]);
});

test('her dilde dört alan dolu; Ad/Alt başlık yalnız en-GB için', () => {
  for (const l of texts) {
    const keys = Object.keys(l.fields).sort();
    const expected = ['description', 'keywords', 'promotionalText', 'releaseNotes'];
    if (l.asc === 'en-GB') expected.push('name', 'subtitle');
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
