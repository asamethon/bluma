// Sadık Okur görünürlük aynası denetimi (salt okunur): Firestore `users/{uid}.showInLoyalReaders`
// ile Postgres `users.show_in_loyal_readers` karşılaştırılır. Alan yoksa açık (sync/mappers.js).

/**
 * @param {Map<string, unknown>} firestore uid → ham showInLoyalReaders (alan yoksa undefined)
 * @param {Map<string, boolean>} mirror    uid → show_in_loyal_readers
 */
export function compareLoyalVisibility(firestore, mirror) {
  const result = { firestoreUsers: firestore.size, mirrorUsers: mirror.size, hiddenInFirestore: 0,
    offInMirrorOnly: [], onInMirrorOnly: [], missingInMirror: [], extraInMirror: [] };
  for (const [uid, raw] of firestore) {
    const expected = raw !== false;
    if (!expected) result.hiddenInFirestore += 1;
    if (!mirror.has(uid)) result.missingInMirror.push(uid);
    else if (mirror.get(uid) !== expected) (expected ? result.offInMirrorOnly : result.onInMirrorOnly).push(uid);
  }
  for (const uid of mirror.keys()) if (!firestore.has(uid)) result.extraInMirror.push(uid);
  return result;
}
