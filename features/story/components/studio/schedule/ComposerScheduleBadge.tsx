import { Badge } from '@/components/ui';
import { useFlag } from '@/features/flags/hooks/useFlag';
import type { ChapterSchedule } from '../../../utils/chapterContent';
import { useScheduleCopy } from '../../../hooks/useScheduleCopy';

/** Editör başlığında planlı bölümün durumu: "Planlandı · Cuma 21:00" (düzenleme plana yazılır). */
export function ComposerScheduleBadge({ schedule }: { schedule?: ChapterSchedule }) {
  const on = useFlag('scheduledPublish');
  const copy = useScheduleCopy();
  if (!on || !schedule) return null;
  return <Badge icon="calendar-outline" tone="primary" label={copy.badge(schedule.publishAt)} />;
}
