import i18n from '@/i18n';
import { useAppSelector } from '@/store/hooks';
import { storyActions } from '@/store/storyStore';
import { useState } from 'react';
import { Alert } from 'react-native';
import { trackChapterPublish, trackPublishSheetOpen, trackScheduleChange } from '../services/authorEvents';
import {
  cancelScheduledChapter, publishScheduledNow, rescheduleChapter, setScheduledPremiere, type ScheduleResult,
} from '../services/scheduledChapters';
import { openStory } from '../services/storyDraft';
import { useAuthorSchedule } from './useAuthorSchedule';
import { useScheduleChoice } from './useScheduleChoice';

type View = 'menu' | 'time';

/**
 * Stüdyo › planlı bölüm menüsü (docs/V4-FAZ4-PLANI.md §3 "Yazar işlemleri"):
 * zamanı değiştir (Planla hâliyle), prömiyer anahtarı (iyimser), şimdi yayınla,
 * planı iptal et. Yarışta ("az önce yayınlandı") servis hatası olduğu gibi gösterilir.
 */
export function useScheduledChapterMenu(storyId: string | null, onClose: () => void) {
  const plan = useAuthorSchedule(storyId);
  const uid = useAppSelector(state => state.auth.user?.id);
  const number = useAppSelector(state => (storyId
    ? state.story.userStories.find(story => story.id === storyId)?.nextChapter?.number : undefined));
  const choice = useScheduleChoice();
  const [view, setView] = useState<View>('menu');
  const [busy, setBusy] = useState(false);
  // Prömiyer anahtarı anında döner; yazım hata verirse geri alınır.
  const [premiere, setPremiere] = useState<boolean | null>(null);
  const scheduled = plan.scheduled;

  const close = () => {
    setView('menu');
    setPremiere(null);
    onClose();
  };

  const run = async (work: (id: string) => Promise<ScheduleResult>, onSuccess: () => void) => {
    if (!storyId || busy) return;
    if (plan.demo) return close();
    setBusy(true);
    const result = await work(storyId).catch(() => ({ success: false as const, error: i18n.t('studio.publishError') }));
    setBusy(false);
    if (!result.success) {
      Alert.alert(i18n.t('common.error'), result.error || i18n.t('studio.publishError'));
      return;
    }
    onSuccess();
    if (uid) void storyActions.loadUserStories(uid);
  };

  const confirm = (titleKey: string, actionKey: string, destructive: boolean, action: () => void) =>
    Alert.alert(i18n.t(titleKey), undefined, [
      { text: i18n.t('common.cancel'), style: 'cancel' },
      { text: i18n.t(actionKey), style: destructive ? 'destructive' : 'default', onPress: action },
    ]);

  return {
    visible: !!storyId && !!scheduled,
    view,
    busy,
    scheduled,
    number: number ?? null,
    waiting: plan.waiting,
    premiere: premiere ?? scheduled?.premiere ?? false,
    choice,
    close,
    changeTime: () => {
      if (!scheduled) return;
      trackPublishSheetOpen(false, 'schedule');
      void choice.prepare({ publishAt: scheduled.publishAt, premiere: scheduled.premiere });
      setView('time');
    },
    saveTime: () => {
      const publishAt = choice.publishAt;
      if (publishAt === null) return;
      if (publishAt === scheduled?.publishAt) return setView('menu');
      void run(id => rescheduleChapter(id, publishAt, { minLeadMs: choice.minLead }), () => {
        trackScheduleChange('time');
        setView('menu');
      });
    },
    togglePremiere: (on: boolean) => {
      setPremiere(on);
      void run(id => setScheduledPremiere(id, on), () => trackScheduleChange(on ? 'premiere_on' : 'premiere_off'))
        .finally(() => setPremiere(null));
    },
    publishNow: () => confirm('studio.scheduleMenu.publishNowConfirm', 'studio.scheduleMenu.publishNow', false, () => {
      void run(async id => {
        const opened = await openStory(id);
        return opened ? publishScheduledNow(id, opened.chapters) : { success: false, error: i18n.t('story.notFound') };
      }, () => {
        trackChapterPublish(0, 'now_from_schedule', !!scheduled?.premiere);
        close();
      });
    }),
    cancel: () => confirm('studio.scheduleMenu.cancelConfirm', 'studio.scheduleMenu.cancel', true, () => {
      void run(cancelScheduledChapter, () => {
        trackScheduleChange('cancel');
        close();
      });
    }),
  };
}
