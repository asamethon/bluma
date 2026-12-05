import { useAppSelector } from '@/store/hooks';
import { useEffect, useState } from 'react';
import { safetyActions } from '../services/safetyActions';

export type MutedTab = 'users' | 'tags' | 'blocked';

/** Sessize Alınanlar: üç liste store'da; ekran açılınca bir kez tazelenir. Sekme ekrana özel. */
export function useMutedLists() {
  const [tab, setTab] = useState<MutedTab>('users');
  const mutes = useAppSelector(s => s.safety.mutes);
  const blocked = useAppSelector(s => s.safety.blocked);
  useEffect(() => {
    void safetyActions.loadMutes();
    void safetyActions.loadBlocked();
  }, []);
  const status = tab === 'blocked' ? blocked.status : mutes.status;
  return {
    tab, setTab, status,
    users: mutes.users, tags: mutes.tags, blocked: blocked.users,
    reload: () => void (tab === 'blocked' ? safetyActions.loadBlocked() : safetyActions.loadMutes()),
  };
}
