import { currentAppAudioMode, setAppAudioMode } from '@/services/audio/session';
import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { fadeVolume } from '../services/musicFade';

// Lisans: docs/LICENSES-AUDIO.md
const SOURCE = require('../../../assets/sounds/wrapped-2026-bg.m4a');

/** Hedef ses (cihazda dinlenip ayarlanacak). */
export const MUSIC_VOLUME = 0.45;
const FADE_IN_MS = 800;
const FADE_OUT_MS = 500;
const MUTE_FADE_MS = 250;

/**
 * Sessiz anahtara uyar (iOS'ta "ambient"), başka uygulamanın sesini kesmez,
 * arka planda çalmaz.
 */
const WRAPPED_MODE = {
  playsInSilentMode: false,
  interruptionMode: 'mixWithOthers',
  shouldPlayInBackground: false,
  allowsRecording: false,
} as const;

/** Ses kapatma tercihi oturum boyu (uygulama kapanana dek); kalıcı yazılmaz. */
let sessionMuted = false;

const subscribeAppState = (onChange: () => void) => {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
};
const appStateNow = () => AppState.currentState;

/**
 * Wrapped arka plan müziği: açılışta yumuşak giriş, döngü; basılı tutunca
 * (duraklatma) durur; uygulama arka plana geçince durur, dönünce yumuşakça
 * sürer; görüntüleyici kapanınca yumuşak çıkış, oynatıcı serbest, önceki ses
 * oturumu geri. Oynatıcı ve geçiş iptali imperatif tutamaçtır (ref).
 */
export function useWrappedMusic(paused: boolean) {
  const [muted, setMuted] = useState(sessionMuted);
  const [ready, setReady] = useState(false);
  const player = useRef<AudioPlayer | null>(null);
  const stopFade = useRef<(() => void) | null>(null);
  const appState = useSyncExternalStore(subscribeAppState, appStateNow);
  const foreground = appState !== 'background' && appState !== 'inactive';
  const shouldPlay = ready && foreground && !paused && !muted;

  // Oynatıcının ömrü = görüntüleyicinin ömrü (dış kaynak).
  useEffect(() => {
    const previous = currentAppAudioMode();
    const instance = createAudioPlayer(SOURCE);
    instance.loop = true;
    instance.volume = 0;
    player.current = instance;
    // Oturum kurulmadan çalarsa önceki kipte (başkasını susturarak) çalardı.
    void setAppAudioMode(WRAPPED_MODE).catch(() => {}).finally(() => setReady(true));
    return () => {
      player.current = null;
      stopFade.current?.();
      fadeVolume(instance, 0, FADE_OUT_MS, () => {
        // remove() iOS'ta yalnız kayıttan siler, çalmayı durdurmaz: sessizce
        // sürer, ses oturumu açık kalırdı. Önce durdur, sonra yerel nesneyi bırak.
        instance.pause();
        instance.release();
        void setAppAudioMode(previous).catch(() => {});
      });
    };
  }, []);

  useEffect(() => {
    const instance = player.current;
    if (!instance) return;
    stopFade.current?.();
    if (shouldPlay) {
      instance.play();
      stopFade.current = fadeVolume(instance, MUSIC_VOLUME, FADE_IN_MS);
    } else if (muted) {
      stopFade.current = fadeVolume(instance, 0, MUTE_FADE_MS, () => instance.pause());
    } else {
      instance.pause();
      // Arka plandan dönüşte yumuşak giriş; basılı tutmada kaldığı seste sürer.
      if (!foreground) instance.volume = 0;
    }
  }, [foreground, muted, shouldPlay]);

  const toggleMuted = () => {
    sessionMuted = !muted;
    setMuted(sessionMuted);
  };
  return { muted, toggleMuted };
}
