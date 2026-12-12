import { Button, ListRow, Switch } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useScheduleCopy } from '../../../hooks/useScheduleCopy';
import type { ScheduleChoice } from '../../../hooks/useScheduleChoice';
import { SchedulePickerFields } from './SchedulePickerFields';

type Props = {
  choice: ScheduleChoice;
  busy: boolean;
  onConfirm: () => void;
  /** Stüdyo › Zamanı değiştir: prömiyer menüde ayrı anahtar, burada çizilmez. */
  showPremiere?: boolean;
};

/**
 * Planla hâli: çipler, düz cümle, "Prömiyer yap" (varsayılan açık) ve zamanı
 * tekrar eden birincil buton ("Cuma 21:00'de yayınla").
 */
export function ScheduleForm({ choice, busy, onConfirm, showPremiere = true }: Props) {
  const { t } = useTranslation();
  const copy = useScheduleCopy();
  return (
    <View style={styles.body}>
      <SchedulePickerFields choice={choice} />
      {showPremiere && choice.premiereAvailable ? (
        <ListRow
          icon="sparkles-outline"
          title={t('studio.schedule.premiere')}
          subtitle={t('studio.schedule.premiereHint')}
          showChevron={false}
          divider={false}
          right={<Switch checked={choice.premiere} onChange={choice.setPremiere} />}
          onPress={() => choice.setPremiere(!choice.premiere)}
        />
      ) : null}
      <Button
        label={choice.publishAt === null ? t('studio.schedule.title') : copy.cta(choice.publishAt)}
        disabled={!choice.valid}
        loading={busy}
        onPress={onConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.md },
});
