import Animated, { FadeIn } from 'react-native-reanimated';
import type { WrappedTheme } from '../../theme';
import type { WrappedClosingNote } from '../../types';
import { Eyebrow, Title } from './parts';

/** Kısa notta ana metin büyük; uzun notta (400'e kadar) ekrana sığacak boyda. */
const bodySize = (body: string) => (body.length <= 160 ? 26 : body.length <= 280 ? 22 : 19);

/**
 * Kapanış notu: config'den gelen metin, ortalı ve sade. Sayı, konfeti, görsel
 * yok; yalnız tek bir yumuşak beliriş (hareketi azalt açıkken o da yok).
 */
export function ClosingNoteContent({ note, theme, s, enter }: {
  note: WrappedClosingNote;
  theme: WrappedTheme;
  s: number;
  enter: boolean;
}) {
  const common = { theme, s, center: true };
  return (
    <Animated.View entering={enter ? FadeIn.duration(480) : undefined} style={{ gap: 18 * s }}>
      {note.title ? <Eyebrow {...common} text={note.title} /> : null}
      <Title {...common} text={note.body} size={bodySize(note.body)} />
    </Animated.View>
  );
}
