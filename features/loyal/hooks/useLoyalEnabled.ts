import { useAppSelector } from '@/store/hooks';

/** `loyalReaders` bayrağı açık ya da yazar demo verisi açık (Native testler). Misafir de görür. */
export function useLoyalEnabled(): boolean {
  return useAppSelector(state => state.flags.values.loyalReaders || state.authorSchedule.demoSince != null);
}
