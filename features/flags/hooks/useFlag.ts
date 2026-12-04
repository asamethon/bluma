import { useAppSelector } from '@/store/hooks';
import type { FlagName } from '../flags';

/**
 * Tek bir bayrağın değeri (ince taneli seçici: yalnız bu bayrak değişince render).
 * @public v4 özellikleri bu hook'la açılıp kapanacak.
 */
export function useFlag(name: FlagName): boolean {
  return useAppSelector(state => state.flags.values[name]);
}
