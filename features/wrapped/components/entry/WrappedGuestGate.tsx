import { BloomMark, Sheet } from '@/components/ui';
import { Fonts } from '@/constants/tokens';
import { useGuestGate } from '@/contexts/GuestContext';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WrappedColors } from '../../theme';

/** Misafir kapısı her zaman açık zeminde (tasarımdaki gibi). */
const PALETTE = { surface: '#FFFEFF', text: WrappedColors.ink, textSecondary: WrappedColors.inkMuted, border: '#CFC7DD' };

/** Misafir giriş kartına dokununca: "Kendi yılını görmek için giriş yap". */
export function WrappedGuestGate({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { startAuth } = useGuestGate();
  const go = (view: 'login' | 'signup') => {
    onClose();
    startAuth(view);
  };

  return (
    <Sheet visible={visible} onClose={onClose} palette={PALETTE}>
      <View style={styles.body}>
        <View style={styles.bloom}>
          <BloomMark size={56} color={WrappedColors.rose} coreColor={WrappedColors.honey} />
        </View>
        <Text style={styles.title}>{t('wrapped.guest.title')}</Text>
        <Text style={styles.sub}>{t('wrapped.guest.sub')}</Text>
        <Pressable onPress={() => go('login')} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.primary, { opacity: pressed ? 0.85 : 1 }]}>
          <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>{t('wrapped.guest.signIn')}</Text>
        </Pressable>
        <Pressable onPress={() => go('signup')} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.secondary, { opacity: pressed ? 0.7 : 1 }]}>
          <Text style={styles.buttonText}>{t('wrapped.guest.signUp')}</Text>
        </Pressable>
        <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.later, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.buttonText, { color: WrappedColors.inkMuted }]}>{t('wrapped.guest.later')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 20, gap: 12 },
  bloom: { alignItems: 'center', marginTop: 8, marginBottom: 4 },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 26, lineHeight: 34, color: WrappedColors.ink, textAlign: 'center' },
  sub: { fontFamily: Fonts.sans, fontSize: 15, lineHeight: 22, color: WrappedColors.inkMuted, textAlign: 'center', marginHorizontal: 12, marginBottom: 10 },
  button: { height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: WrappedColors.purple },
  secondary: { backgroundColor: '#F1EFF7' },
  later: { height: 44, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22, color: WrappedColors.ink },
});
