import { ListRow, Sheet, Switch, Text } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppSelector } from '@/store/hooks';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/features/navigation/hooks/useRouter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useScheduleCopy } from '../../../hooks/useScheduleCopy';
import { useScheduledChapterMenu } from '../../../hooks/useScheduledChapterMenu';
import { closeScheduleMenu } from '../../../services/scheduleMenu';
import { ScheduleForm } from './ScheduleForm';

const WAITING_MIN = 3;

/**
 * Stüdyo › planlı bölüm menüsü. Satırdaki "…" ya da `schedule_failed`
 * bildirimi (`/(tabs)/write?scheduled=<hikâye>`) açar; ekranda tek örnek.
 */
export function ScheduledChapterMenu() {
  const { t } = useTranslation();
  const copy = useScheduleCopy();
  const router = useRouter();
  const linked = useLocalSearchParams<{ scheduled?: string }>().scheduled ?? null;
  const [dismissed, setDismissed] = useState<string | null>(null);
  // Bildirimden gelen hedef kapatılınca bir daha açılmaz; parametre temizlenince yeni bildirim açabilir.
  if (!linked && dismissed) setDismissed(null);
  const selected = useAppSelector(state => state.authorSchedule.menuStoryId);
  const storyId = selected ?? (linked && linked !== dismissed ? linked : null);
  const m = useScheduledChapterMenu(storyId, () => {
    closeScheduleMenu();
    if (linked) {
      setDismissed(linked);
      router.setParams({ scheduled: undefined });
    }
  });
  const plan = m.scheduled;
  const counted = m.waiting !== null && m.waiting >= WAITING_MIN ? m.waiting : null;
  const heading = plan ? t('studio.publishSheet.imprint', { number: m.number ?? '', title: plan.title }) : '';

  return (
    <Sheet visible={m.visible} onClose={m.busy ? () => {} : m.close}
      title={m.view === 'time' ? t('studio.scheduleMenu.changeTime') : t('studio.scheduleMenu.title')}>
      {plan && m.view === 'time' ? (
        <View style={styles.body}>
          <ScheduleForm choice={m.choice} busy={m.busy} onConfirm={m.saveTime} showPremiere={false} />
        </View>
      ) : plan ? (
        <View style={styles.body}>
          <Text variant="caption" tone="textSecondary" numberOfLines={1}>{m.number ? heading : plan.title}</Text>
          <ListRow icon="calendar-outline" title={t('studio.scheduleMenu.changeTime')}
            subtitle={copy.sentence(plan.publishAt)} disabled={m.busy} onPress={m.changeTime} />
          <ListRow icon="sparkles-outline" title={t('studio.schedule.rowPremiere')} showChevron={false}
            subtitle={counted === null ? t('studio.scheduleMenu.premiereHint')
              : t('studio.scheduleMenu.reminded', { count: counted })}
            right={<Switch checked={m.premiere} disabled={m.busy} onChange={m.togglePremiere} />} />
          <ListRow icon="paper-plane-outline" title={t('studio.scheduleMenu.publishNow')}
            subtitle={t('studio.scheduleMenu.publishNowHint')} showChevron={false} disabled={m.busy}
            onPress={m.publishNow} />
          <ListRow icon="close" destructive title={t('studio.scheduleMenu.cancel')}
            subtitle={t('studio.scheduleMenu.cancelHint')} showChevron={false} divider={false} disabled={m.busy}
            onPress={m.cancel} />
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: Spacing.screenX, paddingTop: Spacing.xs, paddingBottom: Spacing.md, gap: Spacing.xs },
});
