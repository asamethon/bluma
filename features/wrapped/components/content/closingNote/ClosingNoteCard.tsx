import { StyleSheet, View } from 'react-native';
import { useNoteFit } from '../../../hooks/useNoteFit';
import { useNoteTimeline } from '../../../hooks/useNoteTimeline';
import type { WrappedTheme } from '../../../theme';
import type { WrappedClosingNote } from '../../../types';
import { isCompactNote, isHeadlineNote } from '../../../utils/closingNote';
import { DESIGN, NOTE_REGIONS, useNoteFrame } from './frame';
import { KiteArt } from './KiteArt';
import { NoteText } from './NoteText';
import { TatreezArt } from './TatreezArt';
import { WatermelonArt } from './WatermelonArt';

/** Karttaki Paylaş düğmesinin kapladığı alt alan: 14 pay + 52 düğme + 12 boşluk. */
const SHARE_BUTTON_SPACE = 14 + 52 + 12;

/**
 * Dayanışma kartı (design-refs/wrapped-dayanisma): yöne göre çizim + ortak metin.
 * Dokunma katmanının ÜSTÜNDE durur; yalnız düğme dokunuş alır (box-none).
 * Not paylaşılabilirse altta Paylaş düğmesi var: metin (ve Tatreez'in alt bandı) onun üstünde kalır.
 */
export function ClosingNoteCard({ note, theme, reduceMotion }: { note: WrappedClosingNote; theme: WrappedTheme; reduceMotion: boolean }) {
  const frame = useNoteFrame();
  const { time, start } = useNoteTimeline(reduceMotion);
  const { fit, onRegionLayout, onContentLayout } = useNoteFit();
  const compact = isCompactNote(note);
  const headline = isHeadlineNote(note);
  const region = NOTE_REGIONS[note.style][compact ? 'compact' : 'full'];
  const reserve = note.shareable ? frame.bottom(DESIGN.homeBottom) + SHARE_BUTTON_SPACE : 0;
  const lift = note.style === 'tatreez' ? Math.max(0, reserve - frame.bottom(52)) : 0;
  const regionBottom = Math.max(frame.bottom(region.bottom) + lift, reserve);
  const art = {
    tatreez: <TatreezArt frame={frame} time={time} lift={lift} />,
    karpuz: <WatermelonArt frame={frame} compact={compact} time={time} />,
    ucurtma: <KiteArt frame={frame} compact={compact} time={time} />,
  }[note.style];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={start}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {art}
      </View>
      <View
        pointerEvents="box-none"
        onLayout={onRegionLayout}
        style={[styles.region, {
          top: frame.top(region.top), bottom: regionBottom, left: 28 * frame.sw, right: 28 * frame.sw,
          justifyContent: region.center ? 'center' : 'flex-start',
        }]}
      >
        <NoteText note={note} theme={theme} s={frame.sw} fit={fit} compact={compact} headline={headline} time={time} onLayout={onContentLayout} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  region: { position: 'absolute' },
});
