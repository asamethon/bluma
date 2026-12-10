import { Button } from '@/components/ui';
import { useGuestGate } from '@/contexts/GuestContext';
import { useAppSelector } from '@/store/hooks';
import type { NextChapterInfo } from '@/types';
import { useTranslation } from 'react-i18next';
import { useChapterCountdown } from '../../hooks/useChapterCountdown';

type Props = {
  storyId: string;
  chapterIndex: number;
  hasNext: boolean;
  guest: boolean;
  nextChapter: NextChapterInfo | null;
  demo: boolean;
  onNext: () => void;
};

/**
 * Alt çubuğun sağındaki birincil aksiyon: misafirde "Devamını oku" (giriş),
 * planlı bölümün geri sayımı sürerken "Hatırlat / Hatırlatıldı" (PR 3.13,
 * `chapterEnd` bayrağı), yoksa "Sonraki bölüm".
 */
export function ReaderPrimaryAction({ storyId, chapterIndex, hasNext, guest, nextChapter, demo, onNext }: Props) {
  const { t } = useTranslation();
  const { requireAuth } = useGuestGate();
  const chapterEnd = useAppSelector(state => state.flags.values.chapterEnd);
  const countdown = useChapterCountdown({
    storyId, nextChapter: chapterEnd ? nextChapter : null, chapterIndex, demo,
  });

  if (guest) {
    return <Button label={t('reader.readMore')} variant="primary" size="sm" icon="lock-closed-outline" onPress={() => requireAuth('read')} />;
  }
  if (countdown.status) {
    const on = countdown.status.reminded;
    return (
      <Button
        label={t(on ? 'reader.countdown.remindedShort' : 'reader.countdown.remind')}
        variant="primary"
        size="sm"
        iconRight={on ? 'checkmark' : 'notifications-outline'}
        onPress={() => countdown.toggleReminder('bottom_bar')}
      />
    );
  }
  if (hasNext) return <Button label={t('reader.nextChapter')} variant="primary" size="sm" iconRight="arrow-forward" onPress={onNext} />;
  return null;
}
