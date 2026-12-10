import { isLocalFirebase } from './firebaseEnvironment';

export const IMAGE_SERVER_URL = isLocalFirebase ? '' : 'https://blumaimg.d4tecompany.com';

export const API_SERVER_URL = isLocalFirebase ? '' : 'https://bluma-api.d4tecompany.com';

/**
 * Akış servisi (server/feed). Uzak bayraklar `GET /config`'ten okunur. Adres
 * EAS ortam değişkeninden gelir; tanımsızsa bayraklar varsayılanda (kapalı) kalır.
 * Emülatör kipinde canlı servise hiç gidilmez (emülatör token'ını reddeder);
 * yalnız `EXPO_PUBLIC_LOCAL_FEED_API_URL` ile verilen yerel sunucu kullanılır
 * (sunucu `FIREBASE_AUTH_EMULATOR_HOST` + `demo-` projeyle başlatılır, bkz. server/feed/auth.js).
 */
export const FEED_API_URL = (isLocalFirebase
  ? process.env.EXPO_PUBLIC_LOCAL_FEED_API_URL
  : process.env.EXPO_PUBLIC_FEED_API_URL)?.trim().replace(/\/$/, '') || '';

export const SUPPORT_EMAIL = 'asamethon@gmail.com';

export const PRIVACY_POLICY_URL = 'https://sites.google.com/view/bluma-privacy-policy';
export const TERMS_URL = 'https://sites.google.com/view/bluma-terms-and-conditions';
/** YouTube API Hizmetleri şartı: oynatıcıyı kullanan uygulama bu iki metne bağlantı verir. */
export const YOUTUBE_TERMS_URL = 'https://www.youtube.com/t/terms';
export const GOOGLE_PRIVACY_URL = 'https://policies.google.com/privacy';

export const META_APP_ID = process.env.EXPO_PUBLIC_META_APP_ID?.trim() || '';

/**
 * KLIPY GIF/çıkartma araması. Anahtar yoksa seçici kapalı kalır.
 * (Tenor API'si Ocak 2026'da yeni anahtar vermeyi bıraktı, Haziran 2026'da
 * kapanıyor; KLIPY ücretsiz ve Tenor'a çok yakın bir servis.)
 */
export const KLIPY_API_KEY = process.env.EXPO_PUBLIC_KLIPY_API_KEY?.trim() || '';
