// Cihaz banı — hesabı silinen tacizci yeni hesapla geri dönemesin.
//
// Ban CİHAZA yazılır (bannedDevices/{deviceId}), hesaba değil: hesap silinse
// de ban durur. İki katmanlı çalışır:
//   1) O cihazlara bağlı Firebase Auth hesapları devre dışı bırakılır — token
//      en geç bir saat içinde geçersizleşir, istemci yaması bunu aşamaz.
//   2) bannedDevices kaydı, güvenlik kurallarındaki onBannedDevice() ile yeni
//      içerik yazımını ve cihazın yeni hesap kaydını reddeder.
//
// Bir hesabın cihazları: userDevices/{uid} (son cihaz) + deviceHistory alt
// koleksiyonu (kullandığı tüm cihazlar). Bir cihazın hesapları da iki
// yerden toplanır. Ban, hesabın kullandığı TÜM cihazlara uygulanır.
//
// DİKKAT: aynı telefon aynı kişi demek değildir (paylaşılan telefon,
// arkadaşın hesabı). Önce dryRun ile etkilenecekleri gör.
//
// Cihaz kimliği istemcide features/moderation/services/deviceId.ts'te üretilir.
import { FieldValue } from 'firebase-admin/firestore';

async function devicesOfUser(db, uid) {
  const ref = db.collection('userDevices').doc(uid);
  const [main, history] = await Promise.all([ref.get(), ref.collection('deviceHistory').get()]);
  const ids = new Set(history.docs.map((d) => d.id));
  if (main.exists && main.data().deviceId) ids.add(main.data().deviceId);
  return [...ids];
}

async function accountsOnDevice(db, deviceId) {
  const [main, history] = await Promise.all([
    db.collection('userDevices').where('deviceId', '==', deviceId).get(),
    db.collectionGroup('deviceHistory').where('deviceId', '==', deviceId).get(),
  ]);
  return [...new Set([...main.docs.map((d) => d.id), ...history.docs.map((d) => d.ref.parent.parent.id)])];
}

/** Ban'ın kapsamı: hangi cihazlar, hangi hesaplar. */
export async function planBan(db, { uid, deviceId }) {
  const devices = deviceId ? [deviceId] : uid ? await devicesOfUser(db, uid) : [];
  if (!devices.length) {
    throw new Error(uid ? `Kullanıcının cihaz kaydı yok: ${uid}` : 'deviceId veya uid gerekli');
  }
  const accounts = new Set();
  for (const id of devices) (await accountsOnDevice(db, id)).forEach((a) => accounts.add(a));
  return { devices, accounts: [...accounts] };
}

/** `uid` (tüm cihazları) veya `deviceId` ile banlar. `dryRun` hiçbir şey yazmaz. */
export async function banDevice(auth, db, { uid, deviceId, reason, byUid, dryRun = false }) {
  const plan = await planBan(db, { uid, deviceId });
  if (dryRun) return { dryRun: true, deviceIds: plan.devices, disabledAccounts: plan.accounts };

  for (const id of plan.devices) {
    await db.collection('bannedDevices').doc(id).set({
      deviceId: id,
      reason: reason || null,
      bannedBy: byUid || 'cli',
      ...(uid ? { sourceUid: uid } : {}),
      bannedAt: FieldValue.serverTimestamp(),
    });
  }
  for (const accountId of plan.accounts) {
    await auth.updateUser(accountId, { disabled: true }).catch((e) =>
      console.error(`[ban-device] hesap devre dışı bırakılamadı ${accountId}:`, e.message)
    );
  }
  console.log(`[ban-device] banlandı: ${plan.devices.join(', ')} (${plan.accounts.length} hesap)`);
  return { deviceId: plan.devices[0], deviceIds: plan.devices, disabledAccounts: plan.accounts };
}

/** Banı kaldırır. Başka banlı cihazı da olan hesaplar KAPALI kalır. */
export async function unbanDevice(auth, db, deviceId) {
  await db.collection('bannedDevices').doc(deviceId).delete();
  const enabled = [];
  for (const accountId of await accountsOnDevice(db, deviceId)) {
    const others = (await devicesOfUser(db, accountId)).filter((id) => id !== deviceId);
    const stillBanned = await Promise.all(others.map((id) => db.collection('bannedDevices').doc(id).get()));
    if (stillBanned.some((d) => d.exists)) continue;
    await auth.updateUser(accountId, { disabled: false }).catch(() => {});
    enabled.push(accountId);
  }
  console.log(`[ban-device] ban kaldırıldı: ${deviceId} (${enabled.length} hesap açıldı)`);
  return { deviceId, enabledAccounts: enabled };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10_000) reject(new Error('Gövde çok büyük'));
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

/** POST /admin/ban-device — Bearer idToken + `admin` custom claim şart. */
export async function handleBanDevice(auth, db, req, res, { unban = false } = {}) {
  const send = (code, payload) => {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(payload));
  };
  try {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!idToken) return send(401, { error: 'Authorization: Bearer <idToken> gerekli' });

    const decoded = await auth.verifyIdToken(idToken);
    if (decoded.admin !== true) return send(403, { error: 'admin yetkisi gerekli' });

    const body = await readJson(req);
    const result = unban
      ? await unbanDevice(auth, db, body.deviceId)
      : await banDevice(auth, db, { ...body, byUid: decoded.uid });

    send(200, { success: true, ...result });
  } catch (error) {
    console.error('[ban-device] hata:', error.message);
    send(500, { success: false, error: error.message });
  }
}
