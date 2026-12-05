import { EmptyState } from '@/components/ui';
import { useTranslation } from 'react-i18next';

/** Etikette (ya da bu sıralamada) gönderi yok. */
export function EmptyTag({ tag }: { tag: string }) {
  const { t } = useTranslation();
  return <EmptyState icon="pricetag-outline" title={t('feed.tag.emptyTitle', { tag })} description={t('feed.tag.emptyBody')} />;
}
