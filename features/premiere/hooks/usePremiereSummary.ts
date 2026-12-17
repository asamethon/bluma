import { useAppSelector } from '@/store/hooks';
import { useFocusEffect } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { premiereActions } from '../services/premiereActions';
import { trackPremiereSummary } from '../services/premiereEvents';
import type { RoomLabel } from '../types';

/** Oturumda açılışı ölçülmüş özetler. */
const opened = new Set<string>();

/**
 * Yazar özeti: odak kazanınca okunur (oda açıkken canlı, kapanınca donmuş).
 * "Akış'ta teşekkür et" Akış oluşturma ekranını bölüm bağlı, İlk okurlar
 * etiketli taslakla açar.
 */
export function usePremiereSummary(chapterId: string, label: RoomLabel) {
  const { t } = useTranslation();
  const router = useRouter();
  const entry = useAppSelector(state => state.premiere.summaries[chapterId]);
  const moment = useAppSelector(state => state.premiere.moments[chapterId] ?? null);

  useFocusEffect(useCallback(() => {
    if (!chapterId) return;
    void premiereActions.loadSummary(chapterId);
    if (!opened.has(chapterId)) {
      opened.add(chapterId);
      trackPremiereSummary('open');
    }
  }, [chapterId]));

  const data = entry?.data ?? null;
  const storyId = data?.storyId || label.storyId;
  const thank = useCallback(() => {
    trackPremiereSummary('thank');
    router.push({
      pathname: '/post/compose',
      params: {
        text: t('premiere.summary.thankDraft'),
        ...(label.chapterNumber ? {
          linkStory: storyId, storyTitle: label.storyTitle, chapterId, chapterNumber: String(label.chapterNumber),
        } : {}),
      },
    });
  }, [chapterId, label.chapterNumber, label.storyTitle, router, storyId, t]);

  return { status: entry?.status ?? 'loading', data, moment, storyId, thank };
}
