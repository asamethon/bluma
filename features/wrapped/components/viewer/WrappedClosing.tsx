import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WrappedColors } from '../../theme';
import { CardStack } from '../content/CardStack';

/**
 * Kapanış: "Bu senin 2026'ndı." · Tümünü paylaş · Tekrar izle · Kapat.
 * Yeni gelen (0-1 hikâye): "Bu senin başlangıcındı." · Okumaya başla · Tekrar izle · Kapat;
 * 2 görselde "Tümünü paylaş" anlamsız olduğundan gizli.
 */
export function WrappedClosing({ count, newcomer, visited, colors, saving, onShareAll, onReplay, onStartReading, onClose }: {
  count: number;
  newcomer: boolean;
  /** Uğranan hikâye sayısı: yeni gelende 0 ve 1 farklı cümle alır. */
  visited: number;
  colors: [string, string, string];
  /** Tümünü paylaş sürerken kaçıncı görselde olduğu. */
  saving: { done: number; total: number } | null;
  onShareAll: () => void;
  onReplay: () => void;
  onStartReading: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      {/* Tasarım: içerik üst şeritten (+88) düğme bloğunun üstüne (alt +226) kadar ortalı. */}
      {/* Yeni gelende ipucu satırı yok: düğme bloğu 26pt kısa. */}
      <Animated.View entering={FadeIn.duration(320)} style={[styles.center, { top: insets.top + 88, bottom: insets.bottom + (newcomer ? 200 : 226) }]}>
        <CardStack colors={colors} width={64} />
        <Text style={styles.title}>{t(newcomer ? 'wrapped.closing.newTitle' : 'wrapped.closing.title')}</Text>
        <Text style={styles.sub}>
          {newcomer ? t(visited === 0 ? 'wrapped.closing.newSubNone' : 'wrapped.closing.newSubOne') : t('wrapped.closing.sub', { count })}
        </Text>
      </Animated.View>
      <View style={[styles.actions, { bottom: insets.bottom + 14 }]}>
        {newcomer ? (
          <Pressable onPress={onStartReading} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.primary, { opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="book-outline" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>{t('wrapped.closing.startReading')}</Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={onShareAll}
              disabled={!!saving}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, styles.primary, { opacity: saving ? 0.6 : pressed ? 0.8 : 1 }]}
            >
              <Ionicons name="arrow-down" size={20} color="#FFFFFF" />
              <Text style={styles.buttonText}>
                {saving ? t('wrapped.closing.saving', saving) : t('wrapped.closing.shareAll')}
              </Text>
            </Pressable>
            <Text style={styles.hint}>{t('wrapped.closing.shareAllHint', { count })}</Text>
          </>
        )}
        <Pressable onPress={onReplay} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.secondary, { opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="refresh" size={20} color="#FFFFFF" style={styles.ccw} />
          <Text style={styles.buttonText}>{t('wrapped.closing.replay')}</Text>
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" style={styles.textButton}>
          <Text style={styles.textButtonLabel}>{t('wrapped.closing.close')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: WrappedColors.night },
  center: { position: 'absolute', left: 28, right: 28, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 34, lineHeight: 44, color: '#FFFFFF', textAlign: 'center', marginTop: 28 },
  sub: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 23, color: 'rgba(255,255,255,0.72)', textAlign: 'center', marginTop: 12, maxWidth: 320 },
  actions: { position: 'absolute', left: 20, right: 20 },
  ccw: { transform: [{ scaleX: -1 }] },
  primary: { backgroundColor: WrappedColors.purple },
  button: { height: 52, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondary: { backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 16 },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22, color: '#FFFFFF' },
  hint: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.72)', textAlign: 'center', marginTop: 8 },
  textButton: { height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  textButtonLabel: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22, color: 'rgba(255,255,255,0.72)' },
});
