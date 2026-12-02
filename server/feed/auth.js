// Firebase ID token doğrulaması — ortak modül server/shared/firebaseToken.js
// (görsel servisiyle aynı kod; kopyalanmaz).
import * as jose from 'jose';
import { createFirebaseTokenVerifier } from '../shared/firebaseToken.js';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'bluma-dc10e';
const verify = createFirebaseTokenVerifier(jose, PROJECT_ID);

/** Express ara katmanı: geçerli token yoksa 401, varsa `req.uid`. */
export async function requireUser(req, res, next) {
  const uid = await verify(req);
  if (!uid) return res.status(401).json({ error: 'unauthorized' });
  req.uid = uid;
  return next();
}
