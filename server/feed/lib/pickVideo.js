// YouTube adayları arasından şarkının kendisini seçer. Saf fonksiyon.
// Sıra üç kat: (1) "- Topic" kanalı (YouTube'un otomatik müzik kanalı) ya da
// "official audio"; (2) diğerleri; (3) klip, canlı kayıt, cover, karaoke, lyric
// video — bunlar elenmez, yalnız en sona düşer. Kat içinde puan: sanatçı adı,
// "official". Remix, slowed, nightcore gibi başka kayıtlar (şarkı adında
// geçmiyorsa) hiç seçilmez. Şarkı adı geçmeyen aday da seçilmez.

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
  const topic = / topic$/.test(channel);
  const audio = name.includes('official audio') || name.includes('resmi ses');
  const tier = marked(LAST_RESORT) ? 2 : topic || audio ? 0 : 1;
  let score = 0;
  if (topic) score += 2;
  if (audio) score += 1;
  if (name.includes('official')) score += 1;
  if (singer && (name.includes(singer) || channel.includes(singer))) score += 2;
  return { tier, score };
}

/** En iyi aday videonun kimliği ya da null. Eşitlikte YouTube sırası korunur. */
export function pickVideo(candidates, song) {
  let best = null;
  for (const candidate of candidates) {
    const rank = scoreCandidate(candidate, song);
    if (!rank) continue;
    const better = !best || rank.tier < best.tier || (rank.tier === best.tier && rank.score > best.score);
    if (better) best = { ...rank, videoId: candidate.videoId };
  }
  return best?.videoId ?? null;
}
