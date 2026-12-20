/** Metro tarafından derlemeye gömülür; native proje eşleşmesi başlangıçta doğrulanır. */
export const isLocalFirebase = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === '1';

/**
 * YALNIZ geliştirme: `EXPO_PUBLIC_DEV_PUSH_SIMULATOR=1` ile başlatılan Metro'da
 * simülatör ve yerel emülatör bildirim izni için gerçek cihaz gibi davranır
 * (izin okunur, sistem penceresi açılır, token denenir). Üretimde `__DEV__`
 * false olduğundan değişken verilse de etkisizdir.
 */
export const simulatesPushDevice = __DEV__ && process.env.EXPO_PUBLIC_DEV_PUSH_SIMULATOR === '1';
