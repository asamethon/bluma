import { useAuthorSchedule } from '@/features/story/hooks/useAuthorSchedule';
import {
  cancelScheduledChapter, publishScheduledNow, scheduleChapter, setScheduledPremiere, type ScheduleResult,
} from '@/features/story/services/scheduledChapters';
import { openStory } from '@/features/story/services/storyDraft';
import { loadStoryMute, setStoryMute } from '@/features/story/services/storyMutes';
import { scheduleBlocker } from '@/features/story/utils/scheduledDraft';
import { useAppSelector } from '@/store/hooks';
import { useMemo, useState } from 'react';
import { inspectSchedule, type ScheduleInspection } from '../services/scheduleInspect';

const MINUTE_MS = 60_000;

type Status = { busy: boolean; message: string | null; inspection: ScheduleInspection | null };
const IDLE: Status = { busy: false, message: null, inspection: null };

/**
 * Native testler › Planlı yayın denemesi: seçili kendi hikâyende "5 dk sonra
 * planla", "İptal", "Şimdi yayınla". Yayını 4.2'nin sunucusu yapar; bu satır
 * uçtan uca denemeyi arayüzsüz mümkün kılar.
 */
export function useScheduleTest() {
  const stories = useAppSelector(state => state.story.userStories);
  const published = useMemo(() => stories.filter(story => story.isPublished), [stories]);
  const [storyId, setStoryId] = useState<string | null>(null);
  const [premiere, setPremiere] = useState(false);
  const [status, setStatus] = useState<Status>(IDLE);
  const schedule = useAuthorSchedule(storyId);
  const muted = useAppSelector(state => (storyId ? state.authorSchedule.muted[storyId] ?? false : false));

  const run = async (label: string, work: (id: string) => Promise<ScheduleResult>) => {
    if (!storyId || status.busy) return;
    setStatus({ ...status, busy: true, message: `${label}…` });
    const result = await work(storyId).catch((error: unknown) => ({ success: false as const, error: String(error) }));
    const inspection = await inspectSchedule(storyId).catch(() => null);
    setStatus({ busy: false, message: result.success ? `${label}: tamam` : `${label}: ${result.error}`, inspection });
  };

  /** Son bölüm yayındaysa ya da boşsa sona bir deneme bölümü eklenir, o planlanır. */
  const scheduleIn5 = () => run('5 dk sonra planla', async id => {
    const opened = await openStory(id);
    if (!opened) return { success: false, error: 'Hikâye açılamadı' };
    const last = opened.chapters[opened.chapters.length - 1];
    // Servisle aynı kural: sondaki bölüm planlanabiliyorsa o, değilse sona deneme bölümü.
    const isNew = !!last && !scheduleBlocker({ chapters: opened.chapters, chapterId: last.id, story: opened.story,
      scheduledId: null });
    const time = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const chapters = isNew ? opened.chapters : [...opened.chapters, { id: `${Date.now()}`, title: `Deneme bölümü ${time}`,
      content: 'Planlı yayın denemesi. Bu bölüm Native testler ekranından beş dakika sonrasına planlandı.' }];
    const chapter = chapters[chapters.length - 1];
    return scheduleChapter(id, chapters, chapter.id, { publishAt: Date.now() + 5 * MINUTE_MS, premiere },
      { minLeadMs: 4 * MINUTE_MS });
  });

  const publishNow = () => run('Şimdi yayınla', async id => {
    const opened = await openStory(id);
    return opened ? publishScheduledNow(id, opened.chapters) : { success: false, error: 'Hikâye açılamadı' };
  });

  return {
    stories: published,
    storyId,
    schedule,
    premiere,
    muted,
    ...status,
    select: (id: string) => {
      setStoryId(id);
      setStatus(IDLE);
      void loadStoryMute(id);
      void inspectSchedule(id).then(inspection => setStatus(current => ({ ...current, inspection })))
        .catch(() => undefined);
    },
    togglePremiere: (value: boolean) => {
      setPremiere(value);
      if (schedule.scheduled && !schedule.demo) void run('Prömiyer', id => setScheduledPremiere(id, value));
    },
    toggleMute: (value: boolean) => { if (storyId) void setStoryMute(storyId, value); },
    scheduleIn5,
    cancel: () => run('İptal', cancelScheduledChapter),
    publishNow,
    refresh: () => run('Yenile', async () => ({ success: true })),
  };
}
