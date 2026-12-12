import { SegmentedControl } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import type { ComposerSchedule, PublishTab } from '../../../hooks/useComposerSchedule';

/** "Şimdi yayınla · Planla" (dolu SegmentedControl); `scheduledPublish` kapalıyken hiç çizilmez. */
export function PublishTabs({ schedule }: { schedule: ComposerSchedule }) {
  const { t } = useTranslation();
  if (!schedule.enabled) return null;
  return (
    <SegmentedControl
      appearance="solid"
      value={schedule.tab}
      onChange={value => schedule.setTab(value as PublishTab)}
      options={[
        { value: 'now', label: t('studio.publishSheet.publishNow') },
        { value: 'schedule', label: t('studio.schedule.tab') },
      ]}
    />
  );
}
