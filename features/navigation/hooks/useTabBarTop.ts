import { CLASSIC_TAB_BAR_HEIGHT, classicTabBarGap } from "@/features/navigation/classicTabs";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Sekme çubuğunun üst kenarının ekranın altından uzaklığı (sekme ekranları için).
 * iOS (yerel sekmeler): UIKit çubuğu güvenli alana katar; alt inset zaten çubuğun
 * gerçek yüksekliği + home indicator, cihaza ve iOS sürümüne göre kendiliğinden değişir.
 * Android: kendi yüzen çubuğumuz güvenli alana girmez; yüksekliği + alt boşluğu.
 */
export function useTabBarTop() {
  const { bottom } = useSafeAreaInsets();
  return Platform.OS === "ios" ? bottom : CLASSIC_TAB_BAR_HEIGHT + classicTabBarGap(bottom);
}
