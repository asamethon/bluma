import { StyleSheet, View } from 'react-native';
import { useNoteFit } from '../../../hooks/useNoteFit';
import { useNoteTimeline } from '../../../hooks/useNoteTimeline';
import type { WrappedTheme } from '../../../theme';
import type { WrappedClosingNote, WrappedNoteStyle } from '../../../types';
import { isCompactNote, isHeadlineNote } from '../../../utils/closingNote';
import { useNoteFrame } from './frame';
import { KiteArt } from './KiteArt';
import { NoteText } from './NoteText';
import { TatreezArt } from './TatreezArt';
import { WatermelonArt } from './WatermelonArt';

/**
 * Metin alanı, tasarım çerçevesinde (üstten y, alttan uzaklık). Tam metinde
 * kalan alanda ortalı; en uzun düzende çizim küçülür, metin yukarıdan başlar
 * (Tatreez'de bantlar sabit, metin yine ortalı).
 */
const REGIONS: Record<WrappedNoteStyle, { full: Region; compact: Region }> = {
  tatreez: { full: { top: 270, bottom: 180, center: true }, compact: { top: 270, bottom: 180, center: true } },
  karpuz: { full: { top: 384, bottom: 72, center: true }, compact: { top: 296, bottom: 72, center: false } },
  ucurtma: { full: { top: 556, bottom: 60, center: true }, compact: { top: 416, bottom: 60, center: false } },
};
interface Region { top: number; bottom: number; center: boolean }

/**
 * Dayanışma kartı (design-refs/wrapped-dayanisma): yöne göre çizim + ortak metin.
 * Dokunma katmanının ÜSTÜNDE durur; yalnız düğme dokunuş alır (box-none).
 */
export function ClosingNoteCard({ note, theme, reduceMotion }: { note: WrappedClosingNote; theme: WrappedTheme; reduceMotion: boolean }) {
  const frame = useNoteFrame();
  const { time, start } = useNoteTimeline(reduceMotion);
  const { fit, onRegionLayout, onContentLayout } = useNoteFit();
  const compact = isCompactNote(note);
  const headline = isHeadlineNote(note);
  const region = REGIONS[note.style][compact ? 'compact' : 'full'];
  const art = {
    tatreez: <TatreezArt frame={frame} time={time} />,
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
          top: frame.top(region.top), bottom: frame.bottom(region.bottom), left: 28 * frame.sw, right: 28 * frame.sw,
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
