import { BloomMark } from '@/components/ui';
import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useWrappedEntry } from '../../hooks/useWrappedEntry';
import { upperTr } from '../../utils/resolveCopy';
import { WrappedColors } from '../../theme';
import { WrappedToast } from '../WrappedToast';
import { WrappedGuestGate } from './WrappedGuestGate';

/** Sağdaki küçük kapak yığını: mavi, bal, gül (40×64, ±10°). */
const MINI = [
  { color: '#4363D8', left: 0, top: 10, rotate: '-10deg' },
  { color: WrappedColors.honey, left: 20, top: 2, rotate: '0deg' },
  { color: WrappedColors.rose, left: 40, top: 10, rotate: '10deg' },
] as const;

/**
 * Ana sayfa "Senin 2026'n hazır" kartı. Üyeye özet hazırsa, misafire pencere
 * açıkken görünür; "×" bu sezon gizler (üyeye "Profil'inde bulabilirsin" notu
 * düşer: giriş Profil'de kalır). Görünmüyorsa hiçbir şey çizmez.
 */
export function WrappedEntryCard() {
  const { t } = useTranslation();
  const entry = useWrappedEntry();
  if (!entry.visible) {
    // "×"tan sonra kartın yerinde kısa not; süre dolunca hiçbir şey çizilmez.
    return entry.hint ? <WrappedToast icon="person-outline" title={t('wrapped.entry.movedToProfile')} style={styles.hint} /> : null;
  }

  const title = t(entry.guest ? 'wrapped.entry.guestTitle' : 'wrapped.entry.title');
  const sub = entry.guest
    ? t('wrapped.entry.guestSub')
    : t(entry.newcomer ? 'wrapped.entry.subNew' : 'wrapped.entry.sub', { count: entry.count });
  return (
    <>
      {/* "×" açma düğmesinin İÇİNDE olursa VoiceOver onu ayrı göremez: kardeşler. */}
      <View style={styles.card}>
        <Pressable
          onPress={entry.open}
          accessibilityRole="button"
          accessibilityLabel={title}
          style={({ pressed }) => [styles.open, { opacity: pressed ? 0.9 : 1 }]}
        >
          <View style={styles.text}>
            <View style={styles.eyebrowRow}>
              <BloomMark size={14} color="#FFFFFF" coreColor={WrappedColors.honey} />
              <Text style={styles.eyebrow}>{upperTr(t('wrapped.entry.eyebrow'))}</Text>
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.sub}>{sub}</Text>
          </View>
          <View style={styles.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {MINI.map(c => (
              <View key={c.color} style={[styles.mini, { backgroundColor: c.color, left: c.left, top: c.top, transform: [{ rotate: c.rotate }] }]} />
            ))}
          </View>
        </Pressable>
        <Pressable onPress={entry.hide} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('wrapped.entry.hide')} style={styles.close}>
          <Ionicons name="close" size={14} color="#FFFFFF" />
        </Pressable>
      </View>
      <WrappedGuestGate visible={entry.gate} onClose={entry.closeGate} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { height: 124, marginHorizontal: 20, marginTop: 24, borderRadius: 16, backgroundColor: WrappedColors.purple, overflow: 'hidden' },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 18, paddingLeft: 20, paddingRight: 18 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrow: { fontFamily: Fonts.sansSemiBold, fontSize: 11, lineHeight: 16, letterSpacing: 1.6, color: 'rgba(255,255,255,0.72)' },
  title: { fontFamily: Fonts.serifSemiBold, fontSize: 22, lineHeight: 29, color: '#FFFFFF' },
  sub: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.72)' },
  hint: { alignSelf: 'center', marginTop: 24, marginHorizontal: 20 },
  stack: { width: 78, height: 88 },
  mini: { position: 'absolute', width: 40, height: 64, borderRadius: 6 },
  close: {
    position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center',
  },
});
