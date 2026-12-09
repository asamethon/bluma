import { useCallback, useReducer, useRef } from 'react';
import { Animated, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';
import type { ParagraphTarget } from '../utils/paragraphComments';

export type ReaderOverlay = 'settings' | 'sound' | 'songPath' | 'songPathPlay' | 'appleConnect' | 'chapters' | 'report' | 'list' | 'share' | null;

/**
 * `youtubeOffscreen`: metinle kayan YouTube oynatıcısı ekrandan çıktı (MusicBar onun yerine görünür).
 * `paragraph`: açık paragraf yorumları sayfasının satırı (PR 3.10).
 */
type State = {
  chromeVisible: boolean; overlay: ReaderOverlay; youtubeOffscreen: boolean; paragraph: ParagraphTarget | null;
  /** Bildirimden gelişte kayılacak görsel paragraf (yeri ölçülünce temizlenir). */
  focusParagraph: number | null;
};
type Action =
  | { type: 'chrome'; value: boolean }
  | { type: 'overlay'; value: ReaderOverlay }
  | { type: 'paragraph'; value: ParagraphTarget | null }
  | { type: 'focus'; value: number | null }
  | { type: 'youtube'; value: boolean };

const initialState: State = { chromeVisible: true, overlay: null, youtubeOffscreen: false, paragraph: null, focusParagraph: null };
const reducer = (state: State, action: Action): State => {
  if (action.type === 'chrome') return { ...state, chromeVisible: action.value };
  if (action.type === 'overlay') return { ...state, overlay: action.value };
  if (action.type === 'paragraph') return { ...state, paragraph: action.value };
  if (action.type === 'focus') return { ...state, focusParagraph: action.value };
  return state.youtubeOffscreen === action.value ? state : { ...state, youtubeOffscreen: action.value };
};

/** Yön değişimini gürültüden ayıran eşik: parmağın küçük titremesi çubukları oynatmaz. */
const DIRECTION_THRESHOLD = 28;
/** Oynatıcının bundan azı görünüyorsa ekrandan çıkmış sayılır. */
const PLAYER_PEEK = 48;

export function useReaderUi(safeTop: number) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const chromeAnimation = useRef(new Animated.Value(1)).current;
  /** Okuma ilerlemesi: her karede state yazmamak için Animated değer. */
  const progress = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);
  // Kaydırma defteri — imperative bir sistemin (ScrollView) konumu, render girdisi değil.
  // `player`: YouTube alanının içerikteki konumu (onLayout), görünürlük hesabı için.
  const scrollLog = useRef({ offset: 0, anchor: 0, viewport: 0, player: { y: 0, height: 0 } });
  const chromeHeight = safeTop + 52;

  /** Oynatıcı ekranda mı? Yalnız değişince render tetikler (reducer aynı state'i döndürür). */
  const checkPlayer = useCallback(() => {
    const { offset, viewport, player } = scrollLog.current;
    const off = player.height > 0 && viewport > 0
      && (player.y + player.height - PLAYER_PEEK < offset + chromeHeight || player.y + PLAYER_PEEK > offset + viewport);
    dispatch({ type: 'youtube', value: off });
  }, [chromeHeight]);

  const setChrome = useCallback((visible: boolean) => {
    dispatch({ type: 'chrome', value: visible });
    Animated.timing(chromeAnimation, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [chromeAnimation]);

  const toggleChrome = useCallback(() => {
    setChrome(!state.chromeVisible);
  }, [setChrome, state.chromeVisible]);

  /**
   * Tek kaydırma dinleyicisi: ilerleme şeridini besler ve çubukları yönetir.
   * Aşağı okurken arayüz çekilir, yukarı dönüşte ya da sayfa başında geri gelir.
   */
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const scrollable = contentSize.height - layoutMeasurement.height;
    progress.setValue(scrollable > 0 ? Math.max(0, Math.min(1, contentOffset.y / scrollable)) : 0);

    const y = contentOffset.y;
    const log = scrollLog.current;
    const goingUp = y < log.offset;
    log.offset = y;
    log.viewport = layoutMeasurement.height;
    checkPlayer();
    if (y <= chromeHeight) {
      log.anchor = y;
      if (!state.chromeVisible) setChrome(true);
      return;
    }
    if (Math.abs(y - log.anchor) < DIRECTION_THRESHOLD) return;
    log.anchor = y;
    if (goingUp !== state.chromeVisible) setChrome(goingUp);
  }, [checkPlayer, chromeHeight, progress, setChrome, state.chromeVisible]);

  const scrollToTop = useCallback(() => {
    Object.assign(scrollLog.current, { offset: 0, anchor: 0 });
    progress.setValue(0);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    setChrome(true);
    checkPlayer();
  }, [checkPlayer, progress, setChrome]);

  /** YouTube alanının içerikteki yeri değişti (açıldı, boyu değişti, bölüm değişti). */
  const setPlayerFrame = useCallback((y: number, height: number) => {
    scrollLog.current.player = { y, height };
    checkPlayer();
  }, [checkPlayer]);

  /** MusicBar'da ada / kapağa dokunuş: okuyucu oynatıcının olduğu yere kayar. */
  const scrollToPlayer = useCallback(() => {
    const { player } = scrollLog.current;
    scrollRef.current?.scrollTo({ y: Math.max(0, player.y - chromeHeight - 12), animated: true });
  }, [chromeHeight]);

  /** Hedef paragraf ölçüldü: üst çubuğun hemen altına kayar. */
  const focusLayout = useCallback((event: LayoutChangeEvent) => {
    event.currentTarget.measureInWindow((_x, y) => {
      scrollRef.current?.scrollTo({ y: Math.max(0, scrollLog.current.offset + y - chromeHeight - 16), animated: false });
      dispatch({ type: 'focus', value: null });
    });
  }, [chromeHeight]);

  return {
    ...state,
    chromeAnimation,
    chromeHeight,
    handleScroll,
    progress,
    scrollRef,
    closeOverlay: useCallback(() => dispatch({ type: 'overlay', value: null }), []),
    openOverlay: useCallback((value: Exclude<ReaderOverlay, null>) => dispatch({ type: 'overlay', value }), []),
    openParagraph: useCallback((value: ParagraphTarget) => dispatch({ type: 'paragraph', value }), []),
    closeParagraph: useCallback(() => dispatch({ type: 'paragraph', value: null }), []),
    focusLayout,
    focusOn: useCallback((paragraph: number) => dispatch({ type: 'focus', value: paragraph }), []),
    scrollToPlayer,
    scrollToTop,
    setPlayerFrame,
    toggleChrome,
  };
}
