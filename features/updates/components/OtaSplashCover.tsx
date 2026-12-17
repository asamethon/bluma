import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useOtaGate } from '../hooks/useOtaGate';
import { SPLASH_BACKGROUND, SPLASH_MARK, SPLASH_MARK_SIZE } from '../splashLook';

/**
 * Native splash'in JS kopyası: aynı zemin, aynı işaret, ekranın tam ortasında
 * aynı boyda. Soğuk açılışta native splash'in ALTINDA durur (native splash
 * kalkınca görünen kare değişmez); arka plandan dönüşte ağacın üstüne çıkar.
 * İndirme uzayınca işaretin altında "Yeni sürüm yükleniyor" yazısı belirir;
 * yazı işareti itmez (mutlak konum), görsel yerinden oynamaz.
 *
 * Görünmezken de monte kalır (opaklık 0): görsel önceden çözülür, dönüşte
 * işaretsiz boş bir kare çizilmez.
 */
export function OtaSplashCover({ always = false }: { always?: boolean }) {
  const { t } = useTranslation();
  const cover = useOtaGate(state => state.cover);
  const slow = useOtaGate(state => state.slow);
  const visible = always || cover;

  return (
    <View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[styles.cover, { opacity: visible ? 1 : 0 }]}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      {visible ? <StatusBar style="light" /> : null}
      <Image source={SPLASH_MARK} style={styles.mark} contentFit="contain" cachePolicy="memory" />
      <View style={styles.noticeSlot}>
        {visible && slow ? (
          <Text style={styles.notice} accessibilityLiveRegion="polite">{t('updates.installing')}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    elevation: 1000,
    backgroundColor: SPLASH_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: SPLASH_MARK_SIZE, height: SPLASH_MARK_SIZE },
  noticeSlot: {
    position: 'absolute',
    top: '50%',
    marginTop: SPLASH_MARK_SIZE / 2 + 28,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  notice: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
});
