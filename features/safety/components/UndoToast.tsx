import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toastHidden } from '@/store/slices/safetySlice';
import { useSegments } from 'expo-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import { useToastTimer } from '../hooks/useToastTimer';
import { safetyActions } from '../services/safetyActions';

/**
 * Alttan boşluk, ekrana göre: sekmelerde çubuğun üstü, alt düğmeli sayfalarda
 * düğmenin üstü (Teoriler "Teorini paylaş", detay yanıt çubuğu), diğerlerinde kenar.
 */
function clearanceFor(segments: string[]) {
  if (segments[0] === '(tabs)') return 62;
  if (segments.includes('theories')) return 80;
  if (segments[0] === 'post') return 72;
  return 16;
}

/** iOS'ta native ekran yığını kök kardeşlerin üstüne çizilir: toast ayrı pencere katmanında durur. */
const Layer = Platform.OS === 'ios' ? FullWindowOverlay : Fragment;

/** "Geri al" toast'ı (koyu kapsül, 5 sn). Tek ve global: kök düzende, her ekranın üstünde. */
export function UndoToast() {
  const toast = useAppSelector(s => s.safety.toast);
  const clearance = clearanceFor(useSegments());
  const dispatch = useAppDispatch();
  const { colors, scheme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  useToastTimer(toast?.id);
  const dark = scheme === 'dark';
  const undo = () => {
    if (!toast) return;
    dispatch(toastHidden(toast.id));
    if (toast.undo) void safetyActions.unmute(toast.undo);
  };

  return (
    <Layer>
      <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + clearance }]}>
        {toast ? (
          <Animated.View
            key={toast.id}
            entering={FadeInDown.duration(180)}
            exiting={FadeOutDown.duration(160)}
            accessibilityLiveRegion="polite"
            style={[styles.toast, { backgroundColor: dark ? colors.surfaceVariant : colors.text }]}
          >
            <Text variant="bodyStrong" color={dark ? colors.text : colors.background} style={styles.message}>{toast.message}</Text>
            {toast.undo ? (
              <Pressable onPress={undo} hitSlop={10} accessibilityRole="button">
                <Text variant="bodyStrong" color={colors.primaryLight}>{t('safety.toast.undo')}</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
    </Layer>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.screenX, right: Spacing.screenX },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg, paddingVertical: 14,
  },
  message: { flex: 1 },
});
