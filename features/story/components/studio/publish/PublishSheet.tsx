import { Sheet, useSheetAction } from '@/components/ui';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import type { ComposerModel } from '../../../hooks/useComposer';
import { pickCoverImage } from '../../../services/coverImage';
import { PublishConfirm } from './PublishConfirm';
import { PublishDone } from './PublishDone';
import { PublishScheduled } from './PublishScheduled';
import { PublishScheduleTab } from './PublishScheduleTab';

/** Galeri kendi ekranını kapatırken iOS yeni modal açmaz; kapanış oturunca açılır. */
const PICKER_SETTLE_MS = Platform.OS === 'ios' ? 450 : 0;

/**
 * PublishSheet · Şimdi (docs/V4-FAZ4-PLANI.md §6/2): iOS onay Alert'inin yerine.
 * Planla sekmesi (PR 4.7) `scheduledPublish` bayrağıyla. Yayından ya da plandan
 * sonra aynı sayfa kapanış hâline geçer.
 * Gezinme (hikâye bilgisi, lansman) sayfa tamamen kapandıktan sonra yapılır.
 */
export function PublishSheet({ c }: { c: ComposerModel }) {
  const { t } = useTranslation();
  const s = c.publishSheet;
  const after = useSheetAction(s.close);
  const done = s.phase === 'done';
  const scheduled = s.phase === 'scheduled';
  const finish = (launch: boolean) => after.schedule(() => s.finish(launch));
  const pickCover = () => after.schedule(() => {
    void pickCoverImage('gallery').then(uri => {
      if (uri) s.editFix({ coverImage: uri });
      setTimeout(s.reopen, PICKER_SETTLE_MS);
    });
  });
  const title = scheduled ? t('studio.schedule.doneTitle') : done
    ? t('studio.publishedTitle')
    : t(s.firstPublish ? 'studio.publishSheet.titleFirst' : 'studio.publishSheet.title');

  return (
    <Sheet
      visible={s.phase !== null}
      onClose={done ? () => finish(false) : c.publishing || s.schedule.busy ? () => {} : s.close}
      onClosed={after.run}
      title={title}
    >
      {scheduled ? <PublishScheduled publishAt={s.schedule.choice.publishAt} onClose={s.close} />
        : done ? <PublishDone onFinish={finish} />
          : s.schedule.tab === 'schedule' ? <PublishScheduleTab c={c} />
            : <PublishConfirm c={c} onEditInfo={() => after.schedule(c.editInfo)} onPickCover={pickCover} />}
    </Sheet>
  );
}
