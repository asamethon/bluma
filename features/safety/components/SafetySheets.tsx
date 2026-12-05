import { Sheet } from '@/components/ui';
import { useAppSelector } from '@/store/hooks';
import type { SafetySheet } from '@/store/slices/safetySlice';
import { safetyActions } from '../services/safetyActions';
import { BlockConfirm } from './BlockConfirm';
import { PostMenu } from './PostMenu';
import { ReplyPolicyPicker } from './ReplyPolicyPicker';
import { ReportFlow } from './ReportFlow';

function Content({ sheet }: { sheet: SafetySheet }) {
  switch (sheet.kind) {
    case 'menu': return <PostMenu postId={sheet.postId} />;
    case 'report': return <ReportFlow postId={sheet.postId} />;
    case 'block': return <BlockConfirm user={sheet.user} />;
    case 'replyPolicy': return <ReplyPolicyPicker postId={sheet.postId} />;
  }
}

/**
 * Tek global güvenlik sayfası (app/_layout'ta bir kez). Menü → şikâyet → engel
 * geçişlerinde modal kapanıp açılmaz; içerik değişir.
 */
export function SafetySheets() {
  const sheet = useAppSelector(s => s.safety.sheet);
  const open = useAppSelector(s => s.safety.sheetOpen);
  return (
    <Sheet visible={open} onClose={safetyActions.close} onClosed={safetyActions.runAfterClose}>
      {sheet ? <Content sheet={sheet} /> : null}
    </Sheet>
  );
}
