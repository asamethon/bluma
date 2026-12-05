import { useAppSelector } from '@/store/hooks';
import { useEffect, useState } from 'react';
import { moderationQueue } from '../services/moderationQueue';

/** Ayarlar'daki "Moderasyon" satırı için: claim token'dan okunur (dış sistem), kullanıcı değişince yeniden. */
export function useIsAdmin() {
  const userId = useAppSelector(s => s.auth.user?.id);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!userId) {
      setAdmin(false);
      return;
    }
    void moderationQueue.isAdmin().then(value => alive && setAdmin(value));
    return () => {
      alive = false;
    };
  }, [userId]);
  return admin;
}
