import { Radius, useTheme } from '@/constants/theme';
import { useState, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import ViewShot, { type ViewShotRef } from 'react-native-view-shot';
import type { CardFormat, CardSpec } from '../types';
import { ShareCardView } from './ShareCardView';

// Dışa aktarım kaynağı bu genişlikte çizilir: captureRef 1080 piksele çıkarır,
// 2x/3x ekranda büyütme olmaz (bkz. eski BookLaunchScreen).
const EXPORT_WIDTH = 540;

type Props = { spec: CardSpec; format: CardFormat; cardRef: RefObject<ViewShotRef | null>; maxWidthRatio?: number };

/**
 * Önizleme + ekran dışı dışa aktarım kopyası. Önizleme, eldeki yüksekliğe
 * sığacak en büyük genişlikte çizilir (aksiyonlar altta sabit kalır).
 */
export function CardStage({ spec, format, cardRef, maxWidthRatio = 0.72 }: Props) {
  const { colors } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const aspect = format === 'post' && spec.kind === 'launch' ? 4 / 5 : 9 / 16;
  const width = Math.min(box.width * maxWidthRatio, box.height * aspect);

  return (
    <View style={styles.root} onLayout={event => setBox(event.nativeEvent.layout)}>
      {width > 0 ? (
        <View style={[styles.frame, { width, borderColor: colors.border }]}>
          <ShareCardView spec={spec} format={format} />
        </View>
      ) : null}
      <View style={styles.captureHost} pointerEvents="none">
        <ViewShot ref={cardRef} style={styles.capture}>
          <ShareCardView spec={spec} format={format} />
        </ViewShot>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  captureHost: { position: 'absolute', top: 0, left: -EXPORT_WIDTH * 2 },
  capture: { width: EXPORT_WIDTH },
});
