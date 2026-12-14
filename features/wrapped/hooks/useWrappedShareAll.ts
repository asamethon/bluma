import i18n from '@/i18n';
import { logger } from '@/utils/logger';
import { useState } from 'react';
import { Alert } from 'react-native';
import { shareWrappedImages } from '../services/shareWrapped';
import { trackWrappedShare } from '../services/wrappedEvents';
import type { DeckCard } from './useWrappedDeck';
import { nextFrames, useWrappedCapture } from './useWrappedCapture';

/**
 * Kapanıştaki "Tümünü paylaş" (not paylaşılabilirse son görsel o): kartları sırayla ekran dışında çizip PNG'ye
 * çevirir, hepsini tek sistem sayfasına verir. Yazar kartı o anki anahtarla.
 */
export function useWrappedShareAll(deck: DeckCard[]) {
  const { ref, capture } = useWrappedCapture();
  const [target, setTarget] = useState<number | null>(null);

  const run = async () => {
    if (target !== null) return;
    const uris: string[] = [];
    try {
      for (let i = 0; i < deck.length; i += 1) {
        setTarget(i);
        // Not görseli metni ölçüp küçültür (useNoteFit): birkaç yerleşim turu bekler.
        await nextFrames(deck[i].id === 'note' ? 6 : 1);
        uris.push(await capture());
      }
      setTarget(null);
      if (await shareWrappedImages(uris)) trackWrappedShare('all', 'all');
    } catch (error) {
      logger.error('Wrapped kartları toplu paylaşılamadı', error);
      Alert.alert(i18n.t('wrapped.share.failedTitle'), i18n.t('wrapped.share.failedMessage'));
    } finally {
      setTarget(null);
    }
  };

  return {
    ref,
    run,
    card: target === null ? null : deck[target],
    progress: target === null ? null : { done: target + 1, total: deck.length },
  };
}
