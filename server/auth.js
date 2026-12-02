// Firebase ID token doğrulama — ortak modül server/shared/firebaseToken.js.
import * as jose from 'jose';
import { createFirebaseTokenVerifier } from './shared/firebaseToken.js';

export const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'bluma-dc10e';

/** Döner: Firebase uid ya da null. */
export const verifyFirebaseToken = createFirebaseTokenVerifier(jose, FIREBASE_PROJECT_ID);
