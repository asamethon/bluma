import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { premiereActions } from '../services/premiereActions';
import type { PremiereMessage } from '../types';

/**
 * Satırın uzun basış menüsü. Kendi mesajı: silme onayı (yalnız oda açıkken).
 * Başkasınınki: şikâyet (sebep sayfası); yazar odadaki her mesajı da silebilir.
 * iOS iç içe Alert'i düşürdüğü için kendi mesajında menü yerine doğrudan onay.
 */
export function useMessageActions(chapterId: string, isAuthor: boolean, open: boolean) {
  const { t } = useTranslation();
  const [reporting, setReporting] = useState<PremiereMessage | null>(null);

  const remove = useCallback((message: PremiereMessage) => {
    void premiereActions.remove(chapterId, message).then(ok => {
      if (!ok) Alert.alert(t('common.error'), t('premiere.room.deleteFailed'));
    });
  }, [chapterId, t]);

  const onMore = useCallback((message: PremiereMessage) => {
    if (message.mine) {
      if (!open) return;
      Alert.alert(t('premiere.room.deleteTitle'), t('premiere.room.deleteMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => remove(message) },
      ]);
      return;
    }
    Alert.alert(t('premiere.room.moreTitle'), undefined, [
      { text: t('premiere.room.report'), onPress: () => setReporting(message) },
      ...(isAuthor && open ? [{ text: t('common.delete'), style: 'destructive' as const, onPress: () => remove(message) }] : []),
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }, [isAuthor, open, remove, t]);

  return { onMore, reporting, closeReport: () => setReporting(null) };
}
