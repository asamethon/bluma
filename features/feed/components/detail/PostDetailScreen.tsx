import { Button, EmptyState, PageHeader, Screen } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import type { ThreadEntry } from '@/store/slices/feedThreadSlice';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useKeyboardLift } from '@/features/story/hooks/useKeyboardLift';
import { usePostThread } from '../../hooks/usePostThread';
import { DetailPost } from './DetailPost';
import { ReplyBar } from './ReplyBar';
import { ReplyBranch } from './ReplyBranch';

/** Gönderi detayı: gönderi, yanıt ağacı, altta yanıt çubuğu. */
export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const thread = usePostThread(id);
  const keyboard = useKeyboardLift();
  // "Yazar" rozeti bağlı hikâyenin (ya da eklenen hikâyenin) yazarına.
  const storyAuthorId = useAppSelector(s => {
    const post = s.feed.posts[id];
    return post?.chapterLink?.storyAuthorId ?? post?.story?.author.id ?? null;
  });
  const renderItem = useCallback(
    ({ item }: { item: ThreadEntry }) => <ReplyBranch rootId={id} entry={item} storyAuthorId={storyAuthorId} />,
    [id, storyAuthorId],
  );

  let body: React.ReactNode;
  if (thread.hasPost) {
    body = (
      // KAV dışta kalır: iOS'ta kendi konumunu üst öğeye göre ölçer, araya kap girerse az kalkar.
      // Android edge-to-edge: içteki `resizeInset` liste + yanıt çubuğunu klavye kadar daraltır (iOS'ta 0).
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[styles.root, keyboard.resizeInset]}>
        <FlatList
          data={thread.entries}
          keyExtractor={entry => entry.postId}
          renderItem={renderItem}
          ListHeaderComponent={<View style={[styles.post, { borderBottomColor: colors.border }]}><DetailPost postId={id} /></View>}
          ListFooterComponent={thread.status === 'loading' || thread.status === 'loadingMore'
            ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
          onEndReached={thread.loadMore}
          onEndReachedThreshold={0.5}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        />
        <ReplyBar postId={id} />
        </Animated.View>
      </KeyboardAvoidingView>
    );
  } else if (thread.postStatus === 'missing') {
    body = <EmptyState icon="chatbubble-ellipses-outline" title={t('feed.detail.missing')} />;
  } else if (thread.postStatus === 'error') {
    body = (
      <View style={styles.center}>
        <EmptyState icon="cloud-offline-outline" title={t('feed.detail.error')} />
        <Button label={t('common.retry')} variant="outline" size="sm" onPress={thread.retry} />
      </View>
    );
  } else {
    body = <ActivityIndicator color={colors.primary} style={styles.spinner} />;
  }

  return (
    <Screen edges={['top', 'bottom']} style={styles.root}>
      <PageHeader title={t('feed.detail.title')} onBack={router.back} />
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  post: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 4 },
  list: { paddingBottom: 24 },
  spinner: { marginVertical: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
