import { useAppSelector } from '@/store/hooks';

/** `questions` bayrağı açık ya da yazar demo verisi açık (Native testler): girişli kullanıcıda. */
export function useQuestionsEnabled(): boolean {
  return useAppSelector(state => (state.flags.values.questions || state.authorSchedule.demoSince != null)
    && !state.auth.isGuest && !!state.auth.user?.id);
}
