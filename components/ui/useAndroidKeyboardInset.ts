import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Android'de tam ekran Modal içindeki sayfanın klavye kadar yükselmesi gereken pay.
 *
 * KeyboardAvoidingView burada güvenilmez: RN, Android'de `keyboardDidHide`
 * olayının `screenY` alanına ekranın alt kenarını değil ana pencerenin görünür
 * YÜKSEKLİĞİNİ yazıyor. Modal sistem çubuklarının altına uzandığı için
 * (`statusBarTranslucent`) aradaki fark klavye örtüşmesi sanılıyor ve sayfa,
 * klavye kapandıktan sonra ekranın ortasında kalıyordu. Olayın `height` alanı
 * da işe yaramaz: klavye Modal penceresine bağlı olduğundan ana pencere 0 görür.
 * Güvenilir olan tek değer açılıştaki `screenY` (klavyenin üst kenarı); pay
 * ondan hesaplanır, kapanınca 0'a döner.
 *
 * iOS'ta 0 döner: orada KeyboardAvoidingView doğru çalışıyor.
 */
export function useAndroidKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  // Dış sisteme (klavye) abonelik: effect'in meşru kullanımı.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) =>
      setInset(Math.max(Dimensions.get('screen').height - e.endCoordinates.screenY, 0)),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}
