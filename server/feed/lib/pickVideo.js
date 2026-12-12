// YouTube adayları arasından şarkının kendisini seçer. Saf fonksiyon.
// Sıra üç kat: (1) "- Topic" kanalı (YouTube'un otomatik müzik kanalı) ya da
// "official audio"; (2) diğerleri; (3) klip, canlı kayıt, cover, karaoke, lyric
// video — bunlar elenmez, yalnız en sona düşer. Kat içinde puan: sanatçı adı,
// "official". Remix, slowed, nightcore gibi başka kayıtlar (şarkı adında
// geçmiyorsa) hiç seçilmez. Şarkı adı geçmeyen aday da, "Başka Sanatçı - Şarkı"
// biçimindeki (sanatçı ne başlıkta ne kanalda) aynı adlı başka şarkı da seçilmez.

const normalize = value => String(value ?? '')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Başka bir kayıt: seçilmez. */
const OTHER_RECORDINGS = ['remix', 'slowed', 'reverb', 'sped up', 'speed up', 'nightcore', 'instrumental', '8d'];
/** Şarkının kendisi ama tercih edilmeyen sürüm: en sona. */
const LAST_RESORT = ['live', 'canli', 'concert', 'konser', 'cover', 'karaoke', 'lyrics', 'lyric',
  'lyric video', 'sozleri', 'acoustic', 'akustik', 'official video', 'official music video', 'music video', 'video clip',
  'klip', 'video klip', 'mv'];

/** Şarkı adını parantez ve tire eklerinden arındırır: "Ah (Remastered 2011) - Single" → "ah". */
const coreTitle = title => normalize(String(title).replace(/\(.*?\)|\[.*?\]/g, ' ').split(' - ')[0]);

const has = (text, word) => ` ${text} `.includes(` ${word} `);

/** Aday için { tier, score } ya da null (seçilmez). Küçük kat önce gelir. */
function scoreCandidate(candidate, { title, artist }) {
  const name = normalize(candidate.title);
  const channel = normalize(candidate.channelTitle);
  const song = coreTitle(title);
  const songWords = normalize(title);
  const singer = normalize(artist);
  if (!song || !has(name, song)) return null;
  // Şarkının adında geçen kelime ("Live Forever") sürüm işareti sayılmaz.
  const marked = list => list.some(word => has(name, word) && !has(songWords, word));
  if (marked(OTHER_RECORDINGS)) return null;
  // "Başka Sanatçı - Şarkı": aynı adlı başka şarkı (yedeğe geçerken yanlış şarkıya düşülmez).
  const sung = singer && (name.includes(singer) || channel.includes(singer));
  if (singer && !sung && String(candidate.title).includes(' - ')) return null;
  const topic = / topic$/.test(channel);
  const audio = name.includes('official audio') || name.includes('resmi ses');
  const tier = marked(LAST_RESORT) ? 2 : topic || audio ? 0 : 1;
  let score = 0;
  if (topic) score += 2;
  if (audio) score += 1;
  if (name.includes('official')) score += 1;
  if (sung) score += 2;
  return { tier, score };
}

/**
 * Seçilebilir adayların kimlikleri, en iyiden kötüye (kat, sonra puan; eşitlikte
 * YouTube sırası). Oynatıcı ilkini çalamazsa (gömme kapalı, bölge) sıradakine geçilir.
 */
export function rankVideos(candidates, song) {
  return candidates
    .map((candidate, order) => ({ rank: scoreCandidate(candidate, song), order, videoId: candidate.videoId }))
    .filter(item => item.rank && item.videoId)
    .sort((a, b) => a.rank.tier - b.rank.tier || b.rank.score - a.rank.score || a.order - b.order)
    .map(item => item.videoId)
    .filter((videoId, index, list) => list.indexOf(videoId) === index);
}

/**
 * Tek videonun katı: 0 (Topic / resmi ses), 1 (sıradan), 2 (klip, canlı, lyric…) ya da
 * null (bugünkü sıralamada hiç seçilmez). Eski eşleşmeleri yeniden değerlendirirken.
 */
export function videoTier(candidate, song) {
  return scoreCandidate(candidate, song)?.tier ?? null;
}

/** En iyi aday videonun kimliği ya da null. */
export function pickVideo(candidates, song) {
  return rankVideos(candidates, song)[0] ?? null;
}
