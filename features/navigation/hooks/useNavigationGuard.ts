import { useNavigationContainerRef } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';
import { bindNavigationRef, currentStack, safeBack } from '../services/appRouter';
import { decideBack } from '../services/navDecision';

/**
 * Kök düzende bir kez çağrılır: güvenli router'a gezgin durumunu okuyacağı
 * referansı bağlar ve Android donanım geri tuşunu aynı kurala sokar.
 *
 * Geri tuşu yalnız önceki sayfa şimdikiyle AYNIYSA yakalanır (birden çok
 * kayıt atlanır); diğer her durumda React Navigation'ın kendi işleyişi sürer.
 */
export function useNavigationGuard() {
  const ref = useNavigationContainerRef();
  bindNavigationRef(ref);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const decision = decideBack(currentStack(), true);
      if (decision.kind !== 'pop' || decision.count === 1) return false;
      safeBack();
      return true;
    });
    return () => sub.remove();
  }, []);
}
