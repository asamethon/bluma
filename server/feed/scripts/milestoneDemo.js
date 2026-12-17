// YALNIZ EMÜLATÖR: dönüm noktası (PR 4.12) eşik geçişi verisi. seed-author-demo.js çağırır.
// Hikâyenin farklı okurunu (stories/{id}/views) ve yazarın takipçisini (users/*/following)
// tam N'ye getirir: `demo_m_<i>` sahte kullanıcılarıyla, fazlası silinir. Önce 9 sonra 10 ile
// çalıştırmak 10 eşiğini geçirir; sync çalışıyorsa milestones_reached'e `pending` yazar,
// `milestones` bayrağı açık API'nin dakikalık işi yazara tek bildirim gönderir.
// FIRESTORE_EMULATOR_HOST yoksa Firestore'a hiç dokunulmaz (canlıya yazmaz).
const fakeId = index => `demo_m_${String(index).padStart(4, '0')}`;

async function emulator() {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Dönüm noktası verisi yalnız FIRESTORE_EMULATOR_HOST ile (emülatör).');
  const { getApps, initializeApp } = await import('firebase-admin/app');
  const { FieldValue, getFirestore } = await import('firebase-admin/firestore');
  const app = getApps().find(item => item.name === 'seed-milestone')
    ?? initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-bluma' }, 'seed-milestone');
  return { firestore: getFirestore(app), FieldValue };
}

/** `refFor(id)`: sahte kullanıcının dokümanı; `existing` yalnız `demo_m_` kimlikleri. */
async function fillTo(firestore, existing, count, refFor, data) {
  const present = new Set(existing.docs.map(doc => doc.id));
  const batch = firestore.batch();
  for (let i = 0; i < count; i += 1) if (!present.has(fakeId(i))) batch.set(refFor(fakeId(i)), data());
  for (const doc of existing.docs) if (doc.id >= fakeId(count)) batch.delete(doc.ref);
  await batch.commit();
}

export async function seedMilestonesInEmulator(storyId, authorId, { readers = null, followers = null }) {
  const { firestore, FieldValue } = await emulator();
  const story = firestore.collection('stories').doc(storyId);
  const result = {};
  if (readers !== null) {
    const views = story.collection('views');
    const all = await views.get();
    const existing = { docs: all.docs.filter(doc => doc.id.startsWith('demo_m_')) };
    await fillTo(firestore, existing, readers, id => views.doc(id), () => ({ count: 1, updatedAt: FieldValue.serverTimestamp() }));
    const total = (await views.count().get()).data().count;
    // viewsCount farklı okurun üst sınırıdır (kişi başı 3'e kadar); sync sayımı buna bakarak tetikler.
    const viewsCount = (await story.get()).data()?.viewsCount ?? 0;
    await story.update({ viewsCount: Math.max(viewsCount + 1, total), updatedAt: FieldValue.serverTimestamp() });
    result.readers = total;
  }
  if (followers !== null) {
    const owners = await firestore.collectionGroup('following').get();
    const mine = owners.docs.filter(doc => doc.id === authorId && doc.ref.parent.parent.id.startsWith('demo_m_'));
    const present = { docs: mine.map(doc => ({ id: doc.ref.parent.parent.id, ref: doc.ref })) };
    const followRef = id => firestore.collection('users').doc(id).collection('following').doc(authorId);
    await fillTo(firestore, present, followers, followRef, () => ({ createdAt: FieldValue.serverTimestamp() }));
    result.followers = followers;
  }
  return result;
}
