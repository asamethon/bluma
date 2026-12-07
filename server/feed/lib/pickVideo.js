// YouTube adayları arasından şarkının kendisini seçer. Saf fonksiyon.
// Öncelik: "- Topic" kanalı (YouTube'un otomatik müzik kanalı), "official audio",
// başlıkta şarkı adı ve sanatçı. Canlı, cover, karaoke, remix, slowed gibi
// sürümler (şarkı adında geçmiyorsa) elenir. Şarkı adı geçmeyen aday seçilmez.

const normalize = value => String(value ?? '')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const VARIANTS = ['live', 'canli', 'cover', 'karaoke', 'remix', 'slowed', 'reverb', 'sped up', 'nightcore',
  'lyrics', 'sozleri', 'instrumental', '8d', 'speed up', 'acoustic', 'akustik'];

/** Şarkı adını parantez ve tire eklerinden arındırır: "Ah (Remastered 2011) - Single" → "ah". */
const coreTitle = title => normalize(String(title).replace(/\(.*?\)|\[.*?\]/g, ' ').split(' - ')[0]);

export function scoreCandidate(candidate, { title, artist }) {
  const name = normalize(candidate.title);
  const channel = normalize(candidate.channelTitle);
  const song = coreTitle(title);
  const singer = normalize(artist);
  if (!song || !` ${name} `.includes(` ${song} `)) return null;
  let score = 2;
  if (/ topic$/.test(channel)) score += 4;
  if (name.includes('official audio') || name.includes('resmi ses')) score += 3;
  else if (name.includes('official')) score += 1;
  if (singer && (name.includes(singer) || channel.includes(singer))) score += 2;
  const songWords = ` ${normalize(title)} `;
  for (const variant of VARIANTS) {
    if (` ${name} `.includes(` ${variant} `) && !songWords.includes(` ${variant} `)) score -= 5;
  }
  return score > 0 ? score : null;
}

/** En iyi aday videonun kimliği ya da null. Eşitlikte YouTube sırası korunur. */
export function pickVideo(candidates, song) {
  let best = null;
  for (const candidate of candidates) {
    const score = scoreCandidate(candidate, song);
    if (score !== null && (!best || score > best.score)) best = { score, videoId: candidate.videoId };
  }
  return best?.videoId ?? null;
}
