import { useFlag } from '@/features/flags/hooks/useFlag';
import { useAppSelector } from '@/store/hooks';
import type { ChapterSong, ReaderMood } from '@/types';
import type { Song } from '@/types/song';
import { getLocales } from 'expo-localization';
import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { trackAttachmentSet } from '../services/authorEvents';
import { setChapterMood, setChapterSong } from '../services/chapterExtrasWrites';
import { loadEditorAttachments, removeChapterPoll, saveChapterPoll } from '../services/chapterPollWrites';
import type { PollDraft } from '../utils/chapterPollDraft';

export type AttachmentPanel = 'menu' | 'song' | 'poll' | 'mood';

type Params = {
  storyId: string;
  /** Hikâyenin kimlik listesi (yayındaki bölümlerin kalıcı kimlikleri) ve yayın durumu. */
  chapterIds: string[] | undefined;
  storyPublished: boolean;
  chapterId: string | undefined;
  /** Bölüm editöre yayındaki hâliyle mi geldi (taslakta yeni değil). */
  chapterWasPublished: boolean;
};

const action = (before: unknown, after: unknown) => (after == null ? 'remove' : before == null ? 'add' : 'change');

/**
 * Editörün bölüm ekleri (docs/V4-FAZ4-PLANI.md §6/1): şarkı, ruh hali, anket.
 * Ekler bölümün kalıcı kimliğine bağlı ve hemen yazılır (taslak kaydından
 * bağımsız). Kimliği çözülemeyen yayındaki bölümde (eski içerik) ekler gizli.
 * Anket Akış servisinde: hikâye yayında değilse (aynada yok) eklenemez; bölüm
 * yayındaysa soru ve seçenekler kilitli (sunucu 409 poll_locked).
 */
export function useChapterAttachments(params: Params) {
  const { storyId, chapterIds, chapterId } = params;
  const enabled = useFlag('chapterAttachments');
  const identified = !!chapterId && (!params.chapterWasPublished || !!chapterIds?.includes(chapterId));
  const key = enabled && identified ? chapterId : null;
  const extras = useAppSelector(state => (key ? state.readerExtras.byChapter[key] : undefined));
  const poll = useAppSelector(state => (key ? state.readerExtras.polls[key] : undefined));
  const [panel, setPanel] = useState<AttachmentPanel | null>(null);

  useEffect(() => {
    // Dış sistemden tek seferlik okuma (bölüm değişince); sonuç store'da, okuyucuyla ortak.
    if (key) void loadEditorAttachments(storyId, key);
  }, [key, storyId]);

  const song = extras?.song ?? null;
  const mood = extras?.mood ?? null;
  const hasPoll = !!extras?.hasPoll;

  return {
    visible: !!key,
    panel,
    open: (next: AttachmentPanel) => {
      // Sayfa kapanınca metin alanı odağı geri alıp klavyeyi açmasın.
      Keyboard.dismiss();
      setPanel(next);
    },
    close: () => setPanel(null),
    song,
    mood,
    hasPoll,
    poll: hasPoll ? poll ?? null : null,
    count: (song ? 1 : 0) + (mood ? 1 : 0) + (hasPoll ? 1 : 0),
    pollAvailable: params.storyPublished,
    pollLocked: !!key && !!chapterIds?.includes(key),
    setSong: (next: Song | null) => {
      if (!key) return;
      trackAttachmentSet('song', action(song, next));
      const chapterSong: ChapterSong | null = next
        ? { ...next, storefront: (getLocales()[0]?.regionCode ?? 'TR').toLowerCase() }
        : null;
      void setChapterSong(storyId, key, chapterSong);
    },
    setMood: (next: ReaderMood | null) => {
      if (!key || next === mood) return;
      trackAttachmentSet('mood', action(mood, next));
      void setChapterMood(storyId, key, next);
    },
    savePoll: async (draft: PollDraft) => {
      if (!key) return 'failed' as const;
      const result = await saveChapterPoll(storyId, key, draft);
      if (result === 'saved') trackAttachmentSet('poll', hasPoll ? 'change' : 'add');
      return result;
    },
    removePoll: async () => {
      if (!key) return false;
      const removed = await removeChapterPoll(storyId, key);
      if (removed) trackAttachmentSet('poll', 'remove');
      return removed;
    },
  };
}

export type ChapterAttachmentsModel = ReturnType<typeof useChapterAttachments>;
