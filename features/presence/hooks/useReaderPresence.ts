import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { startReaderPresence } from '../services/readerPresence';

/**
 * Dış sistem: okuyucu odaktayken Akış sunucusuna kalp atışı. Misafir (token
 * yok) ve yazarın kendisi sinyal yollamaz; yazar bilinene kadar beklenir.
 * Okuyucudan çıkınca ya da üstüne sayfa açılınca (yorumlar) sinyal durur.
 */
export function useReaderPresence(storyId: string, authorId: string | undefined) {
  const enabled = useFlag('presence');
  const userId = useAppSelector(state => state.auth.user?.id);
  const isGuest = useAppSelector(state => state.auth.isGuest);
  const focused = useIsFocused();
  const active = enabled && focused && !isGuest && !!userId && !!authorId && authorId !== userId;

  useEffect(() => {
    if (!active) return;
    return startReaderPresence(storyId);
  }, [active, storyId]);
}
