// Görünürlük kuralları, SQL parçaları olarak. Tek yerde durur ki her uç aynı
// kuralı uygulasın. `v` izleyicinin parametresidir ($1 gibi); misafirde NULL.
// NULL karşılaştırmaları bilerek "eşleşmez"e düşer: misafir kimseyi
// takip etmez, kimseyi engellememiştir, gizli hesap göremez.
//
// Kurallar (Samet'in 4 Aralık kararları dahil):
//   - Silinmiş ya da moderasyonla kaldırılmış gönderi görünmez.
//   - Engel iki yönlü: biri diğerini engellediyse birbirlerini görmezler.
//   - Gizli hesap: yalnız onaylı takipçiler (ve kendisi), yalnız Takip'te ve
//     doğrudan açılışta. Senin İçin, etiket, Gündem ve misafirde hiç yok.
//   - Olay kartı, hikâyesi yayında ve gizli değilse görünür.
//   - Sessize alma (kişi/etiket) akış listelerinde uygulanır, doğrudan
//     açılan gönderide uygulanmaz.

/** `a` ile izleyici arasında iki yönlü engel yok. */
export const notBlocked = (a, v) => `NOT EXISTS (
  SELECT 1 FROM blocks b
   WHERE (b.blocker_id = ${v} AND b.blocked_id = ${a})
      OR (b.blocker_id = ${a} AND b.blocked_id = ${v}))`;

/** İzleyici `a`'yı takip ediyor (onaylı). */
export const follows = (a, v) => `EXISTS (
  SELECT 1 FROM follows f WHERE f.follower_id = ${v} AND f.followee_id = ${a})`;

/** `u` = users satırının takma adı (LEFT JOIN; yansımamış kullanıcı açık sayılır). */
export const privateOk = (u, a, v) =>
  `(NOT COALESCE(${u}.private_account, false) OR ${a} = ${v} OR ${follows(a, v)})`;

const publicOnly = u => `NOT COALESCE(${u}.private_account, false)`;

/** Gönderinin kendisi canlı (silinmemiş, kaldırılmamış, olaysa hikâyesi yayında). */
const alive = p => `${p}.deleted_at IS NULL AND ${p}.hidden_at IS NULL
  AND (${p}.kind <> 'event' OR EXISTS (
    SELECT 1 FROM stories es WHERE es.id = ${p}.story_id AND NOT es.is_hidden))`;

/** Herhangi bir bağlamda görünür (doğrudan açılış, yanıtlar, Takip). */
export const visible = (p, u, v) =>
  `${alive(p)} AND ${notBlocked(`${p}.author_id`, v)} AND ${privateOk(u, `${p}.author_id`, v)}`;

/** Akış listelerinde ek olarak: sessize alınan kişi ve etiketler. */
export const notMuted = (p, v) => `NOT EXISTS (
    SELECT 1 FROM user_mutes um WHERE um.user_id = ${v} AND um.muted_id = ${p}.author_id)
  AND NOT EXISTS (
    SELECT 1 FROM tag_mutes tm WHERE tm.user_id = ${v} AND tm.tag = ANY (${p}.tags))`;

/** Senin İçin / etiket / Gündem: herkese açık + canlı + engelsiz + sessiz değil. */
export const discoverable = (p, u, v) =>
  `${alive(p)} AND ${publicOnly(u)} AND ${notBlocked(`${p}.author_id`, v)} AND ${notMuted(p, v)}`;

/**
 * Beğenen / yeniden paylaşan sayısı, izleyicinin göreceği listeyle aynı süzgeçten
 * (services/engagers.js): aynada olmayan (silinmiş) hesaplar ve iki yönlü engel dışarıda.
 * `table`: post_likes | reposts. Yalnız gönderinin yazarına gösterilir (hydrate.js).
 */
export const engagerCount = (table, p, v) => `(SELECT count(*)::int FROM ${table} ec
    JOIN users ecu ON ecu.id = ec.user_id
   WHERE ec.post_id = ${p}.id AND ${notBlocked('ec.user_id', v)})`;
