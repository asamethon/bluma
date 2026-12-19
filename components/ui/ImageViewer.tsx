import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Modal, StyleSheet, View } from "react-native";
import { GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton } from "./IconButton";
import { useZoomGestures } from "./useZoomGestures";

type Props = {
  /** Gösterilecek görsel; null iken görüntüleyici kapalıdır. */
  uri: string | null;
  onClose: () => void;
};

/**
 * Tam ekran görsel görüntüleyici (bölüm içi görsel, hikâye kapağı): koyu
 * zemin, iki parmakla ve çift dokunuşla yakınlaştırma, yakınken kaydırma,
 * aşağı çekince ya da X ile kapanma. Modal kendi jest kökünü kurar; altındaki
 * okuyucunun kaydırma ve paragraf jestleri açıkken devreye girmez.
 */
export function ImageViewer({ uri, onClose }: Props) {
  return (
    <Modal
      visible={uri != null}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* Her görsel yeni anahtarla açılır: yakınlaştırma sıfırdan başlar. */}
      {uri ? <ViewerBody key={uri} uri={uri} onClose={onClose} /> : null}
    </Modal>
  );
}

function ViewerBody({ uri, onClose }: { uri: string; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const zoom = useZoomGestures(onClose);

  return (
    <GestureHandlerRootView style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, zoom.backdropStyle]} />
      <GestureDetector gesture={zoom.gesture}>
        <View
          style={styles.stage}
          onLayout={event => zoom.onLayout(event.nativeEvent.layout.width, event.nativeEvent.layout.height)}
        >
          <Animated.View style={[styles.stage, zoom.imageStyle]}>
            <Image
              source={{ uri }}
              style={styles.image}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={120}
              accessibilityIgnoresInvertColors
            />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={[styles.close, { top: insets.top + 8 }]}>
        <IconButton
          icon="close"
          size={44}
          iconSize={24}
          glass={false}
          color="#FFFFFF"
          accessibilityLabel={t("imageViewer.close")}
          onPress={onClose}
          style={styles.closeButton}
        />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { backgroundColor: "#000000" },
  stage: { flex: 1 },
  image: { flex: 1 },
  close: { position: "absolute", right: 12 },
  closeButton: { backgroundColor: "rgba(255,255,255,0.16)", borderRadius: 22 },
});
