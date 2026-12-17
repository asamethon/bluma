import { BloomMark } from '@/components/ui';
import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WrappedTheme } from '../../theme';

type SegmentState = 'full' | 'empty' | 'active';

function Segment({ state, progress, theme }: { state: SegmentState; progress: SharedValue<number>; theme: WrappedTheme }) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'active' ? progress.value : state === 'full' ? 1 : 0) * 100}%`,
  }));
  return (
    <View style={[styles.segment, { backgroundColor: theme.track }]}>
      <Animated.View style={[styles.fill, { backgroundColor: theme.ink }, fill]} />
    </View>
  );
}

/** Üst şerit: kart sayısı kadar parça + "Bluma 2026" + müzik + kapat. */
export function WrappedChrome({ count, index, progress, autoAdvance, theme, onClose, showProgress = true, muted, onToggleMuted }: {
  count: number;
  index: number;
  progress?: SharedValue<number>;
  autoAdvance: boolean;
  theme: WrappedTheme;
  onClose: () => void;
  showProgress?: boolean;
  /** Müzik düğmesi yalnız görüntüleyicide (yükleniyor ekranında müzik yok). */
  muted?: boolean;
  onToggleMuted?: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top }]} pointerEvents="box-none">
      <View
        style={styles.progress}
        accessibilityLabel={showProgress ? t('wrapped.viewer.progress', { current: Math.min(index + 1, count), total: count }) : undefined}
      >
        {showProgress && progress && Array.from({ length: count }, (_, i) => (
          <Segment
            key={i}
            theme={theme}
            progress={progress}
            // Elle ilerlemede (≤3 kart, hareketi azalt) etkin parça dolu görünür.
            state={i < index ? 'full' : i > index ? 'empty' : autoAdvance ? 'active' : 'full'}
          />
        ))}
      </View>
      <View style={styles.header}>
        <View style={styles.brand}>
          <BloomMark size={22} color={theme.petal} coreColor={theme.core} />
          <Text style={[styles.brandText, { color: theme.ink }]}>{t('wrapped.viewer.brand')}</Text>
        </View>
        <View style={styles.actions}>
          {onToggleMuted ? (
            <Pressable
              onPress={onToggleMuted}
              accessibilityRole="button"
              accessibilityLabel={t(muted ? 'wrapped.viewer.musicOn' : 'wrapped.viewer.musicOff')}
              style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name={muted ? 'volume-mute-outline' : 'volume-high-outline'} size={20} color={theme.ink} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('wrapped.viewer.close')}
            hitSlop={8}
            style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="close" size={22} color={theme.ink} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: 16, height: 3 },
  segment: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 10, height: 44, marginTop: 13 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, lineHeight: 20 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(127,127,127,0.18)', alignItems: 'center', justifyContent: 'center' },
});
