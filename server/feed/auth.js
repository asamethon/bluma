// Firebase ID token doğrulaması — ortak modül server/shared/firebaseToken.js
// (görsel servisiyle aynı kod; kopyalanmaz).
import * as jose from 'jose';
import { createFirebaseClaimsVerifier } from '../shared/firebaseToken.js';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'bluma-dc10e';

/** Gerçek doğrulayıcı: `req` → token içeriği ya da null. */
export const verifyFirebaseClaims = createFirebaseClaimsVerifier(jose, PROJECT_ID);

/**
 * Ara katmanlar. `verifyClaims` testte sahte doğrulayıcıyla değiştirilir.
 *   requireUser  → token yoksa 401; varsa req.uid, req.isAdmin
 *   optionalUser → misafire izin verir (req.uid = null)
 *   requireAdmin → `admin` custom claim'i yoksa 403 (firestore.rules isAdmin() ile aynı)
 */
export function createAuth(verifyClaims) {
  const read = async req => {
    const claims = await verifyClaims(req);
    req.uid = claims?.sub ?? null;
    req.isAdmin = claims?.admin === true;
  };
  return {
    async requireUser(req, res, next) {
      await read(req);
      if (!req.uid) return res.status(401).json({ error: 'unauthorized' });
      return next();
    },
    async optionalUser(req, res, next) {
      // Bozuk/süresi geçmiş token misafir sayılmaz: istemci yenilesin.
      await read(req);
      if (!req.uid && req.headers.authorization) return res.status(401).json({ error: 'unauthorized' });
      return next();
    },
    async requireAdmin(req, res, next) {
      await read(req);
      if (!req.uid) return res.status(401).json({ error: 'unauthorized' });
      if (!req.isAdmin) return res.status(403).json({ error: 'forbidden' });
      return next();
    },
  };
}
