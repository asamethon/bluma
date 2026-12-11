import { ListRow } from '@/components/ui';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import type { PublishAudience } from '../../../services/publishAudience';

const fmt = (value: number) => value.toLocaleString(i18n.language);

/** "42 takipçin ve 128 okurun haber alır" (sayılar sayfa açılışında bir kez gelir). */
export function PublishAudienceRow({ audience, firstPublish }: { audience: PublishAudience | null; firstPublish: boolean }) {
  const { t } = useTranslation();
  const key = !audience ? 'loading'
    : audience.followers > 0 && audience.readers > 0 ? 'both'
      : audience.followers > 0 ? 'followers'
        : audience.readers > 0 ? 'readers' : 'none';
  return (
    <ListRow
      icon="people-outline"
      title={t(`studio.publishSheet.audience.${key}`, {
        followers: fmt(audience?.followers ?? 0),
        readers: fmt(audience?.readers ?? 0),
      })}
      subtitle={t(firstPublish ? 'studio.publishSheet.audienceHintFirst' : 'studio.publishSheet.audienceHint')}
      showChevron={false}
    />
  );
}
