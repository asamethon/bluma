import type { ReportReason } from '@/features/feed/types';
import { useAppSelector } from '@/store/hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { safetyActions } from '../services/safetyActions';
import { FlowHeader } from './FlowParts';
import { ReportDetails } from './ReportDetails';
import { ReportDone } from './ReportDone';
import { ReportReasons } from './ReportReasons';

/** Üç adımlı şikâyet. Adım durumu bu sayfaya özel (useState); gönderim safetyActions'ta. */
export function ReportFlow({ postId }: { postId: string }) {
  const { t } = useTranslation();
  const author = useAppSelector(s => s.feed.posts[postId]?.author);
  const [step, setStep] = useState(0);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [sending, setSending] = useState(false);
  if (!author) return null;
  const handle = author.username ? `@${author.username}` : author.displayName;

  const send = async () => {
    if (!reason || sending) return;
    setSending(true);
    const ok = await safetyActions.report(postId, reason, note);
    if (ok && alsoBlock) await safetyActions.block(author);
    setSending(false);
    if (ok) setStep(2);
  };

  if (step === 2) return <ReportDone author={author} blocked={alsoBlock} />;
  return (
    <View>
      <FlowHeader
        title={t(step === 0 ? 'safety.report.title' : 'safety.report.detailsTitle')}
        subtitle={step === 0 ? t('safety.report.subtitle', { name: author.displayName }) : undefined}
      />
      {step === 0 ? (
        <ReportReasons value={reason} onChange={setReason} onNext={() => setStep(1)} />
      ) : (
        <ReportDetails
          reason={reason ?? 'other'}
          note={note}
          onNote={setNote}
          alsoBlock={alsoBlock}
          onAlsoBlock={setAlsoBlock}
          handle={handle}
          sending={sending}
          onBack={() => setStep(0)}
          onSend={() => void send()}
        />
      )}
    </View>
  );
}
