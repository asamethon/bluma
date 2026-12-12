import { Sheet, useSheetAction } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { ReportReason } from '@/features/feed/types';
import { ReportReasons } from '@/features/safety/components/ReportReasons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { premiereActions } from '../services/premiereActions';
import type { PremiereMessage } from '../types';

type Props = { chapterId: string; message: PremiereMessage | null; onClose: () => void };

/** Mesaj şikâyeti: Akış'la aynı sebep listesi; gönderilince mesaj kişiden gizlenir. */
export function MessageReportSheet({ chapterId, message, onClose }: Props) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const after = useSheetAction(onClose);

  const send = () => {
    if (!message || !reason) return;
    const id = message.id;
    const chosen = reason;
    setReason(null);
    after.schedule(() => {
      void premiereActions.report(chapterId, id, chosen).then(ok => Alert.alert(
        ok ? t('premiere.report.doneTitle') : t('common.error'),
        ok ? t('premiere.report.doneMessage') : t('premiere.report.failed'),
      ));
    });
  };

  return (
    <Sheet
      visible={!!message}
      onClose={() => {
        setReason(null);
        onClose();
      }}
      onClosed={after.run}
      title={t('premiere.report.title')}
      subtitle={message ? t('premiere.report.subtitle', { name: message.user.displayName }) : undefined}
    >
      <View style={styles.body}>
        <ReportReasons value={reason} onChange={setReason} onNext={send} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { paddingBottom: Spacing.lg } });
