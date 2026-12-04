// Firebase ID token doğrulama: görsel servisi ve Akış servisi ortak kullanır.
// Service account gerekmez; token Google'ın açık JWKS anahtarlarıyla doğrulanır.
//
// Bu dosya bağımlılık import ETMEZ: her servis kendi node_modules'undaki
// `jose`'yi verir. Böylece dosya hangi /opt/<servis>/ dizinine kopyalanırsa
// kopyalansın paket çözümlemesi sorun çıkarmaz.

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

/**
 * @param {{ createRemoteJWKSet: Function, jwtVerify: Function }} jose
 * @param {string} projectId Firebase proje kimliği
 * @returns {(req: { headers: Record<string, string | undefined> }) => Promise<Record<string, unknown> | null>}
 *   doğrulanmış token içeriği (sub, admin, ...) ya da null
 */
export function createFirebaseClaimsVerifier(jose, projectId) {
  const jwks = jose.createRemoteJWKSet(new URL(JWKS_URL));
  return async function verifyFirebaseClaims(req) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return null;
    try {
      const { payload } = await jose.jwtVerify(token, jwks, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
      });
      return payload.sub ? payload : null;
    } catch {
      return null;
    }
  };
}

/**
 * @param {{ createRemoteJWKSet: Function, jwtVerify: Function }} jose
 * @param {string} projectId Firebase proje kimliği
 * @returns {(req: { headers: Record<string, string | undefined> }) => Promise<string | null>} uid ya da null
 */
export function createFirebaseTokenVerifier(jose, projectId) {
  const verifyClaims = createFirebaseClaimsVerifier(jose, projectId);
  return async req => (await verifyClaims(req))?.sub ?? null;
}
