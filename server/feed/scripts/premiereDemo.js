// YALNIZ YEREL: seed-author-demo.js'in prömiyer kısmı (PR 4.8). Hikâyenin son yayındaki
// bölümüne sahte prömiyer odası: 55 sahte okur (demo_okur_NN) + demo okurlar bölümü bitirmiş,
// ilk 50'nin sırası ve rozeti, 60 mesaj (yazarınki, alıntılı ve paragraf anahtarlı olanlar,
// 2 silinmiş), 42 Hatırlat kopyası. `closed: true` odayı süresi dolmuş kurar (kapanış ve
// taşıma işini yerelde denemek için: API'nin dakikalık işi bir dakika içinde kapatır).
// Yalnız bu bölümün premieres satırını ve demo_okur_ kullanıcılarını siler/yazar.
import { DEMO_USERS } from './demoContent.js';

const FAKE_READERS = 55;
const MESSAGES = 60;
const LINES = [
  'Bu sonu hiç beklemiyordum!', 'Kapı kendiliğinden mi açıldı yani?', 'Üçüncü durak ne demek şimdi',
  'Yazar bizi yine uçurumda bıraktı', 'Bileti delen kişi bence kondüktör', 'Bir haftadır bu bölümü bekliyordum',
  'Mektuptaki imza kimin?', 'Tren hiç durmamalıydı', 'İpek haklıydı baştan beri', 'Sonraki bölüm ne zaman?',
];

const fakeId = index => `demo_okur_${String(index + 1).padStart(2, '0')}`;

/** client: açık transaction'lı pg istemcisi; story: { id, author_id, chapter_ids }. */
export async function seedPremiere(client, story, { closed = false } = {}) {
  const chapterId = story.chapter_ids.at(-1);
  const fakes = Array.from({ length: FAKE_READERS }, (_, index) => fakeId(index));
  await client.query('DELETE FROM premieres WHERE chapter_id = $1', [chapterId]);
  await client.query(`DELETE FROM chapter_finishes WHERE chapter_id = $1 AND user_id LIKE 'demo\\_okur\\_%'`, [chapterId]);
  await client.query(`DELETE FROM reader_badges WHERE kind = 'first_reader' AND chapter_id = $1`, [chapterId]);
  for (const [index, id] of fakes.entries()) {
    await client.query(
      `INSERT INTO users (id, username, display_name, created_at) VALUES ($1, $2, $3, now())
       ON CONFLICT (id) DO NOTHING`, [id, `okur${index + 1}`, `Okur ${index + 1}`]);
  }
  const readers = [...DEMO_USERS.map(user => user.id).filter(id => id !== story.author_id), ...fakes];

  // Oda: açık (10 dk önce başladı, 50 dk kaldı) ya da süresi 1 dk önce dolmuş.
  const [start, end] = closed ? ["now() - interval '61 minutes'", "now() - interval '1 minute'"]
    : ["now() - interval '10 minutes'", "now() + interval '50 minutes'"];
  await client.query(
    `INSERT INTO premieres (chapter_id, story_id, author_id, starts_at, ends_at)
     VALUES ($1, $2, $3, ${start}, ${end})`, [chapterId, story.id, story.author_id]);
  await client.query(
    `INSERT INTO premiere_reminded (chapter_id, user_id) SELECT $1, unnest($2::text[])`, [chapterId, readers.slice(0, 42)]);
  await client.query(`UPDATE premieres SET reminded = 42 WHERE chapter_id = $1`, [chapterId]);

  // Bitişler pencerenin içinde, sırayla; ilk 50'ye sıra + rozet.
  for (const [index, userId] of readers.entries()) {
    await client.query(
      `INSERT INTO chapter_finishes (story_id, chapter_id, user_id, first_finished_at, last_finished_at)
       VALUES ($1, $2, $3, ${start} + make_interval(secs => $4), ${start} + make_interval(secs => $4))
       ON CONFLICT (chapter_id, user_id) DO UPDATE SET first_finished_at = EXCLUDED.first_finished_at`,
      [story.id, chapterId, userId, 30 + index * 5]);
    if (index < 50) {
      await client.query('INSERT INTO premiere_first_readers (chapter_id, user_id, rank) VALUES ($1, $2, $3)',
        [chapterId, userId, index + 1]);
      await client.query(
        `INSERT INTO reader_badges (user_id, kind, story_id, chapter_id, rank) VALUES ($1, 'first_reader', $2, $3, $4)
         ON CONFLICT DO NOTHING`, [userId, story.id, chapterId, index + 1]);
    }
  }

  for (let index = 0; index < MESSAGES; index += 1) {
    const author = index % 9 === 4;
    const userId = author ? story.author_id : readers[(index * 7) % readers.length];
    const quote = index % 11 === 3 ? 'Kapı kendiliğinden açıldı.' : null;
    await client.query(
      `INSERT INTO premiere_messages (chapter_id, user_id, body, quote_text, paragraph_key, created_at, deleted_at)
       VALUES ($1, $2, $3, $4, $5, ${start} + make_interval(secs => $6), $7)`,
      [chapterId, userId, author ? 'Okuduğunuz için çok teşekkürler, sorularınızı bekliyorum!' : LINES[index % LINES.length],
        quote, quote || index % 6 === 0 ? 'p4' : null, 60 + index * 20, index === 17 || index === 41 ? new Date() : null]);
  }
  return { chapterId, finishes: readers.length, messages: MESSAGES, closed };
}
