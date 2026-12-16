import { store } from '@/store';
import { useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';
import { questionActions } from '../services/questionActions';
import type { QuestionBox } from '../types';

type OpenBox = Extract<QuestionBox, { open: true }>;

/**
 * Başkasının soru kutusu. Açık değilse (kapalı, engel, yalnız takipçiler, bayrak
 * kapalı, hata) `null`: giriş hiç görünmez. Kendi kutun için de `null`.
 * `fresh`: profil girişi her açılışta sunucudan tazeler (Akış bağlantısı önbellekten).
 * Misafir de görür (uç misafire açık); "Sor"a basınca girişe yönlenir.
 */
export function useQuestionBox(userId: string | null | undefined, fresh = false): OpenBox | null {
  const enabled = useAppSelector(state => (state.flags.values.questions || state.authorSchedule.demoSince != null)
    && !!userId && state.auth.user?.id !== userId);
  const box = useAppSelector(state => (enabled && userId ? state.questions.boxes[userId]?.box ?? null : null));

  // Akış satırları önbellekten okur (kutu başına tek istek); profil (`fresh`) her açılışta
  // yeniden okur ki yazar kutuyu açıp kapattığında ya da engel kalktığında güncel olsun.
  useEffect(() => {
    if (!enabled || !userId) return;
    if (fresh || !store.getState().questions.boxes[userId]) void questionActions.loadBox(userId);
  }, [enabled, fresh, userId]);

  return box?.open ? box : null;
}
