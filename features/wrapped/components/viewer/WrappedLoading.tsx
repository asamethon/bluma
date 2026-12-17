import { Fonts } from '@/constants/tokens';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useElapsed } from '../../hooks/useElapsed';
import { WrappedColors } from '../../theme';
import { CardStack } from '../content/CardStack';

const SLOW_AFTER = 3000;
const MUTED: [string, string, string] = ['#272238', '#272238', '#272238'];

/**
 * Sunucu verisi gelene kadar: logo + üç boş kart. 3 sn geçerse (ya da okuma
 * hata verirse) "Bağlantı yavaş. Tekrar dene". Veri yoksa ana sayfaya döndürür.
 */
export function WrappedLoading({ state, onRetry, onHome }: { state: 'loading' | 'error' | 'empty'; onRetry: () => void; onHome: () => void }) {
  const { t } = useTranslation();
  const slow = useElapsed(state === 'loading', SLOW_AFTER);

  const empty = state === 'empty';
  const showRetry = state === 'error' || (state === 'loading' && slow);
  return (
    <View style={styles.page}>
      <Animated.View entering={FadeIn.duration(320)} style={styles.center}>
        {/* Yeniden dene düğmesi bloğu kaydırmasın: düğme mutlak konumda altta. */}
        <View style={styles.block}>
          <CardStack colors={MUTED} width={64} bloom />
          <Text style={styles.title}>{t(empty ? 'wrapped.loading.emptyTitle' : 'wrapped.loading.title')}</Text>
          <Text style={styles.sub}>{t(empty ? 'wrapped.loading.emptySub' : 'wrapped.loading.sub')}</Text>
          {showRetry || empty ? (
            <View style={styles.retry}>
              {showRetry ? <Text style={styles.slow}>{t('wrapped.loading.slow')}</Text> : null}
              <Pressable onPress={empty ? onHome : onRetry} style={({ pressed }) => [styles.button, { opacity: pressed ? 0.7 : 1 }]}>
                <Text style={styles.buttonText}>{t(empty ? 'wrapped.loading.home' : 'wrapped.loading.retry')}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: WrappedColors.night, paddingHorizontal: 32 },
  // Tasarımda orta blok üstten 150, alttan 124 pt: merkez 13 pt aşağıda.
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 26 },
  block: { alignItems: 'center' },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 28, lineHeight: 37, color: '#FFFFFF', textAlign: 'center', marginTop: 32 },
  sub: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 23, color: 'rgba(255,255,255,0.72)', textAlign: 'center', marginTop: 10, maxWidth: 300 },
  retry: { position: 'absolute', top: '100%', left: 0, right: 0, alignItems: 'center', gap: 12, marginTop: 28 },
  slow: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.6)' },
  button: { height: 46, paddingHorizontal: 22, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, lineHeight: 20, color: '#FFFFFF' },
});
