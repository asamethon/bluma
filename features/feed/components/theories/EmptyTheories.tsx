import { EmptyState } from '@/components/ui';
import { useTranslation } from 'react-i18next';

/** Bu süzgeçte teori yok. */
export function EmptyTheories() {
  const { t } = useTranslation();
  return <EmptyState icon="bulb-outline" title={t('feed.theories.emptyTitle')} description={t('feed.theories.emptyBody')} />;
}
