import { createContext, useContext } from 'react';
import { Text, type TextProps } from 'react-native';

/**
 * Paylaşım görseli (WrappedShareImage) sabit 432×768 noktada çizilir; sistem
 * yazı boyutu büyükse metin taşar ve düzen bozulur. Görselin içinde bu kapsam
 * açılır ve kart metinleri ölçeklenmez. Ekrandaki kartlar sistem ayarına uyar.
 */
const ShareImageScope = createContext(false);
export const ShareImageScopeProvider = ShareImageScope.Provider;

/** Wrapped kart metni: paylaşım görselindeyken sistem yazı ölçeği kapalı. */
export function CardText(props: TextProps) {
  const inShareImage = useContext(ShareImageScope);
  return <Text {...props} allowFontScaling={inShareImage ? false : props.allowFontScaling} />;
}
