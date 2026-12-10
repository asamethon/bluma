import { Radius, Spacing } from '@/constants/theme';
import { StyleSheet } from 'react-native';

/** CountdownCard (okuyucu bölüm sonu; Tur 1 Akış kartıyla ortak) stilleri. */
export const countdownStyles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  card: { borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.md },
  cover: { width: 56, height: 84 },
  body: { flex: 1, minWidth: 0, gap: 4 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  digits: { flexDirection: 'row', gap: 14, marginTop: 2 },
  digit: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  digitValue: { fontSize: 26, lineHeight: 32, fontVariant: ['tabular-nums'] },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  waiting: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatars: { flexDirection: 'row' },
  avatarOverlap: { marginLeft: -7 },
  avatarRing: { borderRadius: 999, borderWidth: 2 },
  shrink: { flexShrink: 1 },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 36, paddingHorizontal: Spacing.md, borderRadius: Radius.md,
  },
});
