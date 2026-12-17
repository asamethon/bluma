import type { FeedUser } from '@/features/feed/types';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * "Teşekkür et": Akış oluşturma ekranını okuru etiketleyen hazır metinle açar
 * (taslak; yazar düzenleyip gönderir). Kullanıcı adı yoksa ad etiketsiz yazılır.
 */
export function useThankReader(storyTitle: string) {
  const { t } = useTranslation();
  const router = useRouter();
  return useCallback((reader: FeedUser) => {
    const mention = reader.username ? `@${reader.username}` : reader.displayName;
    router.push({ pathname: '/post/compose', params: { text: t('loyal.stats.thankDraft', { mention, title: storyTitle }) } });
  }, [router, storyTitle, t]);
}
