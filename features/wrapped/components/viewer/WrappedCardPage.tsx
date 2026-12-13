import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WrappedTheme } from '../../theme';
import type { WrappedClosingNote } from '../../types';
import type { CardModel } from '../../utils/cardModel';
import { logger } from '@/utils/logger';
import { ClosingNoteContent } from '../content/ClosingNoteContent';
import { WrappedContent } from '../content/WrappedContent';

/** Tasarım çerçevesi 440pt; daha dar ekranlarda içerik orantılı küçülür. */
export const contentScale = (width: number) => Math.min(1, width / 440);

/**
 * Not düğmesi bağlantıyı sistem tarayıcısında (Safari / Chrome) açar; uygulama
 * içi tarayıcı bilerek kullanılmaz (Apple bağış kuralı).
 */
const openInBrowser = (url: string) => {
  Linking.openURL(url).catch(error => logger.warn('Wrapped notu bağlantısı açılamadı', error));
};

export function WrappedCardPage({ model, note, theme, reduceMotion, paused, onBack, onNext, onHold, onShare }: {
  model: CardModel;
  /** Kapanış notu kartı: model yerine not çizilir, Paylaş yok, varsa bağlantı düğmesi. */
  note: WrappedClosingNote | null;
  theme: WrappedTheme;
  reduceMotion: boolean;
  paused: boolean;
  onBack: () => void;
  onNext: () => void;
  onHold: (reason: 'press' | 'pill', on: boolean) => void;
  onShare: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const s = contentScale(width);

  return (
    <View style={[styles.page, { backgroundColor: theme.bg }]}>
      {/* Hareketi azalt: öğeler doğrudan, sayılar son değerinde. */}
      <View style={[styles.content, { top: insets.top + 88, bottom: insets.bottom + 90, paddingHorizontal: 28 * s }]}>
        {note ? (
          <ClosingNoteContent note={note} theme={theme} s={s} enter={!reduceMotion} />
        ) : (
          <WrappedContent model={model} theme={theme} s={s} countUp={!reduceMotion} enter={!reduceMotion} />
        )}
      </View>

      {/* Sol %30 geri, sağ %70 ileri; basılı tutunca duraklar. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={() => onHold('press', true)}
        onPressOut={() => { onHold('press', false); onHold('pill', false); }}
        delayLongPress={250}
        onLongPress={() => onHold('pill', true)}
        onPress={event => (event.nativeEvent.locationX < width * 0.3 ? onBack() : onNext())}
        accessibilityRole="adjustable"
        accessibilityActions={[{ name: 'increment', label: t('wrapped.viewer.next') }, { name: 'decrement', label: t('wrapped.viewer.back') }]}
        onAccessibilityAction={event => (event.nativeEvent.actionName === 'increment' ? onNext() : onBack())}
      />

      {paused ? (
        <View style={[styles.pausedPill, { top: insets.top + 68 }]} pointerEvents="none">
          <Ionicons name="pause" size={12} color="#FFFFFF" />
          <Text style={styles.pausedText}>{t('wrapped.viewer.paused')}</Text>
        </View>
      ) : null}

      {note?.cta ? (
        <Pressable
          onPress={() => openInBrowser(note.cta!.url)}
          accessibilityRole="link"
          accessibilityHint={t('wrapped.note.ctaHint')}
          style={({ pressed }) => [styles.share, { bottom: insets.bottom + 14, backgroundColor: theme.button, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.shareText, { color: theme.buttonInk }]} numberOfLines={1}>{note.cta.label ?? t('wrapped.note.cta')}</Text>
          <Ionicons name="open-outline" size={18} color={theme.buttonInk} />
        </Pressable>
      ) : note ? null : (
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          style={({ pressed }) => [styles.share, { bottom: insets.bottom + 14, backgroundColor: theme.button, opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="share-outline" size={20} color={theme.buttonInk} />
          <Text style={[styles.shareText, { color: theme.buttonInk }]}>{t('wrapped.viewer.share')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { position: 'absolute', left: 0, right: 0, justifyContent: 'center' },
  pausedPill: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(18,17,22,0.85)', zIndex: 3,
  },
  pausedText: { fontFamily: Fonts.sansSemiBold, fontSize: 13, lineHeight: 18, color: '#FFFFFF' },
  share: {
    position: 'absolute', left: 20, right: 20, height: 52, borderRadius: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8, zIndex: 3,
  },
  shareText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, lineHeight: 22 },
});
