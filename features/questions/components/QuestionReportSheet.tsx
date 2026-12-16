import { Sheet, useSheetAction } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { ReportReason } from '@/features/feed/types';
import { ReportReasons } from '@/features/safety/components/ReportReasons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { questionActions } from '../services/questionActions';
import type { Question } from '../types';

/** Soru şikâyeti: Akış'la aynı sebep listesi; soran kişi bilmez. */
export function QuestionReportSheet({ question, onClose }: { question: Question | null; onClose: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const after = useSheetAction(onClose);

  const send = () => {
    if (!question || !reason) return;
    const id = question.id;
    const chosen = reason;
    setReason(null);
    after.schedule(() => {
      void questionActions.report(id, chosen).then(ok => Alert.alert(
        ok ? t('questions.report.doneTitle') : t('common.error'),
        ok ? t('questions.report.doneMessage') : t('questions.report.failed'),
      ));
    });
  };

  return (
    <Sheet
      visible={!!question}
      onClose={() => {
        setReason(null);
        onClose();
      }}
      onClosed={after.run}
      title={t('questions.report.title')}
      subtitle={t('questions.report.subtitle')}
    >
      <View style={styles.body}>
        <ReportReasons value={reason} onChange={setReason} onNext={send} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { paddingBottom: Spacing.lg } });
