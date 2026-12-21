// Gönderi etkileşim bildirimleri (FEED_NOTICES). Saf fonksiyonlar; yazımı services/postNotices.js.
//   post_reply    gönderine yanıt (dokununca yanıt açılır)
//   post_quote    gönderin alıntılandı (alıntı gönderisi açılır)
//   post_mention  bir gönderide senden bahsedildi (o gönderi açılır)
//   post_like     beğeni özeti: "X", "X ve Y", "X ve N kişi daha" (gönderin açılır)
//   post_repost   yeniden paylaşım özeti, beğeniyle aynı biçim
//
// Eski istemciler bu türleri tanımaz: listede genel zil ikonu ve dokümandaki yazılı metin,
// dokununca hiçbir yere gitmez (bilerek `data.route` YOK: 3.0.1'de /post rotası yok, oraya
// gitmek "sayfa bulunamadı" açardı). Yazılı metin alıcının push dilindedir.
//
// Kimlikler deterministik; önekler istemciye kapalı (firestore.rules):
//   postReply_<yanıt>_<alıcı>, postQuote_<alıntı>_<alıcı>, postMention_<gönderi>_<alıcı>,
//   postLikes_<gönderi>_<alıcı>_<tur>, postReposts_<gönderi>_<alıcı>_<tur>.
import { renderCopy } from './postNoticeCopy.js';

const EVENT = {
  post_reply: { prefix: 'postReply', copy: 'postReply', category: 'commentNotifications' },
  post_quote: { prefix: 'postQuote', copy: 'postQuote', category: 'commentNotifications' },
  post_mention: { prefix: 'postMention', copy: 'postMention', category: 'mentionNotifications' },
};

const DIGEST = {
  like: { type: 'post_like', prefix: 'postLikes', copy: 'postLike', category: 'likeNotifications' },
  repost: { type: 'post_repost', prefix: 'postReposts', copy: 'postRepost', category: 'likeNotifications' },
};

/** Görünen ad: ad, yoksa kullanıcı adı. */
export const actorName = row => row.display_name || row.username || 'Bluma';

/**
 * Alıcının tercihi bu türü kapatmışsa push gitmez ama listeye yine yazılır (push-worker
 * `pushSent` olanı atlar). Bugünkü türlerle aynı anlam: anahtarlar push içindir.
 */
const pushOff = (profile, category) => profile?.settings?.[category] === false;

function noticeDoc({ type, recipientId, actor, copyKey, messageKey, params, data, profile, category }) {
  return {
    userId: recipientId, senderId: actor.id, senderName: actor.name,
    ...(actor.avatar ? { senderAvatar: actor.avatar } : {}),
    type, isRead: false,
    title: renderCopy(profile?.language, `${copyKey}Title`, params),
    message: renderCopy(profile?.language, messageKey, params),
    data: { ...data, i18n: { titleKey: `notifications.${copyKey}Title`, messageKey: `notifications.${messageKey}`, params } },
    ...(pushOff(profile, category) ? { pushSent: true } : {}),
  };
}

/**
 * Tekil olay: `postId` dokununca açılacak gönderi (yanıt, alıntı ya da bahseden gönderi),
 * `targetPostId` alıcının etkilenen gönderisi (bahsetmede yok). `actor`: { id, name, avatar }.
 */
export function postEventNotice({ type, postId, targetPostId, recipientId, actor, profile }) {
  const spec = EVENT[type];
  if (!spec) throw new Error(`bilinmeyen tür: ${type}`);
  const params = { name: actor.name };
  return {
    id: `${spec.prefix}_${postId}_${recipientId}`,
    doc: noticeDoc({
      type, recipientId, actor, copyKey: spec.copy, messageKey: `${spec.copy}Message`, params, profile,
      category: spec.category,
      data: { postId: String(postId), ...(targetPostId ? { targetPostId: String(targetPostId) } : {}) },
    }),
  };
}

/**
 * Beğeni / yeniden paylaşım özeti. `actors`: en yeniden eskiye en çok 2 kişi; `count`: bu
 * turdaki toplam kişi. 1 → "X", 2 → "X ve Y", 3+ → "X ve N kişi daha" (N = count - 1).
 */
export function postDigestNotice({ kind, postId, recipientId, round, actors, count, profile }) {
  const spec = DIGEST[kind];
  if (!spec) throw new Error(`bilinmeyen tür: ${kind}`);
  if (!actors.length || count < 1) throw new Error('boş özet');
  const [actor, second] = actors;
  const [messageKey, params] = count === 1 ? ['Message', { name: actor.name }]
    : count === 2 && second ? ['TwoMessage', { name: actor.name, other: second.name }]
      : ['ManyMessage', { name: actor.name, count: count - 1 }];
  return {
    id: `${spec.prefix}_${postId}_${recipientId}_${round}`,
    doc: noticeDoc({
      type: spec.type, recipientId, actor, copyKey: spec.copy, messageKey: `${spec.copy}${messageKey}`, params,
      profile, category: spec.category, data: { postId: String(postId), count },
    }),
  };
}
