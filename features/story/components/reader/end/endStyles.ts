import { Layout, Radius, Spacing } from '@/constants/theme';
import { StyleSheet } from 'react-native';

/** Bölüm sonu parçalarının (anket, sonraki bölüm, aksiyonlar, yazar) stilleri. */
export const endStyles = StyleSheet.create({
  stack: { gap: Spacing.xxl },
  card: { borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm },
  pollHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  question: { fontSize: 19, lineHeight: 26, marginBottom: Spacing.xs },
  option: {
    minHeight: Layout.touch, borderRadius: Radius.md, overflow: 'hidden', flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 14, paddingVertical: Spacing.sm, gap: Spacing.sm,
  },
  optionLabel: { flex: 1 },
  result: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  notifyRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    marginTop: Spacing.xs, paddingTop: Spacing.md,
  },
  notifyText: { flex: 1 },
  subscribeRow: { marginTop: 0, paddingBottom: Spacing.md },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 36, paddingHorizontal: Spacing.md, borderRadius: Radius.md,
  },
  nextCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, borderRadius: Radius.lg, minHeight: 68,
  },
  nextText: { flex: 1, minWidth: 0, alignItems: 'flex-end', gap: 2 },
  previous: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: Layout.touch },
  actions: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: Spacing.sm },
  action: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    height: Layout.touch, minWidth: Layout.touch, paddingHorizontal: Spacing.md,
    borderRadius: Radius.md, borderWidth: 1,
  },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.xl },
  authorPress: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  authorText: { flex: 1, minWidth: 0 },
  follow: { minHeight: 36, paddingHorizontal: Spacing.lg, borderRadius: Radius.md, justifyContent: 'center' },
});
