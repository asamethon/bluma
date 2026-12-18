import { useKeyboardLift } from '@/features/story/hooks/useKeyboardLift';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMessageActions } from '../hooks/useMessageActions';
import type { RoomView } from '../types';
import { MessageList } from './MessageList';
import { MessageReportSheet } from './MessageReportSheet';
import { RoomClosedBanner } from './RoomClosedBanner';
import { RoomComposer } from './RoomComposer';
import { RoomPresence } from './RoomPresence';

type Props = { view: RoomView; onComments: () => void };

/**
 * Açık ya da kapalı odanın gövdesi. Açıkken künye + liste + yazma alanı;
 * klavye açılınca gövde birlikte yükselir (en yeni mesajlar alanın üstünde
 * kalır, başlık sabit). Kapalıyken salt okunur liste ve yorumlara giden kart.
 */
export function RoomBody({ view, onComments }: Props) {
  const keyboard = useKeyboardLift();
  const { bottom } = useSafeAreaInsets();
  const open = view.state === 'open';
  const actions = useMessageActions(view.chapterId, view.isAuthor, open);

  return (
    // Kaldırma stili hep bağlı: koşullu bırakılırsa Reanimated son transform'u tutar (oda klavye
    // açıkken kapanınca gövde yukarıda takılı kalıyordu). Yazma alanı gidince klavye kapanır, pay 0'a iner.
    // Android'de edge-to-edge yüzünden pencere klavyeyle küçülmez: `resize` gövdeyi klavye kadar daraltır.
    <Animated.View style={[styles.root, keyboard.lift, keyboard.resize]}>
      {open ? <RoomPresence view={view} /> : <RoomClosedBanner view={view} onComments={onComments} />}
      <MessageList chapterId={view.chapterId} onMore={actions.onMore} />
      {open ? (
        <RoomComposer chapterId={view.chapterId} isAuthor={view.isAuthor} notice={view.moveNoticeKey} />
      ) : <View style={{ height: bottom }} />}
      <MessageReportSheet chapterId={view.chapterId} message={actions.reporting} onClose={actions.closeReport} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
