import { ListRow, Switch } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import { useTranslation } from 'react-i18next';
import { useLoyalEnabled } from '../hooks/useLoyalEnabled';
import { setShowInLoyalReaders, showsInLoyalReaders } from '../services/loyalVisibility';

/** Ayarlar › Gizlilik › "Sadık Okur listelerinde görün" (varsayılan açık, karar §12-6). */
export function LoyalPrivacyRow({ onError }: { onError: (message: string | null) => void }) {
  const { t } = useTranslation();
  const enabled = useLoyalEnabled();
  const userId = useAppSelector(state => state.auth.user?.id);
  const checked = useAppSelector(state => showsInLoyalReaders(state.auth.user?.showInLoyalReaders));
  if (!enabled) return null;
  const change = (value: boolean) => {
    onError(null);
    void setShowInLoyalReaders(value).then(result => {
      if (!result.success) onError(result.error ?? null);
    });
  };
  return (
    <ListRow
      icon="ribbon-outline"
      title={t('loyal.privacy.title')}
      subtitle={t('loyal.privacy.subtitle')}
      disabled={!userId}
      divider
      right={<Switch checked={checked} onChange={change} disabled={!userId} />}
    />
  );
}
