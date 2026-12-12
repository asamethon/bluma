import { useAppSelector } from '@/store/hooks';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { premiereActions } from '../services/premiereActions';

/** Sunucu sınırı (docs/AKIS-API.md: body 1-500). */
export const MAX_MESSAGE = 500;

/**
 * Oda yazma alanı: metin yerel geçici durum; gönderim iyimser (metin hemen
 * temizlenir, hata olursa geri gelir). Hız sınırı ve kapanış kullanıcıya söylenir.
 */
export function usePremiereComposer(chapterId: string, isAuthor: boolean) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const id = useAppSelector(state => state.auth.user?.id ?? '');
  const username = useAppSelector(state => state.auth.user?.username ?? null);
  const displayName = useAppSelector(state => state.auth.user?.displayName ?? '');
  const profileImage = useAppSelector(state => state.auth.user?.profileImage ?? null);
  const body = text.trim();
  const ready = body.length > 0 && [...body].length <= MAX_MESSAGE && !!id;

  const send = useCallback(async () => {
    if (!ready) return;
    setText('');
    const me = { id, username, displayName, profileImage };
    const result = await premiereActions.send(chapterId, { body }, me, isAuthor);
    if (result === 'ok') return;
    if (result !== 'closed') setText(current => current || body);
    if (result === 'rate_limited') Alert.alert(t('premiere.room.slowDownTitle'), t('premiere.room.slowDownMessage'));
    else if (result === 'failed') Alert.alert(t('common.error'), t('premiere.room.sendFailed'));
  }, [body, chapterId, displayName, id, isAuthor, profileImage, ready, t, username]);

  return { text, setText, ready, send, avatar: { uri: profileImage, name: displayName || username || '' } };
}
