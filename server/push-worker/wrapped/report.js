// Kuru çalıştırma raporu: dağılımlar (sıfırlar dahil), kenar durumlar, kart sayıları.
import { planCards } from './plan.js';
import { MAX_DOC_BYTES, largestDocs, oversizedDocs } from './size.js';
import { ACTIVE_READER_SET, READER_ORDER, READER_SETS, readerTypeOf } from './readerType.js';

const DAY = 86_400_000;
const BUCKETS = [[0, 0], [1, 1], [2, 5], [6, 15], [16, 30], [31, 200], [201, Infinity]];
/** Okur tipi hedefi: hiçbir tip (Hikâye Avcısı dahil) bu payı geçmesin; her tip mümkünse en az %3. */
const TYPE_MAX = 0.4;
const TYPE_MIN = 0.03;

function distribution(values) {
  const nulls = values.filter((v) => v === null || v === undefined).length;
  const nums = values.filter((v) => typeof v === 'number').sort((a, b) => a - b);
  const pct = (p) => (nums.length ? nums[Math.min(nums.length - 1, Math.floor(p * nums.length))] : '-');
  const buckets = BUCKETS.map(([lo, hi]) => {
    const n = nums.filter((v) => v >= lo && v <= hi).length;
    return `${lo === hi ? lo : `${lo}-${hi === Infinity ? '' : hi}`}:${n}`;
  });
  return `${buckets.join('  ')}${nulls ? `  null:${nulls}` : ''}  | medyan ${pct(0.5)}, p90 ${pct(0.9)}, en çok ${nums.at(-1) ?? '-'}`;
}

