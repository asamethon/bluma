import { useFlag } from '@/features/flags/hooks/useFlag';
import { reviewPromptActions } from '@/features/review/services/reviewPrompt';
import i18n from '@/i18n';
import { challengeActions } from '@/store/challengeStore';
import type { Story } from '@/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard } from 'react-native';
import { trackChapterPublish, trackPublishSheetOpen } from '../services/authorEvents';
import { publishDraft } from '../services/chapterDraft';
import { applyStoryInfoFix, type StoryInfoFix } from '../services/publishStoryInfo';
import type { StudioChapter } from '../utils/chapterContent';
import { needsStoryInfo, titleMissing, type PublishPhase } from '../utils/publishSheet';

type Params = {
  storyId: string;
  story: Story | null;
  chapters: StudioChapter[];
  category: string;
  isPublished: boolean;
  /** Yayınlanan (editörde açık) bölümün ek sayısı, analitik için. */
  attachments: number;
  onPublished: (chapters: StudioChapter[]) => void;
};

/**
 * Yayın akışı. `publishSheet` açıkken PublishSheet (onay → yazma → kapanış hâli),
 * kapalıyken bugünkü iOS Alert akışı: eksik bilgi uyarısı → onay → yazma → kutlama.
 */
export function useComposerPublish(params: Params) {
  const router = useRouter();
  const sheetEnabled = useFlag('publishSheet');
  const [publishing, setPublishing] = useState(false);
  const [phase, setPhase] = useState<PublishPhase | null>(null);
  // İlk yayında sayfada tamamlanan bilgi; kapak seçimi için sayfa kapanıp açılırken korunur.
  const [fix, setFix] = useState<StoryInfoFix>({});
  const firstPublish = !params.isPublished;
  const needsInfo = needsStoryInfo(params.story?.title, params.category);

  const publish = () => {
    if (sheetEnabled) {
      Keyboard.dismiss();
      trackPublishSheetOpen(firstPublish);
      // Varsayılan ad ("Adsız Hikâye") alana yazılmaz; yazar boş alandan başlar.
      setFix(titleMissing(params.story?.title) ? { title: '' } : {});
      setPhase('confirm');
      return;
    }
    if (needsInfo) {
      Alert.alert(i18n.t('studio.completeInfoTitle'), i18n.t('studio.completeInfoMessage'), [
        { text: i18n.t('common.cancel'), style: 'cancel' },
        { text: i18n.t('studio.completeInfoAction'), onPress: () => router.push(`/story/edit/${params.storyId}`) },
      ]);
      return;
    }
    Alert.alert(i18n.t('studio.publishTitle'), i18n.t('studio.publishMessage', { title: params.story?.title }), [
      { text: i18n.t('common.cancel'), style: 'cancel' },
      { text: i18n.t('studio.publishAction'), onPress: () => void run() },
    ]);
  };

  // Değerlendirme, kutlama kapandıktan SONRA istenir ki iki diyalog üst üste binmesin;
  // lansman tasarımının üstüne de binmemeli.
  const finish = (launch: boolean) => {
    setPhase(null);
    router.replace(launch ? `/story/${params.storyId}/launch` as never : '/(tabs)');
    if (firstPublish && !launch) reviewPromptActions.recordMoment('storyPublished', { immediate: true }).catch(() => {});
  };

  const run = async (fix?: StoryInfoFix) => {
    setPublishing(true);
    const chapters = params.chapters;
    const fixed = fix ? await applyStoryInfoFix(params.storyId, fix).catch(() => ({ success: false, error: undefined })) : { success: true };
    const result = fixed.success
      ? await publishDraft(params.storyId, chapters).catch(() => ({ success: false, error: i18n.t('studio.publishFailed') }))
      : { success: false, error: fixed.error || i18n.t('story.updateFailed') };
    setPublishing(false);
    if (!result.success) {
      Alert.alert(i18n.t('common.error'), result.error || i18n.t('studio.publishFailed'));
      return;
    }

    const authorId = params.story?.authorId;
    if (firstPublish && authorId) challengeActions.trackAction(authorId, 'storiesPublished').catch(() => {});
    trackChapterPublish(params.attachments);
    params.onPublished(chapters);

    if (sheetEnabled) return setPhase('done');
    Alert.alert(i18n.t('studio.publishedTitle'), i18n.t('studio.publishedMessage'), [
      { text: i18n.t('launch.later'), style: 'cancel', onPress: () => finish(false) },
      { text: i18n.t('launch.makeLaunch'), onPress: () => finish(true) },
    ]);
  };

  return {
    publish,
    publishing,
    sheet: {
      phase,
      firstPublish,
      needsInfo,
      fix,
      editFix: (next: StoryInfoFix) => setFix(current => ({ ...current, ...next })),
      confirm: () => void run(Object.keys(fix).length > 0 ? fix : undefined),
      finish,
      close: () => setPhase(null),
      /** Kapak seçicisinden dönüşte: açılış ölçümü ve taslak sıfırlanmadan. */
      reopen: () => setPhase('confirm'),
    },
  };
}
