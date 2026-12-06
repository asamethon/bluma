import i18n from '@/i18n';
import { useAppSelector } from '@/store/hooks';
import { buildProfileShareUrl } from '@/utils/deepLinks';
import { logger } from '@/utils/logger';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { shareWrappedImage, type WrappedShareTarget } from '../services/shareWrapped';
import { trackWrappedShare } from '../services/wrappedEvents';
import type { WrappedCardId } from '../types';
import { useWrappedCapture } from './useWrappedCapture';

const TOAST_MS = 2500;

/** Paylaş alt sayfasının işi: görseli çek, hedefe gönder, panoya kopyalandı bilgisini göster. */
export function useWrappedCardShare() {
  const userId = useAppSelector(s => s.auth.user?.id);
  const { ref, capture } = useWrappedCapture();
  const [busy, setBusy] = useState<WrappedShareTarget | null>(null);
  const [toast, setToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const share = async (target: WrappedShareTarget, card: WrappedCardId) => {
    if (busy || !userId) return;
    setBusy(target);
    if (target === 'instagram') {
      // Bağlantı panoya yazılmadan önce söylenir: kullanıcı Instagram'a geçmeden görür.
      setToast(true);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(false), TOAST_MS);
    }
    try {
      const uri = await capture();
      if (await shareWrappedImage(target, uri, buildProfileShareUrl(userId))) trackWrappedShare(card, target);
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
