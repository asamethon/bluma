import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useWrappedDeck } from '../../hooks/useWrappedDeck';
import { useWrappedDemo } from '../../hooks/useWrappedDemo';
import { useWrappedStartReading } from '../../hooks/useWrappedStartReading';
import { cardTheme } from '../../theme';
import { WrappedChrome } from './WrappedChrome';
import { WrappedLoading } from './WrappedLoading';
import { WrappedViewer } from './WrappedViewer';

const LOADING_THEME = cardTheme('closing');

/**
 * /wrapped: veri gelene kadar yükleniyor, sonra görüntüleyici. Özet yoksa,
 * pencere kapalıysa ya da dil Türkçe değilse ana sayfaya yönlendiren boş durum
 * (Ocak sonrası eski push'tan gelen de buraya düşer).
 */
export function WrappedScreen() {
  const router = useRouter();
  const { demo, at, not: noteVariant } = useLocalSearchParams<{ demo?: string; at?: string; not?: string }>();
  const wrapped = useWrappedDeck();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const demoKey = useWrappedDemo(demo, wrapped.uid, noteVariant);
  // Demo + `at=N`: N. karttan, kendiliğinden ilerlemeden aç (tasarım karşılaştırması).
  const still = demoKey && at !== undefined ? Number(at) || 0 : undefined;
  const startReading = useWrappedStartReading(wrapped.deck.length, wrapped.plan?.newcomer ?? false, !demoKey);

  if (wrapped.visible && wrapped.plan && wrapped.deck.length > 0) {
    return (
      <WrappedViewer
        key={`${demoKey ?? 'live'}-${still ?? ''}-${noteVariant ?? ''}`}
        deck={wrapped.deck}
        autoAdvance={still === undefined && wrapped.plan.autoAdvance}
        start={still}
        username={wrapped.username}
        newcomer={wrapped.plan.newcomer}
        visited={wrapped.doc?.visitedStories ?? 0}
        measure={!demoKey}
        onStartReading={startReading}
        onClose={close}
      />
    );
  }
  const state = wrapped.status === 'error' ? 'error' : wrapped.status === 'ready' || !wrapped.uid ? 'empty' : 'loading';
  return (
    <View style={[styles.root, { backgroundColor: LOADING_THEME.bg }]}>
      <StatusBar style="light" />
      <WrappedLoading state={state} onRetry={wrapped.retry} onHome={close} />
      <WrappedChrome count={0} index={0} autoAdvance={false} theme={LOADING_THEME} onClose={close} showProgress={false} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
