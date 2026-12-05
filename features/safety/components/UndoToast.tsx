import { Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toastHidden } from '@/store/slices/safetySlice';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToastTimer } from '../hooks/useToastTimer';
import { safetyActions } from '../services/safetyActions';

/** Sekme çubuğunun üstü. */
const TAB_BAR_CLEARANCE = 62;

/**
 * "Geri al" toast'ı (koyu kapsül, 5 sn). Durum global; bileşen menüyü kullanan
 * her ekranın kökünde durur. Kök düzende olamaz: iOS'ta native ekran yığını
 * sonraki kardeşlerin üstüne çizilir ve toast görünmez kalır.
 */
export function UndoToast({ clearance = TAB_BAR_CLEARANCE }: { clearance?: number }) {
  const toast = useAppSelector(s => s.safety.toast);
  const dispatch = useAppDispatch();
  const { colors, scheme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  useToastTimer(toast?.id);
  if (!toast) return null;
  const dark = scheme === 'dark';
  const undo = () => {
    dispatch(toastHidden(toast.id));
    if (toast.undo) void safetyActions.unmute(toast.undo);
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + clearance }]}>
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
    </View>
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
