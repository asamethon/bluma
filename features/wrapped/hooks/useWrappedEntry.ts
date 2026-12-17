import { useAppSelector } from '@/store/hooks';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loadWrappedConfig, WRAPPED_YEAR } from '../services/wrappedService';
import { isHomeEntryVisible, isWrappedVisible, parseWrappedConfig } from '../utils/visibility';
import { useWrapped } from './useWrapped';

/** "×" ile kapatılan kart bu sezon (cihaz başına) bir daha gösterilmez. */
const HIDDEN_KEY = `wrapped-entry-hidden-${WRAPPED_YEAR}`;
/** "Profil'inde bulabilirsin" notunun ekranda kaldığı süre. */
const HINT_MS = 3000;

/**
 * Ana sayfa giriş kartının durumu. Üye: özeti hazırsa görünür, dokununca
 * görüntüleyiciye gider. Misafir: config/wrapped penceresi içinde görünür
 * (okunamazsa varsayılan pencere), dokununca giriş kapısı açılır.
 */
export function useWrappedEntry() {
  const router = useRouter();
  const { i18n } = useTranslation();
  const isGuest = useAppSelector(s => s.auth.isGuest);
  const storedWindow = useAppSelector(s => s.wrapped.window);
  const wrapped = useWrapped();
  // null = yerel karar henüz okunmadı; kart o sırada çizilmez (bir an görünüp kaybolmasın).
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [gate, setGate] = useState(false);
  // "×"tan sonra kartın yerinde kısa not: Wrapped Profil'de duruyor.
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const lifecycle = { cancelled: false };
    void AsyncStorage.getItem(HIDDEN_KEY)
      .catch(() => null)
      .then(value => {
        if (!lifecycle.cancelled) setHidden(value === '1');
      });
    return () => { lifecycle.cancelled = true; };
  }, []);

  useEffect(() => {
    if (isGuest) void loadWrappedConfig();
  }, [isGuest]);

  const guestWindow = isGuest && isWrappedVisible(storedWindow ?? parseWrappedConfig(null), Date.now(), i18n.language);
  const visible = isHomeEntryVisible({ hidden, guest: isGuest, guestWindowOpen: guestWindow, memberVisible: wrapped.visible });

  return {
    visible,
    /** Görünürlük kararı kesinleşti (yerel kayıt okundu, üyede özet yüklendi ya da hata). */
    settled: hidden !== null && (isGuest || !wrapped.uid || wrapped.status === 'ready' || wrapped.status === 'error'),
    /** Üye "×"a bastıktan sonra HINT_MS boyunca true (misafirin Profil girişi yok). */
    hint,
    guest: isGuest,
    count: wrapped.plan?.cards.length ?? 0,
    /** 0-1 hikâye: "uğradığın her hikâye" demek dürüst olmaz. */
    newcomer: wrapped.plan?.newcomer ?? false,
    gate,
    open: () => (isGuest ? setGate(true) : router.push('/wrapped')),
    closeGate: () => setGate(false),
    hide: () => {
      // Optimistic: kart anında kaybolur, kayıt arka planda.
      setHidden(true);
      void AsyncStorage.setItem(HIDDEN_KEY, '1').catch(() => undefined);
      if (!isGuest) {
        setHint(true);
        setTimeout(() => setHint(false), HINT_MS);
      }
    },
  };
}
