import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { NOTE_TIMELINE_MS } from '../components/content/closingNote/frame';

/**
 * Kapanış notunun tek zaman çizelgesi (ms). Bütün parçalar bu değerden türer;
 * hücre ya da parça başına ayrı zamanlayıcı yok. "Hareketi azalt" açıkken değer
 * baştan sonda başlar: son hâl doğrudan görünür. Başlatma, kartın ilk
 * yerleşiminde (onLayout) olay işleyicisinden yapılır; effect gerekmez.
 */
export function useNoteTimeline(reduceMotion: boolean) {
  const time = useSharedValue(reduceMotion ? NOTE_TIMELINE_MS : 0);
  const start = () => {
    if (time.value !== 0) return;
    time.value = withTiming(NOTE_TIMELINE_MS, { duration: NOTE_TIMELINE_MS, easing: Easing.linear });
  };
  return { time, start };
}
