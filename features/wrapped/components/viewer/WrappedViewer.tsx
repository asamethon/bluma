import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { DeckCard } from '../../hooks/useWrappedDeck';
import { useWrappedEvents } from '../../hooks/useWrappedEvents';
import { useWrappedMusic } from '../../hooks/useWrappedMusic';
import { useWrappedPlayback } from '../../hooks/useWrappedPlayback';
import { useWrappedShareAll } from '../../hooks/useWrappedShareAll';
import { cardTheme, WrappedColors } from '../../theme';
import { contentCards, shareableCards } from '../../utils/noteShare';
import { cardEnter, cardExit } from '../content/motion';
import { ShareCaptureHost } from '../share/ShareCaptureHost';
import { WrappedShareSheet } from '../share/WrappedShareSheet';
import { WrappedCardPage } from './WrappedCardPage';
import { WrappedChrome } from './WrappedChrome';
import { WrappedClosing } from './WrappedClosing';

/** Aşağı 120pt kaydırma kapatır. */
const DISMISS_DISTANCE = 120;
const CLOSING_THEME = cardTheme('closing');

/** Kapanıştaki üç kart: destenin renkli zeminlerinden (kâğıt/gece hariç). */
function stackColors(deck: DeckCard[]): [string, string, string] {
  const vivid = deck.map(card => card.theme.bg).filter(bg => ![WrappedColors.paper, WrappedColors.night, WrappedColors.nightRaised, WrappedColors.nightPurple].includes(bg as never));
  const pick = [...vivid, '#4363D8', WrappedColors.honey, WrappedColors.purple];
  // Tasarımdaki gibi: solda tür mavisi, ortada bal, sağda mor (ilk üç canlı zeminin tersi).
  return [pick[2], pick[1], pick[0]];
}

/** Tam ekran, Instagram hikâyesi gibi: ilerleme, dokunarak gezinme, basılı tut, aşağı kaydır. */
export function WrappedViewer({ deck, autoAdvance, start, username, newcomer, visited, measure, onStartReading, onClose }: {
  deck: DeckCard[];
  autoAdvance: boolean;
  /** Açılış kartı (geliştirme demosu için). */
  start?: number;
  username: string;
  /** 0-1 hikâye: kapanış okumaya çağırır, "Tümünü paylaş" yok. */
  newcomer: boolean;
  /** Uğranan hikâye sayısı (yeni gelen kapanış cümlesi için). */
  visited: number;
  /** Ölçüm olayları atılsın mı (demoda hayır). */
  measure: boolean;
  onStartReading: () => void;
  onClose: () => void;
}) {
  const playback = useWrappedPlayback(deck.map(item => item.duration), autoAdvance, start);
  // Not kartı (varsa, her zaman son) ölçümde sayılmaz: açılış/bitirme notsuz akışla aynı.
  // Paylaşıma ise `shareable` açıksa son görsel olarak girer.
  const shareable = shareableCards(deck);
  useWrappedEvents(playback.index, contentCards(deck).length, newcomer, measure);
  const music = useWrappedMusic(playback.paused);
  const shareAll = useWrappedShareAll(shareable);
  const [sharing, setSharing] = useState<number | null>(null);
  // Yazar adı anahtarı oturum boyu hatırlanır; "Tümünü paylaş" da bunu kullanır.
  const [showAuthor, setShowAuthor] = useState(true);
  const drag = useSharedValue(0);
  const card = playback.closing ? null : deck[playback.index];
  const theme = card?.theme ?? CLOSING_THEME;

  const pan = Gesture.Pan()
    .activeOffsetY(16)
    .failOffsetY(-16)
    .failOffsetX([-24, 24])
    .onUpdate(event => { drag.value = Math.max(0, event.translationY); })
    .onEnd(event => {
      if (event.translationY > DISMISS_DISTANCE) runOnJS(onClose)();
      else drag.value = withTiming(0, { duration: 180 });
    });
  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: drag.value }],
    opacity: 1 - Math.min(0.4, drag.value / 600),
  }));

  const openShare = () => {
    playback.hold('sheet', true);
    setSharing(playback.index);
  };
  const closeShare = () => {
    setSharing(null);
    playback.hold('sheet', false);
  };

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.root, { backgroundColor: theme.bg }, dragStyle]}>
        <StatusBar style={theme.light ? 'dark' : 'light'} />
        {/* Kartlar arası çapraz geçiş; hareketi azalt açıksa doğrudan değişir. */}
        <Animated.View
          key={playback.index}
          style={StyleSheet.absoluteFill}
          entering={playback.reduceMotion ? undefined : cardEnter}
          exiting={playback.reduceMotion ? undefined : cardExit}
        >
          {card ? (
            <WrappedCardPage
              model={card.model}
              note={card.note}
              theme={card.theme}
              reduceMotion={playback.reduceMotion}
              paused={playback.paused}
              onBack={playback.prev}
              onNext={playback.next}
              onHold={playback.hold}
              onShare={openShare}
            />
          ) : (
            <View style={styles.root}>
              <WrappedClosing
                count={shareable.length}
                newcomer={newcomer}
                visited={visited}
                colors={stackColors(deck)}
                saving={shareAll.progress}
                onShareAll={shareAll.run}
                onReplay={playback.replay}
                onStartReading={onStartReading}
                onClose={onClose}
              />
            </View>
          )}
        </Animated.View>
        <WrappedChrome
          count={deck.length}
          index={playback.index}
          progress={playback.progress}
          autoAdvance={playback.timed}
          theme={theme}
          onClose={onClose}
          muted={music.muted}
          onToggleMuted={music.toggleMuted}
        />
        <WrappedShareSheet
          deck={shareable}
          index={sharing}
          username={username}
          showAuthor={showAuthor}
          onShowAuthor={setShowAuthor}
          onClose={closeShare}
        />
        {shareAll.card ? (
          <ShareCaptureHost captureRef={shareAll.ref} card={shareAll.card} username={username} hideAuthor={!showAuthor} />
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
