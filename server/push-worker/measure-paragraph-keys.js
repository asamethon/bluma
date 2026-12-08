// Paragraf yorumu anahtarının eşik ölçümü (docs/V4-FAZ3-PLANI.md §4, PR 3.9). SALT OKUMA:
// Firestore'a hiçbir şey yazmaz. Yayındaki bölümlerin dolu satırlarında:
//   - çakışma: bölüm içinde tekrar eden satır (~N soneki) ve farklı metnin aynı anahtarı,
//   - düzenleme dayanıklılığı: satıra yapay küçük düzenleme (kelime değiştir / ekle / harf
//     düzelt) sonrası anahtarın Hamming ≤ eşik kalma oranı,
//   - yanlış eşleşme: satıra bölümdeki EN YAKIN başka satırın Hamming ≤ eşik olma oranı.
// Okuyucu eşiği 14, 4 kelimeden kısa satır yalnız birebir eşleşir (paragraphAnchors.ts).
//
// Kullanım:
//   GOOGLE_APPLICATION_CREDENTIALS=… node measure-paragraph-keys.js [--stories 80] [--min-chars 300] [--out rapor.json]
//   node measure-paragraph-keys.js --file bolumler.txt   (yerel metin; bölümler `\n§§\n` ile ayrılır, Firestore'a bağlanmaz)
import { readFileSync, writeFileSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { hammingDistance, normalizeParagraph, paragraphKey } from './paragraphKey.js';

const arg = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : fallback;
};
const STORIES = Number(arg('--stories', 80));
const MIN_CHARS = Number(arg('--min-chars', 300));
const OUT = arg('--out', null);
const FILE = arg('--file', null);
const THRESHOLDS = [8, 10, 12, 14, 16, 18];
const MIN_WORDS = 4;

/** Okuyucuyla aynı bölme: görsel paragraf `\n\n`, birim onun içindeki dolu satır. */
function chapterUnits(content) {
  return content.split('\n\n').filter(paragraph => paragraph.trim())
    .flatMap(paragraph => paragraph.split('\n'))
    .map(text => ({ text, normalized: normalizeParagraph(text), key: paragraphKey(text) }))
    .filter(line => line.key);
}

/** Üç yapay düzenleme; satır sırasına bağlı, her koşuda aynı. */
function edits(normalized, seed) {
  const words = normalized.split(' ');
  const at = seed % words.length;
  const swap = [...words];
  swap[at] = 'kelime';
  const insert = [...words];
  insert.splice(at, 0, 'sonra');
  const typo = [...words];
  typo[at] = typo[at].length > 2 ? typo[at].slice(0, -1) : `${typo[at]}a`;
  return [swap, insert, typo].map(list => list.join(' '));
}

function measureChapter(units, totals) {
  const seen = new Map();
  for (const unit of units) {
    totals.lines++;
    const prior = seen.get(unit.key);
    if (prior === undefined) seen.set(unit.key, unit.normalized);
    else if (prior === unit.normalized) totals.repeated++;
    else totals.hashCollisions++;
  }
  units.forEach((unit, index) => {
    if (unit.normalized.split(' ').length < MIN_WORDS) return;
    totals.long++;
    for (const edited of edits(unit.normalized, index)) {
      const distance = hammingDistance(unit.key, paragraphKey(edited));
      THRESHOLDS.forEach(limit => { if (distance <= limit) totals.kept[limit]++; });
      totals.editsTried++;
    }
    let nearest = 65;
    units.forEach((other, at) => {
      if (at !== index && other.normalized !== unit.normalized) {
        nearest = Math.min(nearest, hammingDistance(unit.key, other.key));
      }
    });
    THRESHOLDS.forEach(limit => { if (nearest <= limit) totals.falseNear[limit]++; });
  });
}

/** Bölüm metinleri: yerel dosyadan ya da yayındaki hikâyelerden (salt okuma). */
async function loadChapters() {
  if (FILE) return { stories: 1, chapters: readFileSync(FILE, 'utf8').split('\n§§\n') };
  const db = getFirestore(initializeApp({ credential: applicationDefault() }));
  const stories = await db.collection('stories').where('isPublished', '==', true).limit(STORIES).get();
  const chapters = [];
  for (const story of stories.docs) {
    const snapshot = await story.ref.collection('chapters').get();
    snapshot.docs.forEach(chapter => chapters.push(chapter.get('content')));
  }
  return { stories: stories.size, chapters };
}

async function main() {
  const source = await loadChapters();
  const zero = () => Object.fromEntries(THRESHOLDS.map(limit => [limit, 0]));
  const totals = { stories: source.stories, chapters: 0, lines: 0, long: 0, repeated: 0, hashCollisions: 0,
    editsTried: 0, kept: zero(), falseNear: zero() };
  for (const content of source.chapters) {
    if (typeof content !== 'string' || content.length < MIN_CHARS) continue;
    totals.chapters++;
    measureChapter(chapterUnits(content), totals);
  }
  const pct = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : '—');
  console.log(`${totals.stories} hikâye · ${totals.chapters} bölüm (≥${MIN_CHARS} karakter) · ${totals.lines} dolu satır`);
  console.log(`tekrar eden satır (~N): ${pct(totals.repeated, totals.lines)} · farklı metin aynı anahtar: ${totals.hashCollisions}`);
  console.log(`≥${MIN_WORDS} kelimelik satır: ${totals.long}`);
  console.log('eşik | düzenleme sonrası tanınır | en yakın başka satır eşik içinde');
  for (const limit of THRESHOLDS) {
    console.log(`${String(limit).padStart(4)} | ${pct(totals.kept[limit], totals.editsTried).padStart(25)} | ${pct(totals.falseNear[limit], totals.long)}`);
  }
  if (OUT) writeFileSync(OUT, JSON.stringify(totals, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
