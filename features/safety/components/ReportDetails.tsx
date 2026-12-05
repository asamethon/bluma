import { Button, Switch, Text, TextField } from '@/components/ui';
import { Radius, Spacing, useTheme } from '@/constants/theme';
import type { ReportReason } from '@/features/feed/types';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { StepDots } from './FlowParts';

export const NOTE_MAX = 300;

/** Şikâyet 2/3: seçilen sebep (Değiştir), isteğe bağlı not, "kişiyi de engelle". */
export function ReportDetails({ reason, note, onNote, alsoBlock, onAlsoBlock, handle, sending, onBack, onSend }: {
  reason: ReportReason; note: string; onNote: (text: string) => void; alsoBlock: boolean;
  onAlsoBlock: (on: boolean) => void; handle: string; sending: boolean; onBack: () => void; onSend: () => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <View style={styles.reasonRow}>
        <View style={[styles.chip, { backgroundColor: colors.surfaceVariant }]}>
          <Text variant="label" tone="textSecondary">{t(`safety.reasons.${reason}`)}</Text>
        </View>
        <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
          <Text variant="bodyStrong" tone="primary">{t('safety.report.change')}</Text>
        </Pressable>
      </View>
      <Text variant="bodyStrong" style={styles.label}>
        {t('safety.report.noteLabel')} <Text variant="body" tone="textSecondary">{t('safety.report.optional')}</Text>
      </Text>
      <TextField
        value={note}
        onChangeText={onNote}
        multiline
        minHeight={108}
        maxLength={NOTE_MAX}
        textAlignVertical="top"
        accessibilityLabel={t('safety.report.noteLabel')}
      />
      <Text variant="caption" tone="textSecondary" style={styles.counter}>{`${note.length}/${NOTE_MAX}`}</Text>
      <View style={[styles.blockRow, { borderTopColor: colors.border, borderTopWidth: borders.hair }]}>
        <Ionicons name="ban-outline" size={22} color={colors.textSecondary} />
        <View style={styles.blockText}>
          <Text variant="subheading" numberOfLines={1}>{t('safety.report.alsoBlock', { handle })}</Text>
          <Text variant="caption" tone="textSecondary">{t('safety.report.undoable')}</Text>
        </View>
        <Switch checked={alsoBlock} onChange={onAlsoBlock} />
      </View>
      <View style={styles.footer}>
        <StepDots step={1} />
        <View style={styles.actions}>
          <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" style={styles.back}>
            <Text variant="subheading">{t('common.back')}</Text>
          </Pressable>
          <Button label={t('safety.report.send')} onPress={onSend} loading={sending} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: Spacing.screenX },
  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.lg },
  chip: { borderRadius: Radius.sm, paddingHorizontal: 7, paddingVertical: 4 },
  label: { marginBottom: Spacing.sm },
  counter: { alignSelf: 'flex-end', marginTop: Spacing.xs },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.sm, paddingTop: Spacing.md },
  blockText: { flex: 1, minWidth: 0 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Spacing.lg, paddingBottom: Spacing.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  back: { paddingHorizontal: Spacing.lg },
});
