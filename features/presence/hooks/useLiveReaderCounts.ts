import { useFlag } from '@/features/flags/hooks/useFlag';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { watchLiveReaders } from '../services/liveReaderCounts';

/**
 * Dış sistem: ekran odaktayken görünen hikâyelerin sayılarını yoklar.
 * `idsKey` `liveReaderIdsKey` ile kurulur (primitive: liste her render'da
 * yeniden kurulsa da istek tekrarlanmaz). Misafir de görür.
 */
export function useLiveReaderCounts(idsKey: string) {
  const enabled = useFlag('presence');
  const focused = useIsFocused();

  useEffect(() => {
    if (!enabled || !focused || !idsKey) return;
    return watchLiveReaders(idsKey);
  }, [enabled, focused, idsKey]);
}
