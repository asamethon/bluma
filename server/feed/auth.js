// Firebase ID token doğrulaması — ortak modül server/shared/firebaseToken.js
// (görsel servisiyle aynı kod; kopyalanmaz).
import * as jose from 'jose';
import { createFirebaseClaimsVerifier } from '../shared/firebaseToken.js';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'bluma-dc10e';

/**
 * Yalnız yerel deneme: Auth emülatörünün imzasız token'ı. Emülatör adresi
 * tanımlı VE proje `demo-` önekli değilse hiç devreye girmez (canlı proje
 * `demo-` olamaz). Hedef kitle, yayıncı ve süre yine denetlenir.
 */
export function createEmulatorClaimsVerifier(projectId, now = () => Date.now()) {
  if (!projectId.startsWith('demo-')) throw new Error('Emülatör token\'ı yalnız demo- projede kabul edilir.');
  return async req => {
    const header = req.headers.authorization || '';
    const parts = header.startsWith('Bearer ') ? header.slice(7).split('.') : [];
    if (parts.length !== 3) return null;
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      const fresh = typeof payload.exp === 'number' && payload.exp * 1000 > now();
      const ours = payload.aud === projectId && payload.iss === `https://securetoken.google.com/${projectId}`;
      return fresh && ours && typeof payload.sub === 'string' && payload.sub ? payload : null;
    } catch {
      return null;
    }
  };
}

/** Gerçek doğrulayıcı: `req` → token içeriği ya da null. Emülatörde (demo-) emülatör token'ı. */
export const verifyFirebaseClaims = process.env.FIREBASE_AUTH_EMULATOR_HOST && PROJECT_ID.startsWith('demo-')
  ? createEmulatorClaimsVerifier(PROJECT_ID)
  : createFirebaseClaimsVerifier(jose, PROJECT_ID);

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
