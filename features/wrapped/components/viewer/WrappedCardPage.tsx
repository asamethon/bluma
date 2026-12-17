import { Fonts } from '@/constants/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { WrappedTheme } from '../../theme';
import type { WrappedClosingNote } from '../../types';
import type { CardModel } from '../../utils/cardModel';
import { ClosingNoteCard } from '../content/closingNote/ClosingNoteCard';
import { WrappedContent } from '../content/WrappedContent';

/** Tasarım çerçevesi 440pt; daha dar ekranlarda içerik orantılı küçülür. */
export const contentScale = (width: number) => Math.min(1, width / 440);

export function WrappedCardPage({ model, note, theme, reduceMotion, paused, onBack, onNext, onHold, onShare }: {
  model: CardModel;
  /** Kapanış notu kartı: model yerine dayanışma kartı çizilir; Paylaş yalnız `note.shareable` ise. */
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
      {note ? null : (
        <View style={[styles.content, { top: insets.top + 88, bottom: insets.bottom + 90, paddingHorizontal: 28 * s }]}>
          <WrappedContent model={model} theme={theme} s={s} countUp={!reduceMotion} enter={!reduceMotion} />
        </View>
      )}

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

      {/* Not kartı dokunma katmanının üstünde: yalnız düğmesi dokunuş alır. */}
      {note ? <ClosingNoteCard note={note} theme={theme} reduceMotion={reduceMotion} /> : null}
      {!note || note.shareable ? (
        <Pressable
          onPress={onShare}
          accessibilityRole="button"
          // Tatreez notunda düğme zemini saydam (kenarlıklı bağlantı düğmesi); Paylaş hafif dolgulu kalır.
          style={({ pressed }) => [styles.share, {
            bottom: insets.bottom + 14, opacity: pressed ? 0.7 : 1,
            backgroundColor: theme.button === 'transparent' ? theme.track : theme.button,
          }]}
        >
          <Ionicons name="share-outline" size={20} color={theme.buttonInk} />
          <Text style={[styles.shareText, { color: theme.buttonInk }]}>{t('wrapped.viewer.share')}</Text>
        </Pressable>
      ) : null}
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
