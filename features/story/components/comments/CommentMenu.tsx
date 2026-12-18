import type { MenuItem } from '@/components/ui/MenuButton';
import { useTheme } from '@/constants/theme';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionSheetIOS, Alert, Keyboard, Platform, Pressable } from 'react-native';

/**
 * Yorum satırına uzun basınca Sil / Şikâyet et (iOS eylem sayfası, Android uyarı). "⋯"
 * düğmesi aynı seçimleri `MenuButton` ile açar. Sarmalayıcı erişilebilirlikte görünmez:
 * native menü görünümü (UIButton) satırın düğmelerini VoiceOver'dan gizliyordu.
 */
export function CommentMenu({ items, children }: { items: MenuItem[]; children: ReactNode }) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  if (!items.length) return children;

  // Seçim, sayfa kapandıktan sonra çalışır: iOS kapanmakta olan sayfanın üstüne silme
  // onayını (Alert) açmaz, çağrı sessizce düşer.
  const run = (item: MenuItem | undefined) => {
    if (item) setTimeout(item.onPress, 350);
  };
  const open = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'ios') {
      const destructive = items.findIndex(item => item.destructive);
      ActionSheetIOS.showActionSheetWithOptions({
        options: [...items.map(item => item.label), t('common.cancel')],
        cancelButtonIndex: items.length,
        ...(destructive >= 0 ? { destructiveButtonIndex: destructive } : {}),
        userInterfaceStyle: scheme,
      }, index => run(items[index]));
      return;
    }
    Alert.alert(t('reader.paragraphSheet.more'), undefined, [
      ...items.map(item => ({ text: item.label, style: item.destructive ? 'destructive' as const : 'default' as const, onPress: () => run(item) })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  return (
    <Pressable accessible={false} onLongPress={open} delayLongPress={350}>
      {children}
    </Pressable>
  );
}
