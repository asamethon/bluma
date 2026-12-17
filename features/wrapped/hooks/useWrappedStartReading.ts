import { requestShelfJump } from '@/features/home/services/shelfJump';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { trackWrappedStartReading } from '../services/wrappedEvents';

/**
 * Yeni gelenin kapanışındaki "Okumaya başla": ölç, ana sayfaya "öneri rafına
 * in" isteği bırak, Wrapped'i kapatıp HER DURUMDA Ana Sayfa sekmesine geç.
 * Push'tan başka sekmedeyken açıldıysa geri dönmek o sekmeye götürürdü;
 * `dismissTo('/')` yığını kapatır ve sekme gezgininde ana sayfayı seçer.
 * İstek, ana sayfa listesi hazır olunca uygulanır (bkz. useShelfJump).
 */
export function useWrappedStartReading(cards: number, newcomer: boolean, measure: boolean) {
  const router = useRouter();
  return () => {
    if (measure) trackWrappedStartReading({ cards, newcomer });
    requestShelfJump();
    router.dismissTo('/');
  };
}
