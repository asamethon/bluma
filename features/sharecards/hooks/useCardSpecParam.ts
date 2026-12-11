import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import type { CardSpec } from '../types';
import { decodeCardSpec } from '../utils/cardSpec';

/** Rotadaki `card` parametresini (JSON) kart tanımına çevirir; bozuksa null. */
export function useCardSpecParam(): CardSpec | null {
  const { card } = useLocalSearchParams<{ card?: string }>();
  return useMemo(() => decodeCardSpec(card), [card]);
}
