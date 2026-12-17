import { Button, EmptyState } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useGuestGate } from '@/contexts/GuestContext';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePremiereRoom } from '../hooks/usePremiereRoom';
import { roomSubtitle } from '../utils/format';
import { labelFromParams, premiereSummaryHref, type RoomParams } from '../utils/routes';
import { RoomBody } from './RoomBody';
import { RoomHeader } from './RoomHeader';
import { RoomLocked } from './RoomLocked';

/**
 * Prömiyer sohbeti (#50): açık · kilitli · kapandı. Oda yoksa ya da sunucuda
 * bayrak kapalıysa Faz 3'ün "yakında" notu. Misafir giremez (GuestGate).
 */
export default function PremiereRoomScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { startAuth } = useGuestGate();
  const params = useLocalSearchParams<RoomParams>();
  const chapterId = params.chapterId ?? '';
  const label = labelFromParams(params);
  const room = usePremiereRoom(chapterId, params.src);
  const view = room.view;
  const storyId = view?.storyId || label.storyId;
  const chapterIndex = Math.max(0, label.chapterNumber - 1);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const content = () => {
    if (room.isGuest) {
      return (
        <EmptyState icon="chatbubbles-outline" title={t('premiere.guest.title')} description={t('premiere.guest.message')}>
          <Button label={t('premiere.guest.signIn')} onPress={() => startAuth('login')} />
        </EmptyState>
      );
    }
    if (!view) {
      if (room.status === 'loading') return <ActivityIndicator style={styles.center} color={colors.primary} />;
      const soon = room.status === 'disabled';
      return (
        <EmptyState
          icon={soon ? 'time-outline' : 'chatbubbles-outline'}
          title={t(soon ? 'reader.premiere.soonTitle' : room.status === 'error' ? 'premiere.error.title' : 'premiere.missing.title')}
          description={t(soon ? 'reader.premiere.soonMessage' : room.status === 'error' ? 'premiere.error.message' : 'premiere.missing.message')}
        />
      );
    }
    if (view.state === 'locked') {
      return (
        <RoomLocked
          view={view}
          label={label}
          onContinue={() => router.push(`/story/${storyId}?chapter=${chapterIndex}` as never)}
        />
      );
    }
    return (
      <RoomBody
        view={view}
        onComments={() => router.push(
          `/story/${storyId}/comments?chapter=${chapterIndex}&chapterId=${encodeURIComponent(chapterId)}&commentId=${encodeURIComponent(`premiereRoot_${chapterId}`)}` as never,
        )}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <RoomHeader
        title={t('premiere.room.title')}
        subtitle={roomSubtitle(label, t)}
        safeTop={top}
        view={view}
        onBack={back}
        onSummary={view?.isAuthor ? () => router.push(premiereSummaryHref(chapterId, { ...label, storyId })) : undefined}
      />
      {content()}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1 },
});
