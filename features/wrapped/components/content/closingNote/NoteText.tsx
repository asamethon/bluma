import { Fonts } from '@/constants/tokens';
import { logger } from '@/utils/logger';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import type { WrappedTheme } from '../../../theme';
import type { WrappedClosingNote } from '../../../types';
import { easeOut, phase } from './frame';

/**
 * Düğme bağlantıyı sistem tarayıcısında (Safari / Chrome) açar; uygulama içi
 * tarayıcı bilerek kullanılmaz (Apple bağış kuralı).
 */
const openInBrowser = (url: string) => {
  Linking.openURL(url).catch(error => logger.warn('Wrapped notu bağlantısı açılamadı', error));
};

/** Tasarım: başlık 30/39, gövde 18/27; en uzun düzende 24/31, 16/24. Kısa not tek başına 34. */
const SIZES = { full: { title: 30, body: 18 }, compact: { title: 24, body: 16 }, headline: 34 } as const;

/** Ortak metin bloğu: başlık, gövde, düğme ve "Sistem tarayıcısında açılır". Opaklık + 8 pt yukarı, 0,9 sn gecikme. */
export function NoteText({ note, theme, s, compact, headline, time }: {
  note: WrappedClosingNote;
  theme: WrappedTheme;
  s: number;
  compact: boolean;
  headline: boolean;
  time: SharedValue<number>;
}) {
  const { t } = useTranslation();
  const enter = useAnimatedStyle(() => {
    const p = phase(time, 900, 400, easeOut);
    return { opacity: p, transform: [{ translateY: 8 * s * (1 - p) }] };
  });
  const size = compact ? SIZES.compact : SIZES.full;
  const cta = note.cta;

  if (headline) {
    return (
      <Animated.View pointerEvents="box-none" style={[styles.block, enter]}>
        <Text style={[styles.title, { fontSize: SIZES.headline * s, lineHeight: SIZES.headline * s * 1.3, color: theme.ink }]}>{note.body}</Text>
      </Animated.View>
    );
  }
  return (
    <Animated.View pointerEvents="box-none" style={[styles.block, { gap: 14 * s }, enter]}>
      {note.title ? (
        <Text accessibilityRole="header" style={[styles.title, { fontSize: size.title * s, lineHeight: size.title * s * 1.3, maxWidth: 384 * s, color: theme.ink }]}>
          {note.title}
        </Text>
      ) : null}
      <Text style={[styles.body, { fontSize: size.body * s, lineHeight: size.body * s * 1.5, maxWidth: 384 * s, color: theme.sub }]}>{note.body}</Text>
      {cta ? (
        <View pointerEvents="box-none" style={[styles.ctaWrap, { gap: 8 * s, marginTop: 8 * s }]}>
          <Pressable
            onPress={() => openInBrowser(cta.url)}
            accessibilityRole="link"
            accessibilityHint={t('wrapped.note.ctaHint')}
            style={({ pressed }) => [styles.cta, {
              height: 48 * s, paddingHorizontal: 18 * s, gap: 8 * s, backgroundColor: theme.button,
              borderWidth: theme.light ? 1.5 : 0, borderColor: theme.ink, opacity: pressed ? 0.7 : 1,
            }]}
          >
            <Text numberOfLines={1} style={[styles.ctaText, { fontSize: 15 * s, lineHeight: 20 * s, color: theme.buttonInk }]}>
              {cta.label ?? t('wrapped.note.cta')}
            </Text>
            <Ionicons name="arrow-up-outline" size={18 * s} color={theme.buttonInk} style={styles.arrow} />
          </Pressable>
          <Text style={[styles.caption, { fontSize: 12 * s, lineHeight: 16 * s, color: theme.sub }]} importantForAccessibility="no" accessibilityElementsHidden>
            {t('wrapped.note.ctaHint')}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center' },
  title: { fontFamily: Fonts.serifSemiBold, textAlign: 'center' },
  body: { fontFamily: Fonts.serifRegular, textAlign: 'center' },
  ctaWrap: { alignItems: 'center' },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  ctaText: { fontFamily: Fonts.sansSemiBold },
  caption: { fontFamily: Fonts.sans, textAlign: 'center' },
  /** Tasarımdaki ↗ ok: yukarı ok 45° döndürülmüş. */
  arrow: { transform: [{ rotate: '45deg' }] },
});
