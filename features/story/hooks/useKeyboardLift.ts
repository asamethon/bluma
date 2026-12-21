import { Platform } from 'react-native';
import { useAnimatedKeyboard, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Input'un altındaki nefes payı (klavye kapalıyken güvenli alana eklenir). */
const BASE_PADDING = 12;

/**
 * Yazma alanını klavyenin tam üstüne taşır.
 *
 * Klavye olaylarına `withSpring` ile tepki vermek yerine `useAnimatedKeyboard`
 * ile klavyenin kendi ilerlemesini birebir takip eder: yay yok, gecikme yok,
 * dolayısıyla input açılırken aşağı yukarı zıplamaz.
 *
 * Kabuk ekranın en altına (güvenli alan boşluğu OLMADAN) mutlak konumlanmalı;
 * alt güvenli alan boşluğunu bu hook `pad` içinde verir, böylece klavye
 * yüksekliğiyle taşıma birebir eşleşir.
 *
 * - `lift`: kabuğun klavye yüksekliği kadar yükselmesi (yalnız iOS).
 * - `resize`: Android'de liste + yazma alanını saran kabuğun alt payı (margin:
 *           mutlak konumlu yazma alanı padding'i yok sayar).
 *           Uygulama edge-to-edge çalıştığı için `adjustResize` pencereyi artık
 *           küçültmüyor; klavye yazma alanını örtüyordu. Boşluk kabuğu klavye
 *           kadar daraltır: yazma alanı klavyeye yapışır, liste de üstünde
 *           kaydırılabilir kalır (iOS'ta 0; orada `lift` + liste iç boşluğu var).
 * - `resizeInset`: `resize` ile aynı, ama alt güvenli alanı zaten `Screen` (edges: bottom) veren
 *           kabuklar için: klavye o alanı da kapladığından pay `klavye - güvenli alan` olur
 *           (Akış oluşturma ve gönderi detayı; iOS'ta 0, orada KeyboardAvoidingView çalışır).
 * - `pad`:  kabuk içindeki alt boşluk: kapalıyken güvenli alan + nefes payı,
 *           klavye yükseldikçe güvenli alan payı kapanır (klavye zaten o alanı
 *           kaplar) ve input klavyeye yapışır.
 */
export function useKeyboardLift() {
  const { bottom } = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboard();

  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: Platform.OS === 'ios' ? -keyboard.height.value : 0 }],
  }));

  const pad = useAnimatedStyle(() => ({
    paddingBottom: Math.max(bottom + BASE_PADDING - keyboard.height.value, BASE_PADDING),
  }));

  const resize = useAnimatedStyle(() => ({
    marginBottom: Platform.OS === 'android' ? keyboard.height.value : 0,
  }));

  const resizeInset = useAnimatedStyle(() => ({
    marginBottom: Platform.OS === 'android' ? Math.max(keyboard.height.value - bottom, 0) : 0,
  }));

  return { lift, pad, resize, resizeInset };
}
