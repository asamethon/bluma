// Silmeden önce yedek: moderasyon kararı yanlış çıkarsa içerik kurtarılabilsin.
// (bkz. claude/bluma-moderasyon.md, Vaka 1: PITR kapalıyken silinen
// hikâyeler geri getirilemedi.)
//
// Kullanıcı dokümanı, hikâyeleri ve pano gönderileri TÜM alt koleksiyonlarıyla
// (bölümler, taslaklar, yorumlar, beğeniler) tek bir JSON dosyasına yazılır.
// DM'ler dahil değil: iki tarafın verisidir, kanıt gerekiyorsa ayrıca alınır.
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

const BACKUP_DIR = process.env.DELETE_BACKUP_DIR || '/root/bluma-silinen';

/** Dokümanı ve alt koleksiyonlarını özyinelemeli olarak düz nesneye çevirir. */
async function dumpDoc(ref) {
  const snap = await ref.get();
  const out = { id: ref.id, data: snap.exists ? snap.data() : null, sub: {} };
  for (const col of await ref.listCollections()) {
    const docs = await col.listDocuments();
    out.sub[col.id] = [];
    for (const child of docs) out.sub[col.id].push(await dumpDoc(child));
  }
  return out;
}

/** Yedeği yazar, dosya yolunu döner. Hata fırlatırsa silme YAPILMAMALI. */
export async function backupUserData(db, uid) {
  const [stories, conversations] = await Promise.all([
    db.collection('stories').where('authorId', '==', uid).get(),
    db.collection('conversations').where('authorId', '==', uid).get(),
  ]);
  const dump = {
    uid,
    backedUpAt: new Date().toISOString(),
    user: await dumpDoc(db.collection('users').doc(uid)),
    stories: await Promise.all(stories.docs.map((d) => dumpDoc(d.ref))),
    conversations: await Promise.all(conversations.docs.map((d) => dumpDoc(d.ref))),
  };
  mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  const file = join(BACKUP_DIR, `${uid}-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify(dump, null, 2), { mode: 0o600 });
  return { file, stories: stories.size, conversations: conversations.size };
}
