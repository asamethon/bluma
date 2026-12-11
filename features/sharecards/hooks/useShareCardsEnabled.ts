import { useAppSelector } from '@/store/hooks';

/** GEÇİCİ: 4.1'in `shareCards` bayrağı gelince useFlag('shareCards') olur. */
export function useShareCardsEnabled(): boolean {
  return useAppSelector(state => (state.flags.values as Record<string, boolean>).shareCards === true);
}
