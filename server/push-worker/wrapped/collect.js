// Wrapped 2026: Firestore + Auth'u BİR KEZ tarar, düz kayıtlara çevirir.
// Kullanıcı başına sorgu yok; her koleksiyon (ya da koleksiyon grubu) tek geçişte
// okunur. Okunan doküman sayısı `reads` ile raporlanır (Firestore faturası).

/** Firestore Timestamp / {seconds} / sayı / ISO metin → ms; okunamıyorsa null. */
export function ms(value) {
  if (value == null) return null;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (typeof value._seconds === 'number') return value._seconds * 1000;
  if (typeof value === 'number') return value > 1e12 ? value : value * 1000;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (value instanceof Date) return value.getTime();
  return null;
}

/**
 * Beğeni dokümanının yolundan türü: hikâye, bölüm, yorum; gerisi (sohbet, kitap) null.
 * @public kök testte (__tests__/wrappedCompute.test.ts) doğrulanır.
 */
export function likeKind(segments) {
  if (segments[0] !== 'stories') return null;
  if (segments.length === 4) return 'story';
  if (segments.length === 6 && (segments[2] === 'chapterStats' || segments[2] === 'chapters')) return 'chapter';
  if (segments.length === 6 && segments[2] === 'comments') return 'comment';
  return null;
}

async function allAuthUsers(auth) {
  const out = new Map();
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const user of page.users) {
      out.set(user.uid, { disabled: user.disabled, createdAt: ms(user.metadata.creationTime) });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return out;
}

export async function collect(db, auth) {
  let reads = 0;
  const scan = async (query) => {
    const snap = await query.get();
    reads += snap.size;
    return snap.docs;
  };

  const users = (await scan(db.collection('users'))).map((d) => ({ id: d.id, data: d.data() }));
  const stories = (await scan(db.collection('stories'))).map((d) => ({ id: d.id, data: d.data() }));

  const views = (await scan(db.collectionGroup('views')))
    .filter((d) => d.ref.parent.parent?.parent.id === 'stories')
    .map((d) => ({ storyId: d.ref.parent.parent.id, uid: d.id, count: d.data().count ?? 1, at: ms(d.data().updatedAt) }));

  const likes = (await scan(db.collectionGroup('likes'))).flatMap((d) => {
    const segments = d.ref.path.split('/');
    const kind = likeKind(segments);
    if (!kind) return [];
    const data = d.data();
    // Push-worker eski bölüm beğenilerini yeni yola aynalar; aynası sayılmaz.
    if (data.mirroredFrom) return [];
    return [{ kind, uid: data.userId ?? d.id, at: ms(data.createdAt) }];
  });

  const comments = (await scan(db.collectionGroup('comments')))
    .filter((d) => d.ref.parent.parent?.parent.id === 'stories')
    .map((d) => ({ uid: d.data().userId, at: ms(d.data().createdAt) }));

  // Eski takip kayıtlarında tarih alanı createdAt'ti.
  const follows = (await scan(db.collectionGroup('following')))
    .filter((d) => d.ref.parent.parent?.parent.id === 'users')
    .map((d) => ({ from: d.ref.parent.parent.id, to: d.id, at: ms(d.data().followedAt ?? d.data().createdAt) }));

  const blocks = (await scan(db.collectionGroup('blocked')))
    .filter((d) => d.ref.parent.parent?.parent.id === 'users')
    .map((d) => ({ from: d.ref.parent.parent.id, to: d.id }));

  return { users, stories, views, likes, comments, follows, blocks, auth: await allAuthUsers(auth), reads };
}
