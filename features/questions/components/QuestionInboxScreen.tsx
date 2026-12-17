import { EmptyState, IconButton, PageHeader, Screen, SegmentedControl } from '@/components/ui';
import { ContentMaxWidth, Spacing, useTheme } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { Stack } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useInboxActions } from '../hooks/useInboxActions';
import { useQuestionInbox } from '../hooks/useQuestionInbox';
import { questionActions } from '../services/questionActions';
import type { QuestionStatus } from '../types';
import { QuestionInboxRow } from './QuestionInboxRow';
import { QuestionReportSheet } from './QuestionReportSheet';
import { QuestionSettingsSheet } from './QuestionSettingsSheet';

/** Gelen sorular (yalnız yazar): Yanıt bekleyen · Yanıtlanan, dişli → soru kutusu ayarları. */
export function QuestionInboxScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const [tab, setTab] = useState<QuestionStatus>('pending');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const inbox = useQuestionInbox(tab);
  const pendingCount = useAppSelector(state => state.questions.pendingCount);
  const answered = useAppSelector(state => state.questions.inbox.answered);
  const actions = useInboxActions();
  const answeredCount = answered.status === 'ready' && !answered.cursor ? answered.ids.length : null;
  const label = (key: string, count: number | null) => (count == null ? t(key) : `${t(key)} · ${count}`);
  const openSettings = () => {
    void questionActions.loadSettings();
    setSettingsOpen(true);
  };
  const renderItem = useCallback(({ item }: { item: string }) => (
    <QuestionInboxRow id={item} onAction={actions.onAction} />
  ), [actions.onAction]);

  return (
    <Screen edges={['top']} style={{ flex: 1, backgroundColor: colors.background }} maxContentWidth={ContentMaxWidth.content}>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader
        title={t('questions.inbox.title')}
        subtitle={t('questions.inbox.subtitle')}
        onBack={() => router.back()}
        bordered={false}
        right={<IconButton icon="settings-outline" variant="outline" size={40} onPress={openSettings}
          accessibilityLabel={t('questions.settings.title')} />}
      />
      <SegmentedControl
        style={styles.tabs}
        value={tab}
        onChange={value => setTab(value as QuestionStatus)}
        options={[
          { value: 'pending', label: label('questions.inbox.pendingTab', pendingCount) },
          { value: 'answered', label: label('questions.inbox.answeredTab', answeredCount) },
        ]}
      />
      <FlatList
        data={inbox.ids}
        keyExtractor={id => id}
        renderItem={renderItem}
        onEndReached={inbox.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={false} onRefresh={inbox.refresh} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={inbox.status === 'ready' || inbox.status === 'error' ? (
          <EmptyState
            icon="chatbubble-ellipses-outline"
            title={t(inbox.status === 'error' ? 'questions.inbox.error' : `questions.inbox.empty.${tab}`)}
            description={inbox.status === 'error' ? undefined : t(`questions.inbox.empty.${tab}Hint`)}
          />
        ) : <ActivityIndicator color={colors.primary} style={styles.loading} />}
        ListFooterComponent={inbox.status === 'loadingMore' ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : <View />}
      />
      <QuestionSettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <QuestionReportSheet question={actions.reporting} onClose={actions.closeReport} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { marginHorizontal: Spacing.screenX },
  list: { paddingBottom: 100, flexGrow: 1 },
  loading: { paddingVertical: Spacing.xl },
});
