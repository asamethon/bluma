import { Button, EmptyState, IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { buildProfileShareUrl } from '@/utils/deepLinks';
import { Image } from 'expo-image';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOwnCelebration } from '../hooks/useOwnCelebration';
import { sharePosterToStory } from '../services/sharePoster';

// Afişin kendi zemini: kenarlarda kesintisiz dursun diye ekran da aynı renk.
const GROUND = '#14121B';

/** Kutlama afişi: tam ekran, altında Story'de paylaş. */
export function CelebrationPosterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const celebration = useOwnCelebration();
  const userId = useAppSelector(s => s.auth.user?.id);
  const [sharing, setSharing] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const share = async () => {
    if (!celebration?.posterUrl || !userId) return;
    setSharing(true);
    try {
      await sharePosterToStory(celebration.posterUrl, buildProfileShareUrl(userId));
    } finally {
      setSharing(false);
    }
  };

  return (
    <Screen edges={[]} style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.sm }]}>
        <IconButton icon="close" color="#F4F1F7" glass={false} onPress={close} accessibilityLabel={t('milestone.close')} />
      </View>
      {celebration?.posterUrl ? (
        <>
          <Animated.View entering={FadeIn.duration(600)} style={styles.posterWrap}>
            <Image source={{ uri: celebration.posterUrl }} style={styles.poster} contentFit="contain" transition={300} />
          </Animated.View>
          <View style={[styles.actions, { paddingBottom: insets.bottom + Spacing.lg }]}>
            <Button label={t('milestone.instagramStory')} icon="logo-instagram" fullWidth loading={sharing} onPress={share} />
          </View>
        </>
      ) : (
        <View style={styles.posterWrap}><EmptyState icon="sparkles-outline" title={t('milestone.unavailable')} /></View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Screen yüksekliği içeriğe göre alır; afiş alanı (flex: 1) çökmesin diye kök ekranı doldurur.
  root: { flex: 1, backgroundColor: GROUND },
  header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: Spacing.screenX },
  posterWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.lg },
  poster: { width: '100%', height: '100%' },
  actions: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.md },
});
