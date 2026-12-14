import { StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useNoteFit } from '../../../hooks/useNoteFit';
import type { WrappedTheme } from '../../../theme';
import type { WrappedClosingNote } from '../../../types';
import { isCompactNote, isHeadlineNote } from '../../../utils/closingNote';
import { NOTE_REGIONS, NOTE_TIMELINE_MS, SHARE_NOTE_FRAME as frame } from './frame';
import { KiteArt } from './KiteArt';
import { NoteText } from './NoteText';
import { TatreezArt } from './TatreezArt';
import { WatermelonArt } from './WatermelonArt';

/** Görselin metin kenar boşluğu: diğer paylaşım görselleriyle aynı (42). */
const SIDE = 42;

/**
 * Not kartının paylaşım görseli içeriği (WrappedShareImage içinde): seçili
 * yönün çizimi son hâliyle (animasyonsuz) + başlık ve gövde. Düğme ve
 * "Sistem tarayıcısında açılır" notu görselde yok. Uzun metin kartta olduğu
 * gibi ölçülüp küçültülür (useNoteFit).
 */
export function NoteShareContent({ note, theme }: { note: WrappedClosingNote; theme: WrappedTheme }) {
  const time = useSharedValue(NOTE_TIMELINE_MS);
  const { fit, onRegionLayout, onContentLayout } = useNoteFit();
  // Düğmesiz metin: düzen eşiği de düğme yokmuş gibi hesaplanır.
  const text = { ...note, cta: null };
  const compact = isCompactNote(text);
  const region = NOTE_REGIONS[note.style][compact ? 'compact' : 'full'];
  const art = {
    tatreez: <TatreezArt frame={frame} time={time} still />,
    karpuz: <WatermelonArt frame={frame} compact={compact} time={time} />,
    ucurtma: <KiteArt frame={frame} compact={compact} time={time} />,
  }[note.style];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {art}
      <View
        onLayout={onRegionLayout}
        style={[styles.region, {
          top: frame.top(region.top), bottom: frame.bottom(region.bottom),
          justifyContent: region.center ? 'center' : 'flex-start',
        }]}
      >
        <NoteText
          note={text} theme={theme} s={frame.sw} fit={fit} compact={compact}
          headline={isHeadlineNote(text)} time={time} onLayout={onContentLayout}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  region: { position: 'absolute', left: SIDE, right: SIDE },
});
