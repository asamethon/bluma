// YALNIZ YEREL: Yazara Sor demo verisi (PR 4.10), seed-author-demo.js'ten çağrılır.
// Hikâyenin yazarına demo okurlardan sorular: 4 yanıt bekleyen (2 anonim, 2 adlı),
// 2 yanıtlanmış (Akış'ta QuestionBlock; biri anonim). Soru kutusu açık, anonim izni açık
// (demo; gerçek varsayılan kapalı). Yalnız `demo_` soranların satırları silinir/yazılır.
import { DEMO_USERS } from './demoContent.js';

const PENDING = [
  ['Üçüncü durakta inen kadını en baştan mı planladın?', true],
  ['Makinistin adı neden hiç geçmiyor?', false],
  ['Son Tren bitince ne yazacaksın?', true],
  ['Bölümleri hangi saatte yazıyorsun?', false],
];
const ANSWERED = [
  ['Nehir gerçekten geri dönecek mi?', true, 'Dönecek, ama kimsenin beklediği gibi değil. 14. bölümü bekleyin.'],
  ['Kapaktaki tren gerçek bir hat mı?', false, 'Evet! Haydarpaşa–Kars hattından bir fotoğraf, biraz karanlıkta bıraktım.'],
];

export async function seedQuestions(client, story) {
  const askers = DEMO_USERS.map(user => user.id).filter(id => id !== story.author_id);
  const recipient = story.author_id;
  const mine = 'SELECT id FROM questions WHERE recipient_id = $1 AND asker_id = ANY ($2)';
  await client.query(`DELETE FROM posts WHERE question_id IN (${mine})`, [recipient, askers]);
  await client.query(`DELETE FROM questions WHERE id IN (${mine})`, [recipient, askers]);
  await client.query(
    `INSERT INTO question_settings (user_id, enabled, allow_anonymous) VALUES ($1, true, true)
     ON CONFLICT (user_id) DO UPDATE SET enabled = true, allow_anonymous = true, updated_at = now()`, [recipient]);
  for (const [index, [body, anonymous]] of PENDING.entries()) {
    await client.query(
      `INSERT INTO questions (recipient_id, asker_id, anonymous, body, created_at)
       VALUES ($1, $2, $3, $4, now() - make_interval(hours => $5))`,
      [recipient, askers[index % askers.length], anonymous, body, index * 5 + 1]);
  }
  for (const [index, [body, anonymous, answer]] of ANSWERED.entries()) {
    const { rows: [question] } = await client.query(
      `INSERT INTO questions (recipient_id, asker_id, anonymous, body, status, created_at, resolved_at)
       VALUES ($1, $2, $3, $4, 'answered', now() - interval '2 days', now() - make_interval(hours => $5)) RETURNING id`,
      [recipient, askers[(index + PENDING.length) % askers.length], anonymous, body, index * 6 + 3]);
    const { rows: [post] } = await client.query(
      `INSERT INTO posts (author_id, body, question_id, created_at) VALUES ($1, $2, $3, now() - make_interval(hours => $4))
       RETURNING id`, [recipient, answer, question.id, index * 6 + 3]);
    await client.query('UPDATE questions SET answer_post_id = $1 WHERE id = $2', [post.id, question.id]);
  }
  return { pending: PENDING.length, answered: ANSWERED.length };
}
