import type { RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import type { DeckCard } from '../../hooks/useWrappedDeck';
import { SHARE_IMAGE, WrappedShareImage } from './WrappedShareImage';

/** Dışa aktarım kaynağı: görselin tam hâli ekran dışında çizilir, view-shot onu çeker. */
export function ShareCaptureHost({ captureRef, card, username, hideAuthor }: {
  captureRef: RefObject<View | null>;
  card: DeckCard;
  username: string;
  hideAuthor: boolean;
}) {
  return (
    <View style={styles.host} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View ref={captureRef} collapsable={false}>
        <WrappedShareImage model={card.shareModel} note={card.note} theme={card.theme} username={username} hideAuthor={hideAuthor && card.id === 'author'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', top: 0, left: -SHARE_IMAGE.width * 3 },
});
