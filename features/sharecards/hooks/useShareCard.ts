import i18n from '@/i18n';
import { logger } from '@/utils/logger';
import { Image } from 'expo-image';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { ViewShotRef } from 'react-native-view-shot';
import { CARD_PALETTES } from '../palette';
import { captureCard } from '../services/captureCard';
import { saveCard } from '../services/saveCard';
import { shareCard } from '../services/shareCard';
import { trackShareCard } from '../services/shareEvents';
import type { CardFormat, CardSpec, ShareTarget } from '../types';
import { cardBackground, cardLink } from '../utils/cardSpec';

export type CardAction = ShareTarget | 'save';

const nextFrames = () => new Promise<void>(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

function coverOf(spec: CardSpec): string | undefined {
  return 'story' in spec ? spec.story?.coverImage : undefined;
}

function shareText(spec: CardSpec, url: string) {
  if (spec.kind === 'launch') {
    return { message: i18n.t('launch.shareMessage', { title: spec.story.title, url }), title: `${spec.story.title} • Bluma` };
  }
  return { message: i18n.t('shareCards.shareMessage', { url }), title: 'Bluma' };
}

/**
 * Paylaşım/kutlama ekranının durumu: ekran dışı kartın referansı, biçim
 * (lansmanda Story · Gönderi), Instagram/Mesaj paylaşımı ve Kaydet.
 */
export function useShareCard(spec: CardSpec | null) {
  const cardRef = useRef<ViewShotRef>(null);
  const [format, setFormat] = useState<CardFormat>('story');
  const [busy, setBusy] = useState<CardAction | null>(null);

  const run = useCallback(async (action: CardAction) => {
    if (!spec || !cardRef.current || busy) return;
    const selected: CardFormat = spec.kind !== 'launch' || action === 'instagramStory'
      ? 'story'
      : action === 'instagramPost' ? 'post' : format;
    setFormat(selected);
    setBusy(action);
    try {
      // Kapak önbellekte olsun; biçim değiştiyse ekran dışı kart yeniden çizilsin.
      const cover = coverOf(spec);
      if (cover) await Image.prefetch(cover).catch(() => false);
      await nextFrames();
      const imageUri = await captureCard(cardRef, selected);
      if (action === 'save') {
        if (await saveCard(imageUri) === 'saved') {
          trackShareCard(spec.kind, action);
          Alert.alert(i18n.t('shareCards.saved'));
        }
        return;
      }
      const url = cardLink(spec);
      const palette = CARD_PALETTES[cardBackground(spec)];
      await shareCard({ target: action, imageUri, url, ...shareText(spec, url), backdrop: { top: palette.bg, bottom: palette.bg } });
      trackShareCard(spec.kind, action);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/cancel|dismiss/i.test(message)) {
        logger.error('Kart paylaşılamadı', error);
        Alert.alert(i18n.t('launch.shareFailedTitle'), i18n.t('launch.shareFailedMessage'));
      }
    } finally {
      setBusy(null);
    }
  }, [busy, format, spec]);

  return { cardRef, format, setFormat, busy, run };
}
