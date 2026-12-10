// Hikâye yorumu budama kararı (reconcile-counters.js, aylık tam koşu).
//
// Yetim yanıt: ana yorumu artık olmayan yanıt. 3.0.1 yanıtları ve ana yorumu aynı
// anda (Promise.all) siler; ana yorum önce giderse, başkasının beğendiği yanıtın
// silinmesi kuralda reddedilir ve yanıt yetim kalır. v4 onu listede göstermez;
// burada beğeni alt koleksiyonuyla birlikte budanır, sayaçlar da ona göre düşer.

/**
 * Yorum budanmalı mı; budanacaksa nedeni, yoksa null. `ids` hikâyedeki tüm yorum
 * kimlikleri, `dead` sahibi silinmiş yorumların kimlikleri. @public birim testi
 * (__tests__/commentPrune.test.ts)
 */
export function commentPruneReason(id, data, { ids, dead }) {
  if (dead.has(id)) return 'silinmiş kullanıcı';
  const parentId = data?.parentId;
  if (!parentId) return null;
  if (dead.has(parentId)) return 'silinmiş yoruma yanıt';
  if (!ids.has(parentId)) return 'yetim yanıt (ana yorum yok)';
  return null;
}
