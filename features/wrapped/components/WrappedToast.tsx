import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { WrappedColors } from '../theme';

/** Wrapped'ın kısa bilgi notu: gece zemin, bal rengi ikon dairesi, başlık + isteğe bağlı alt satır. */
export function WrappedToast({ icon, title, sub, style }: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={[styles.toast, style]} accessibilityLiveRegion="polite">
      <View style={styles.icon}>
        <Ionicons name={icon} size={15} color={WrappedColors.black} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18, maxWidth: 380,
    borderRadius: 12, backgroundColor: WrappedColors.night,
  },
  icon: { width: 24, height: 24, borderRadius: 12, backgroundColor: WrappedColors.honey, alignItems: 'center', justifyContent: 'center' },
  texts: { flexShrink: 1 },
  title: { fontFamily: Fonts.sansSemiBold, fontSize: 14, lineHeight: 20, color: '#FFFFFF' },
  sub: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.72)' },
});
