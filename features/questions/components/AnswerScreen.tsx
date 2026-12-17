import { EmptyState, Screen, Text } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import { ComposeBody } from '@/features/feed/components/compose/ComposeBody';
import { ComposeHeader } from '@/features/feed/components/compose/ComposeHeader';
import { ComposeToolbar } from '@/features/feed/components/compose/ComposeToolbar';
import type { Tool } from '@/features/feed/utils/composeDraft';
import { Stack } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useAnswerQuestion } from '../hooks/useAnswerQuestion';
import { textLength } from '../utils/text';
import { QuestionBlock } from './QuestionBlock';

/** Ekler kapalı (görsel/GIF/hikâye/şarkı/anket/bölüm bağı): şerit görünür ama sönük. */
const TOOLS: Tool[] = ['image', 'gif', 'story', 'song', 'poll', 'chapter'];
const disabled = () => false;

/** Soruyu yanıtla: Akış oluşturma dili, 500 karakter (tasarım: Soru-Yanitla). */
export function AnswerScreen({ questionId }: { questionId: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const answer = useAnswerQuestion(questionId);
  const { question } = answer;

  return (
    <Screen edges={['top', 'bottom']} style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ComposeHeader
        title={t('questions.answer.title')}
        ready={answer.ready}
        sending={answer.sending}
        onCancel={() => router.back()}
        onSubmit={() => void answer.submit()}
      />
      {!question ? (
        <EmptyState icon="chatbubble-ellipses-outline" title={t('questions.answer.missing')} />
      ) : (
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.question}>
              <QuestionBlock question={{
                id: question.id, body: question.body, anonymous: question.anonymous,
                asker: question.anonymous ? null : question.asker,
              }} />
            </View>
            <ComposeBody body={answer.body} onChange={answer.setBody} placeholder={t('questions.answer.placeholder')} showVisibility={false}>
              <View style={[styles.note, { backgroundColor: colors.surfaceVariant }]}>
                <Text variant="caption" tone="textSecondary">{t('questions.answer.note')}</Text>
              </View>
            </ComposeBody>
          </ScrollView>
          <ComposeToolbar tools={TOOLS} isEnabled={disabled} onTool={disabled} length={textLength(answer.body)} />
        </KeyboardAvoidingView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: Spacing.xl },
  question: { paddingHorizontal: Spacing.screenX },
  note: { marginTop: Spacing.lg, padding: Spacing.md, borderRadius: Radius.md },
});
