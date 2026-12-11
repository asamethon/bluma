import { Sheet, useSheetAction } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import type { ComposerModel } from '../../../hooks/useComposer';
import { pickCoverImage } from '../../../services/coverImage';
import { PublishConfirm } from './PublishConfirm';
import { PublishDone } from './PublishDone';

/** Galeri kendi ekranını kapatırken iOS yeni modal açmaz; kapanış oturunca açılır. */
const PICKER_SETTLE_MS = Platform.OS === 'ios' ? 450 : 0;

/**
 * PublishSheet · Şimdi (docs/V4-FAZ4-PLANI.md §6/2): iOS onay Alert'inin yerine.
 * Planla sekmesi 4.7'de. Yayından sonra aynı sayfa kapanış hâline geçer.
 * Gezinme (hikâye bilgisi, lansman) sayfa tamamen kapandıktan sonra yapılır.
 */
export function PublishSheet({ c }: { c: ComposerModel }) {
  const { t } = useTranslation();
  const s = c.publishSheet;
  const after = useSheetAction(s.close);
  const done = s.phase === 'done';
  const finish = (launch: boolean) => after.schedule(() => s.finish(launch));
  const pickCover = () => after.schedule(() => {
    void pickCoverImage('gallery').then(uri => {
      if (uri) s.editFix({ coverImage: uri });
      setTimeout(s.reopen, PICKER_SETTLE_MS);
    });
  });
  const title = done
    ? t('studio.publishedTitle')
    : t(s.firstPublish ? 'studio.publishSheet.titleFirst' : 'studio.publishSheet.title');

  return (
    <Sheet
      visible={s.phase !== null}
      onClose={done ? () => finish(false) : c.publishing ? () => {} : s.close}
      onClosed={after.run}
      title={title}
    >
      {done ? <PublishDone onFinish={finish} /> : (
        <PublishConfirm c={c} onEditInfo={() => after.schedule(c.editInfo)} onPickCover={pickCover} />
      )}
    </Sheet>
  );
}
