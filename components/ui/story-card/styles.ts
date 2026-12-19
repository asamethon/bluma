import { Radius, Spacing } from '@/constants/theme';
import { StyleSheet } from 'react-native';

/** Raf kartında kapağın arkasındaki "kitap kalınlığı" payı. */
export const BOOK_DEPTH = 4;

/** Bluma hikâye kartı geometrileri: fiziksel kitap kapağı + okuma kimliği. */
export const storyCardStyles = StyleSheet.create({
  // — Portre raf kartı —
  bookFrame: {
    width: '100%',
    position: 'relative',
  },
  bookDepth: {
    position: 'absolute',
    top: BOOK_DEPTH, left: BOOK_DEPTH, right: 0, bottom: 0,
    borderRadius: Radius.md,
  },
  portraitCover: { position: 'absolute', top: 0, left: 0, right: BOOK_DEPTH },
  caption: { marginTop: Spacing.sm, gap: Spacing.xxs },
  captionTitle: { minHeight: 46 },

  // — Öne çıkan kart (feature) —
  // Kapak 2:3 dikey solda, künye sağda (yatay 16:10 vitrin kalktı).
  featureWrap: { paddingHorizontal: Spacing.screenX, flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.lg },
  featureMedia: { width: 128 },
  featureBody: { flex: 1, minWidth: 0, gap: Spacing.xs },
  featureMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  featureStats: { marginTop: Spacing.xs },
  metrics: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
