import i18n from '@/i18n';
import { useAppSelector } from '@/store/hooks';
import { buildProfileShareUrl } from '@/utils/deepLinks';
import { logger } from '@/utils/logger';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { shareWrappedImage, type WrappedShareTarget } from '../services/shareWrapped';
import { trackWrappedShare } from '../services/wrappedEvents';
import { shareLink } from '../utils/noteShare';
import type { DeckCard } from './useWrappedDeck';
import { useWrappedCapture } from './useWrappedCapture';

const TOAST_MS = 2500;

/**
 * Paylaş alt sayfasının işi: görseli çek, hedefe gönder, panoya kopyalandı
 * bilgisini göster. Not kartında bağlantı nottaki bağış bağlantısıdır
 * (utils/noteShare); bildirim ve paylaşım metni de ona göre değişir.
 */
export function useWrappedCardShare() {
  const userId = useAppSelector(s => s.auth.user?.id);
  const { ref, capture } = useWrappedCapture();
  const [busy, setBusy] = useState<WrappedShareTarget | null>(null);
  const [toast, setToast] = useState<'note' | 'bluma' | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const share = async (target: WrappedShareTarget, card: DeckCard) => {
    if (busy || !userId) return;
    setBusy(target);
    const link = shareLink(card, buildProfileShareUrl(userId));
    if (target === 'instagram') {
      // Bağlantı panoya yazılmadan önce söylenir: kullanıcı Instagram'a geçmeden görür.
      setToast(link.kind);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
    }
    try {
      const uri = await capture();
      const message = i18n.t(link.kind === 'note' ? 'wrapped.share.noteMessage' : 'wrapped.share.message', { url: link.url });
      // Not paylaşımı `card: 'note'` ile ayrı sayılır; açılış/bitirme olayları notu saymaz.
      if (await shareWrappedImage(target, uri, link.url, message)) trackWrappedShare(card.id, target);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/cancel|dismiss/i.test(message)) {
        logger.error('Wrapped kartı paylaşılamadı', error);
        Alert.alert(i18n.t('wrapped.share.failedTitle'), i18n.t('wrapped.share.failedMessage'));
      }
    } finally {
      setBusy(null);
    }
  };

  return { ref, share, busy, toast };
}
