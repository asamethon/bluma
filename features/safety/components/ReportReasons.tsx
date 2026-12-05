import { Button, Text } from '@/components/ui';
import { Motion, Spacing, useTheme } from '@/constants/theme';
import type { ReportReason } from '@/features/feed/types';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { StepDots } from './FlowParts';

export const REASONS: ReportReason[] = [
  'spam', 'harassment', 'hate', 'sexual', 'minors', 'violence_self_harm', 'untagged_spoiler', 'other',
];

/** Şikâyet 1/3: sebep seçimi (radyo listesi) + Devam. */
export function ReportReasons({ value, onChange, onNext }: {
  value: ReportReason | null; onChange: (reason: ReportReason) => void; onNext: () => void;
}) {
  const { colors, borders } = useTheme();
  const { t } = useTranslation();
  return (
    <View>
      {REASONS.map((reason, i) => {
        const on = value === reason;
        return (
          <Pressable
            key={reason}
            onPress={() => onChange(reason)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={({ pressed }) => [styles.row, {
              opacity: pressed ? Motion.pressOpacity : 1,
              borderTopColor: colors.border, borderTopWidth: i ? borders.hair : 0,
            }]}
          >
            <Text variant="bodyLg" style={styles.label}>{t(`safety.reasons.${reason}`)}</Text>
            <View style={[styles.radio, { borderColor: on ? colors.primary : colors.borderStrong }]}>
              {on ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
            </View>
          </Pressable>
        );
      })}
      <View style={styles.footer}>
        <StepDots step={0} />
        <Button label={t('safety.report.next')} onPress={onNext} disabled={!value} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.screenX, minHeight: 51 },
  label: { flex: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenX, paddingTop: Spacing.lg, paddingBottom: Spacing.sm,
  },
});