export function buildReport({ docs, community, undated, joinedFromAuth, oldest, dateFilter, reads }, { now }) {
  const all = [...docs.values()];
  const lines = [];
  const out = (s = '') => lines.push(s);

  out(`Kullanıcı (üye sayılan): ${all.length}`);
  out(`Topluluk: ${community.members} üye, ${community.publishedStories} yayındaki hikâye`);
  out(`Kurucu 1000 (memberNumber 1-1000): ${all.filter((d) => d.founderNumber !== null).length}`);
  out(`Katılım tarihi: users.createdAt ${all.filter((d) => d.joinedAt).length - joinedFromAuth}, Auth'tan ${joinedFromAuth}, yok ${all.filter((d) => !d.joinedAt).length}`);
  out(`En eski kayıt: ${oldest.at === null ? 'yok' : `${new Date(oldest.at).toISOString()} (${oldest.source})`}`);
  out(dateFilter
    ? '  2026 öncesi kayıt VAR: tarih süzmesi AÇIK, tarihsiz kayıtlar sayılmadı.'
    : '  2026 öncesi kayıt yok: tarih süzmesi KAPALI, tarihsiz kayıtlar da sayıldı.');
  out(`Tarihsiz kayıt: ${Object.entries(undated).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  out();
  out('Dağılımlar:');
  const metric = (name, pick) => out(`  ${name.padEnd(20)} ${distribution(all.map(pick))}`);
  metric('uğranan hikâye', (d) => d.visitedStories);
  metric('en sevilen türde', (d) => (d.topGenre ? d.visitedByGenre[d.topGenre] : 0));
  metric('yazarın hikâyesi', (d) => d.topAuthor?.stories ?? 0);
  metric('takip edilen yazar', (d) => d.followedAuthors);
  metric('beğeni', (d) => d.likesGiven);
  metric('yorum', (d) => d.commentsWritten);
  const writers = all.filter((d) => d.writer);
  out(`  yazar sayısı: ${writers.length}`);
  metric('  yayındaki hikâye', (d) => d.writer?.publishedStories ?? 0);
  out(`  (yazarlar arasında) okur: ${distribution(writers.map((d) => d.writer.readers))}`);
  out(`  (yazarlar arasında) yeni takipçi: ${distribution(writers.map((d) => d.writer.newFollowers))}`);
  metric('saatli an', (d) => d.rhythm?.moments ?? 0);
  const minMoments = READER_SETS[ACTIVE_READER_SET].minMoments;
  const share = (pick) => (d) => (d.rhythm?.moments >= minMoments ? Math.round((pick(d.rhythm) / d.rhythm.moments) * 100) : null);
  metric(`  gece payı % (≥${minMoments} an)`, share((r) => r.night));
  metric(`  hafta sonu payı %`, share((r) => r.weekend));
  metric('beğeni + yorum', (d) => d.likesGiven + d.commentsWritten);
  metric('en sevilen tür payı %', (d) => (d.topGenre && d.topGenre !== 'other' && d.visitedStories ? Math.round((d.visitedByGenre[d.topGenre] / d.visitedStories) * 100) : null));
  out();
  readerTypeSets(all.filter((d) => d.visitedStories > 1), out, community);

  const plans = all.map((d) => planCards(d, community));
  const days = (d) => (d.joinedAt ? (now - Date.parse(d.joinedAt)) / DAY : Infinity);
  out();
  out('Kenar durumlar:');
  out(`  az etkileşimli (tek hikâye, beğeni+yorum 0): ${all.filter((d) => d.visitedStories <= 1 && !d.likesGiven && !d.commentsWritten).length}`);
  out(`  yazar olmayan: ${all.length - writers.length}`);
  out(`  bu ay katılan (≤30 gün): ${all.filter((d) => days(d) <= 30).length}`);
  out(`  okuru olmayan yazar: ${writers.filter((d) => d.writer.readers === 0).length}`);
  out();
  const counts = new Map();
  for (const p of plans) counts.set(p.length, (counts.get(p.length) ?? 0) + 1);
  out(`Kart sayısı: ${[...counts].sort((a, b) => a[0] - b[0]).map(([n, c]) => `${n} kart: ${c}`).join(', ')}`);
  out(`3 ya da daha az kart: ${plans.filter((p) => p.length <= 3).length}  (yalnız topluluk kartı: ${plans.filter((p) => p.length === 1).length})`);
  out(`En büyük 5 doküman (uid, bayt): ${largestDocs(docs).map(([uid, b]) => `${uid} ${b}`).join(', ') || '-'}`);
  const oversized = oversizedDocs(docs);
  out(`900 KB üstü, atlanacak: ${oversized.length}${oversized.length ? ` (${oversized.map(([uid, b]) => `${uid} ${b}`).join(', ')}; sınır ${MAX_DOC_BYTES} bayt)` : ''}`);
  out(`Firestore okuma (tarama): ${reads}  · yazma (--apply): ${all.length + 1} (+ config ilk kez 1)`);
  return lines.join('\n');
}

/** Her aday eşik seti için okur tipi dağılımı (adet, yüzde) ve hedefe uyuyor mu. */
function readerTypeSets(typed, out, community) {
  out(`Okur tipi (${typed.length} kişi, 2+ hikâye; etkin set ${ACTIVE_READER_SET}). Varsayılan sıra: ${READER_ORDER.join(' > ')}`);
  // Tür kartı eşiği plan.js'teki kuralın kendisi (≥3 ziyaret): tekrar oranı için.
  const genreCard = new Set(typed.filter((d) => planCards(d, community).includes('genre')));
  for (const [name, set] of Object.entries(READER_SETS)) {
    const counts = new Map(READER_ORDER.map((k) => [k, 0]));
    let devoteeWithGenre = 0;
    for (const d of typed) {
      const key = readerTypeOf(d, set).key;
      counts.set(key, counts.get(key) + 1);
      if (key === 'devotee' && genreCard.has(d)) devoteeWithGenre += 1;
    }
    const pct = (n) => (typed.length ? n / typed.length : 0);
    const { order, ...limits } = set;
    out(`  ${name}${name === ACTIVE_READER_SET ? ' (etkin)' : ''}: ${Object.entries(limits).map(([k, v]) => `${k}=${v}`).join(' ')}`);
    if (order) out(`     sıra: ${order.join(' > ')}`);
    out(`     ${READER_ORDER.map((k) => `${k} ${counts.get(k)} (%${Math.round(pct(counts.get(k)) * 100)})`).join(', ')}`);
    const devotees = counts.get('devotee');
    out(`     devotee + tür kartı (≥3 ziyaret): ${devoteeWithGenre}/${devotees}${devotees ? ` (%${Math.round((devoteeWithGenre / devotees) * 100)})` : ''}`);
    const over = READER_ORDER.filter((k) => pct(counts.get(k)) > TYPE_MAX);
    const thin = READER_ORDER.filter((k) => pct(counts.get(k)) < TYPE_MIN);
    out(`     hedefe uyuyor mu: ${over.length ? `HAYIR (%40'ı geçen: ${over.join(', ')})` : 'EVET (hunter dahil hiçbir tip %40 üstünde değil)'}`
      + `${thin.length ? `; %3'ün altında: ${thin.join(', ')}` : '; her tip ≥%3'}`);
  }
}
