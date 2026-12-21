// Gönderi etkileşim bildirimlerinin yazımı (FEED_NOTICES=1; metin ve kimlik: lib/postNotices.js).
//   notifyPostCreated  yanıt, alıntı ve @bahsetme: olay başına ayrı bildirim, gönderi yazılır
//                      yazılmaz (istek yanıtını bekletmez; routes/actions.js).
//   Beğeni ve yeniden paylaşım özetleri dakikalık işte: services/postDigest.js.
//
// Alıcı süzgeci (eligibleRecipients) iki yol için aynı kuralı uygular:
//   - kişi kendi gönderisine etkileşimden bildirim almaz;
//   - alıcı aynada yoksa (silinmiş hesap) yazılmaz;
//   - alıcı gönderiyi göremiyorsa yazılmaz: iki yönlü engel, gizli hesabı takip etmeme,
//     silinmiş/kaldırılmış gönderi (lib/visibility.js visible);
//   - alıcı etkileşeni sessize aldıysa yazılmaz.
// Tercihler (notificationSettings) push içindir: kapalı türde bildirim listeye yazılır, push gitmez.
import { actorName, postEventNotice } from '../lib/postNotices.js';
import { visible } from '../lib/visibility.js';

/** `postId` gönderisinden (yazarı etkileşen) bildirim alabilecek adaylar. */
export async function eligibleRecipients(db, postId, candidates) {
  const unique = [...new Set(candidates.filter(Boolean))];
  if (!unique.length) return [];
  const { rows } = await db.query(
    `SELECT r.id FROM unnest($2::text[]) AS r(id)
       JOIN users ru ON ru.id = r.id
       JOIN posts p ON p.id = $1
       LEFT JOIN users u ON u.id = p.author_id
      WHERE r.id <> p.author_id AND ${visible('p', 'u', 'r.id')}
        AND NOT EXISTS (SELECT 1 FROM user_mutes um WHERE um.user_id = r.id AND um.muted_id = p.author_id)`,
    [postId, unique]);
  const allowed = new Set(rows.map(row => row.id));
  return unique.filter(id => allowed.has(id));
}

/** Alıcıların dil ve tercihleri; okunamazsa boş (Türkçe metin, push açık). */
export async function recipientProfiles(notifier, uids) {
  if (!uids.length || !notifier.recipientProfiles) return new Map();
  try {
    return await notifier.recipientProfiles(uids);
  } catch (error) {
    console.error('[post-notices] alıcı tercihleri okunamadı:', error.message);
    return new Map();
  }
}

/**
 * Yeni gönderi: yanıtsa `replyToId` (kullanıcının yanıtladığı gönderi; 3. seviyede yerleşim
 * üst gönderiye kaysa da bildirim yanıtlanan kişiye gider), alıntıysa alıntılanan gönderinin
 * yazarı, gövdedeki @bahsetmeler. Aynı kişi tek bildirim alır: yanıt > alıntı > bahsetme.
 */
export async function notifyPostCreated({ pool, notifier }, { postId, replyToId = null }) {
  const { rows: [post] } = await pool.query(
    `SELECT p.id, p.author_id, p.mentions, u.username, u.display_name, u.profile_image,
            (SELECT author_id FROM posts WHERE id = $2) AS reply_author,
            (SELECT author_id FROM posts WHERE id = p.quoted_post_id) AS quoted_author, p.quoted_post_id
       FROM posts p LEFT JOIN users u ON u.id = p.author_id WHERE p.id = $1`, [postId, replyToId]);
  if (!post) return { sent: 0 };
  const wanted = new Map();
  if (post.reply_author) wanted.set(post.reply_author, { type: 'post_reply', targetPostId: replyToId });
  if (post.quoted_author && !wanted.has(post.quoted_author)) {
    wanted.set(post.quoted_author, { type: 'post_quote', targetPostId: post.quoted_post_id });
  }
  for (const id of post.mentions ?? []) if (!wanted.has(id)) wanted.set(id, { type: 'post_mention' });
  const recipients = await eligibleRecipients(pool, postId, [...wanted.keys()]);
  if (!recipients.length) return { sent: 0 };
  const profiles = await recipientProfiles(notifier, recipients);
  const actor = { id: post.author_id, name: actorName(post), avatar: post.profile_image ?? null };
  const notices = recipients.map(recipientId => postEventNotice({
    ...wanted.get(recipientId), postId, recipientId, actor, profile: profiles.get(recipientId),
  }));
  const result = await notifier.postNotices(notices);
  return { sent: result?.created ?? 0 };
}
