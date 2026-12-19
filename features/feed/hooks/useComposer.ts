import i18n from '@/i18n';
import { checkGifAsset, isGifAsset, mediaRejectionKey, VIDEO_MAX_SECONDS } from '@/services/media/limits';
import { pickFeedImages, pickStoryGif } from '@/services/media/picker';
import { uploadFeedImage, uploadStoryGif } from '@/services/media/upload';
import { useState } from 'react';
import { Alert } from 'react-native';
import { feedActions } from '../services/feedActions';
import type { FeedSong, FeedStory } from '../types';
import {
  canSubmit, emptyDraft, MAX_IMAGES, MAX_POLL_OPTIONS, toInput,
  type Draft, type DraftChapterLink, type DraftMediaItem, type PollDuration,
} from '../utils/composeDraft';

const alertError = (error: unknown, fallbackKey: string) =>
  Alert.alert(i18n.t('common.error'), error instanceof Error ? error.message : i18n.t(fallbackKey));

/**
 * Gönderi oluşturma ekranının taslağı. Görseller seçilir seçilmez yüklenir
 * (moderasyon sunucuda); Paylaş yüklemeler bitince açılır.
 */
export function useComposer(options: { replyTo?: string; initial?: Partial<Draft> } = {}) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...emptyDraft(), ...options.initial }));
  const [sending, setSending] = useState(false);
  const patch = (next: Partial<Draft>) => setDraft(current => ({ ...current, ...next }));

  const updateItem = (localUri: string, next: Partial<DraftMediaItem> | null) =>
    setDraft(current => {
      if (!current.media) return current;
      const items = current.media.items
        .map(item => (item.localUri === localUri ? (next ? { ...item, ...next } : null) : item))
        .filter((item): item is DraftMediaItem => !!item);
      return { ...current, media: items.length ? { ...current.media, items } : null };
    });

  const addImages = async () => {
    try {
      const room = MAX_IMAGES - (draft.media?.items.length ?? 0);
      const picked = await pickFeedImages(room);
      if (!picked.length) return;
      const fresh = picked.map(asset => ({ localUri: asset.uri, width: asset.width, height: asset.height, status: 'uploading' as const }));
      setDraft(current => ({ ...current, media: { kind: 'image', items: [...(current.media?.items ?? []), ...fresh] } }));
      await Promise.all(fresh.map(async item => {
        try {
          const uploaded = await uploadFeedImage(item.localUri);
          updateItem(item.localUri, { ...uploaded, status: 'done' });
        } catch (error) {
          updateItem(item.localUri, null);
          alertError(error, 'mediaUpload.imageError');
        }
      }));
    } catch (error) {
      alertError(error, 'imageUpload.contentError');
    }
  };

  const addGif = async () => {
    try {
      const asset = await pickStoryGif();
      if (!asset) return;
      const rejection = checkGifAsset(asset);
      if (rejection) {
        Alert.alert(i18n.t('common.error'), i18n.t(mediaRejectionKey(rejection), { seconds: VIDEO_MAX_SECONDS }));
        return;
      }
      const item: DraftMediaItem = { localUri: asset.uri, width: 1, height: 1, status: 'uploading' };
      patch({ media: { kind: 'gif', items: [item] } });
      try {
        // Fotoğraf seçildiyse görsel hattı (yön düzeltilir); bkz. isGifAsset.
        const uploaded = isGifAsset(asset) ? { url: await uploadStoryGif(asset.uri) } : await uploadFeedImage(asset.uri);
        updateItem(asset.uri, { ...uploaded, status: 'done' });
      } catch (error) {
        updateItem(asset.uri, null);
        alertError(error, 'mediaUpload.gifError');
      }
    } catch (error) {
      alertError(error, 'mediaUpload.gifPickError');
    }
  };

  const setPollOption = (index: number, text: string) =>
    setDraft(current => {
      if (!current.poll) return current;
      const options = current.poll.options.map((option, i) => (i === index ? text : option));
      // Son kutu dolunca yenisi açılır (en fazla dört).
      if (index === options.length - 1 && text && options.length < MAX_POLL_OPTIONS) options.push('');
      return { ...current, poll: { ...current.poll, options } };
    });

  const submit = async (): Promise<boolean> => {
    if (!canSubmit(draft) || sending) return false;
    setSending(true);
    try {
      await feedActions.createPost(toInput(draft, options.replyTo));
      setDraft(emptyDraft());
      return true;
    } catch (error) {
      alertError(error, 'feed.compose.error');
      return false;
    } finally {
      setSending(false);
    }
  };

  return {
    draft,
    sending,
    ready: canSubmit(draft) && !sending,
    setBody: (body: string) => patch({ body }),
    addImages,
    addGif,
    removeMedia: (localUri: string) => updateItem(localUri, null),
    startPoll: () => patch({ poll: { options: ['', '', ''], durationHours: 24 } }),
    removePoll: () => patch({ poll: null }),
    setPollOption,
    setPollDuration: (durationHours: PollDuration) =>
      setDraft(current => (current.poll ? { ...current, poll: { ...current.poll, durationHours } } : current)),
    setSong: (song: FeedSong | null) => patch({ song }),
    setStory: (story: FeedStory | null) => patch({ story }),
    setAlt: (localUri: string, alt: string) => updateItem(localUri, { alt }),
    setChapterLink: (chapterLink: DraftChapterLink | null) => patch({ chapterLink }),
    removeQuote: () => patch({ quote: null }),
    setSpoiler: (spoiler: boolean) =>
      setDraft(current => (current.chapterLink ? { ...current, chapterLink: { ...current.chapterLink, spoiler } } : current)),
    setTheory: (theory: boolean) =>
      setDraft(current => (current.chapterLink ? { ...current, chapterLink: { ...current.chapterLink, theory } } : current)),
    submit,
  };
}
