import { useTranslation } from 'react-i18next';
import { WrappedToast } from '../WrappedToast';

/** "Bağlantı panoya kopyalandı": 2,5 sn görünür. Not kartında bağış bağlantısı metni. */
export function WrappedCopyToast({ kind }: { kind: 'note' | 'bluma' | null }) {
  const { t } = useTranslation();
  if (!kind) return null;
  const prefix = kind === 'note' ? 'wrapped.share.noteCopied' : 'wrapped.share.copied';
  return <WrappedToast icon="checkmark" title={t(`${prefix}Title`)} sub={t(`${prefix}Sub`)} />;
}
