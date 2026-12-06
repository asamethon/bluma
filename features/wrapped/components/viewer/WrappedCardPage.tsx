import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WrappedTheme } from '../../theme';
import type { CardModel } from '../../utils/cardModel';
import { WrappedContent } from '../content/WrappedContent';

/** Kart girişi: opaklık + 12pt kayma, 320 ms (hareketi azalt: yalnız opaklık, 150 ms). */
const slideIn = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 12 }] },
    animations: { opacity: withTiming(1, { duration: 320 }), transform: [{ translateY: withTiming(0, { duration: 320 }) }] },
  };
};

/** Tasarım çerçevesi 440pt; daha dar ekranlarda içerik orantılı küçülür. */
export const contentScale = (width: number) => Math.min(1, width / 440);

export function WrappedCardPage({ model, theme, reduceMotion, countUp, paused, onBack, onNext, onHold, onShare }: {
  model: CardModel;
  theme: WrappedTheme;
  reduceMotion: boolean;
  /** Tasarım: hareketi azalt açıksa ya da ≤3 kartta sayı sayma yok (= otomatik ilerleme). */
  countUp: boolean;
  paused: boolean;
  onBack: () => void;
  onNext: () => void;
  onHold: (reason: 'press' | 'pill', on: boolean) => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const s = contentScale(width);

  return (
    <View style={[styles.page, { backgroundColor: theme.bg }]}>
      <Animated.View
        entering={reduceMotion ? FadeIn.duration(150) : slideIn}
        style={[styles.content, { top: insets.top + 88, bottom: insets.bottom + 90, paddingHorizontal: 28 * s }]}
      >
        <WrappedContent model={model} theme={theme} s={s} countUp={countUp} />
      </Animated.View>

      {/* Sol %30 geri, sağ %70 ileri; basılı tutunca duraklar. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={() => onHold('press', true)}
        onPressOut={() => { onHold('press', false); onHold('pill', false); }}
        delayLongPress={250}
        onLongPress={() => onHold('pill', true)}
        onPress={event => (event.nativeEvent.locationX < width * 0.3 ? onBack() : onNext())}
        accessibilityRole="adjustable"
        accessibilityActions={[{ name: 'increment', label: t('wrapped.viewer.next') }, { name: 'decrement', label: t('wrapped.viewer.back') }]}
        onAccessibilityAction={event => (event.nativeEvent.actionName === 'increment' ? onNext() : onBack())}
      />

      {paused ? (
        <View style={[styles.pausedPill, { top: insets.top + 68 }]} pointerEvents="none">
          <Ionicons name="pause" size={12} color="#FFFFFF" />
          <Text style={styles.pausedText}>{t('wrapped.viewer.paused')}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={onShare}
        accessibilityRole="button"
        style={({ pressed }) => [styles.share, { bottom: insets.bottom + 14, backgroundColor: theme.button, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="share-outline" size={20} color={theme.buttonInk} />
        <Text style={[styles.shareText, { color: theme.buttonInk }]}>{t('wrapped.viewer.share')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { position: 'absolute', left: 0, right: 0, justifyContent: 'center' },
  pausedPill: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(18,17,22,0.85)', zIndex: 3,
  },
  pausedText: { fontFamily: Fonts.sansSemiBold, fontSize: 13, lineHeight: 18, color: '#FFFFFF' },
  share: {
    position: 'absolute', left: 20, right: 20, height: 52, borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 3,
  },
  shareText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22 },
});
