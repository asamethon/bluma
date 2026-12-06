import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { WrappedColors } from '../../theme';

/** "Bağlantı panoya kopyalandı": 2,5 sn görünür (UndoToast dili). */
export function WrappedCopyToast({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  if (!visible) return null;
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.toast} accessibilityLiveRegion="polite">
      <View style={styles.check}>
        <Ionicons name="checkmark" size={15} color={WrappedColors.black} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>{t('wrapped.share.copiedTitle')}</Text>
        <Text style={styles.sub}>{t('wrapped.share.copiedSub')}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18, maxWidth: 380,
    borderRadius: 12, backgroundColor: WrappedColors.night,
  },
  check: { width: 24, height: 24, borderRadius: 12, backgroundColor: WrappedColors.honey, alignItems: 'center', justifyContent: 'center' },
  texts: { flexShrink: 1 },
  title: { fontFamily: Fonts.sansSemiBold, fontSize: 14, lineHeight: 20, color: '#FFFFFF' },
  sub: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.72)' },
});
