import { useFlag } from '@/features/flags/hooks/useFlag';
import i18n from '@/i18n';
import type { Story } from '@/types';
import { useState } from 'react';
import { Alert } from 'react-native';
import { trackChapterSchedule, trackScheduleChange } from '../services/authorEvents';
import { BLOCKER_KEYS, rescheduleChapter, scheduleChapter, setScheduledPremiere } from '../services/scheduledChapters';
import type { ChapterSchedule, StudioChapter } from '../utils/chapterContent';
import { leadHours } from '../utils/scheduleChoice';
import { scheduleBlocker } from '../utils/scheduledDraft';
import { useScheduleChoice } from './useScheduleChoice';

export type PublishTab = 'now' | 'schedule';

type Params = {
  storyId: string;
  story: Story | null;
  chapters: StudioChapter[];
  current: StudioChapter | undefined;
  isPublished: boolean;
  /** Plan kuruldu/değişti: editör bölümü durum bilgisiyle günceller. */
  onScheduled: (chapterId: string, schedule: ChapterSchedule) => void;
  onDone: () => void;
};

/**
 * PublishSheet › Planla (`scheduledPublish` bayrağı). İlk yayında yok (§12-9).
 * Açık bölüm planlıysa sekme "Zamanı değiştir" olarak çalışır; değilse yalnız
 * taslağın sonundaki yeni bölüm planlanabilir, olmuyorsa tek satır açıklama.
 */
export function useComposerSchedule(params: Params) {
  const enabled = useFlag('scheduledPublish') && params.isPublished;
  const choice = useScheduleChoice();
  const [tab, setTab] = useState<PublishTab>('now');
  const [busy, setBusy] = useState(false);
  const planned = enabled ? params.current?.schedule ?? null : null;
  const scheduledId = params.chapters.find(chapter => chapter.schedule)?.id ?? null;
  const blocker = !enabled || planned || !params.current ? null : scheduleBlocker({
    chapters: params.chapters, chapterId: params.current.id, story: params.story ?? {}, scheduledId,
  });

  const fail = (error: string) => Alert.alert(i18n.t('common.error'), error || i18n.t('studio.publishError'));

  const create = async (chapterId: string, publishAt: number) => {
    const plan = { publishAt, premiere: choice.premiere };
    const result = await scheduleChapter(params.storyId, params.chapters, chapterId, plan, { minLeadMs: choice.minLead });
    if (!result.success) return fail(result.error);
    trackChapterSchedule(leadHours(publishAt, Date.now()), plan.premiere, choice.picker);
    params.onScheduled(chapterId, plan);
    params.onDone();
  };

  const change = async (chapterId: string, from: ChapterSchedule, publishAt: number) => {
    if (publishAt !== from.publishAt) {
      const result = await rescheduleChapter(params.storyId, publishAt, { minLeadMs: choice.minLead });
      if (!result.success) return fail(result.error);
      trackScheduleChange('time');
    }
    if (choice.premiere !== from.premiere) {
      const result = await setScheduledPremiere(params.storyId, choice.premiere);
      if (!result.success) return fail(result.error);
      trackScheduleChange(choice.premiere ? 'premiere_on' : 'premiere_off');
    }
    params.onScheduled(chapterId, { publishAt, premiere: choice.premiere });
    params.onDone();
  };

  return {
    enabled,
    tab: enabled ? tab : 'now',
    setTab,
    planned,
    /** Planlanamıyorsa sekmede gösterilecek tek satır. */
    blockerText: blocker ? i18n.t(BLOCKER_KEYS[blocker]) : null,
    choice,
    busy,
    /** Sayfa açılırken: planlı bölümde Planla sekmesi, seçim planın zamanıyla. */
    open: () => {
      if (!enabled) return;
      setTab(planned ? 'schedule' : 'now');
      void choice.prepare(planned ?? undefined);
    },
    confirm: async () => {
      const current = params.current;
      if (!current || choice.publishAt === null || busy) return;
      setBusy(true);
      await (planned ? change(current.id, planned, choice.publishAt) : create(current.id, choice.publishAt))
        .catch(() => fail(i18n.t('studio.publishError')));
      setBusy(false);
    },
  };
}

export type ComposerSchedule = ReturnType<typeof useComposerSchedule>;
