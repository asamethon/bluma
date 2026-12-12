import { store } from '@/store';

/**
 * Oturum içi "bir kez" kayıtlarının anahtarı: kişi + bölüm. Aynı cihazda hesap
 * değişince (tek telefonla iki hesap) yeni hesabın bitişi/girişi yeniden sayılır.
 */
export const viewerKey = (chapterId: string) => `${store.getState().auth.user?.id ?? 'guest'}:${chapterId}`;
