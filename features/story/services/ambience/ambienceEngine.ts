import { store } from '@/store';
import { clearAmbience, setAmbienceChannel, setAmbienceVolume } from '@/store/slices/readerAudioSlice';
import type { ReaderMood } from '@/types';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { enterReaderAudioSession } from '../readerAudioSession';
import { resolveAmbienceSource } from './ambienceFiles';

/**
 * Ambiyans karıştırıcısı: ses başına bir döngü oynatıcısı, birden fazlası
 * birlikte çalar. Oynatıcılar bileşenlere bağlı değil (bölüm değişince ses
 * sürer); okuyucudan çıkışta `stopAllAmbience` hepsini kısarak kapatır.
 * Kilit ekranı oynatıcısı yok (karar §0-1): oturum `mixWithOthers`.
 */
const players = new Map<ReaderMood, AudioPlayer>();
/** Her başlatma/durdurma sayacı ilerletir: geç biten hazırlık eski isteği çalmaz. */
const generations = new Map<ReaderMood, number>();
const bump = (sound: ReaderMood) => {
  const next = (generations.get(sound) ?? 0) + 1;
  generations.set(sound, next);
  return next;
};
const FADE_MS = 600;
const FADE_STEPS = 12;

const channelOf = (sound: ReaderMood) => store.getState().readerAudio.ambience[sound];

export async function startAmbience(sound: ReaderMood): Promise<boolean> {
  if (channelOf(sound)) return true;
  const generation = bump(sound);
  store.dispatch(setAmbienceChannel({ sound, channel: 'loading' }));
  try {
    await enterReaderAudioSession();
    const source = await resolveAmbienceSource(sound);
    // Hazırlanırken kapatıldıysa (anahtar ya da "Hepsini durdur") çalmaya başlama.
    if (generations.get(sound) !== generation) return false;
    const player = createAudioPlayer(source);
    player.loop = true;
    player.volume = store.getState().readerAudio.volumes[sound];
    player.play();
    players.set(sound, player);
    store.dispatch(setAmbienceChannel({ sound, channel: 'playing' }));
    return true;
  } catch {
    if (generations.get(sound) === generation) store.dispatch(setAmbienceChannel({ sound, channel: null }));
    return false;
  }
}

function release(sound: ReaderMood) {
  const player = players.get(sound);
  players.delete(sound);
  if (!player) return;
  player.pause();
  player.remove();
}

export function stopAmbience(sound: ReaderMood) {
  bump(sound);
  release(sound);
  store.dispatch(setAmbienceChannel({ sound, channel: null }));
}

/**
 * Sürüklerken: yalnız çalan sesin seviyesi değişir, store'a yazılmaz
 * (kaydırıcı bunu seyreltilmiş aralıkla çağırır). Bırakınca changeAmbienceVolume.
 */
export function previewAmbienceVolume(sound: ReaderMood, volume: number) {
  const player = players.get(sound);
  if (player) player.volume = Math.min(1, Math.max(0, volume));
}

export function changeAmbienceVolume(sound: ReaderMood, volume: number) {
  store.dispatch(setAmbienceVolume({ sound, volume }));
  const player = players.get(sound);
  if (player) player.volume = store.getState().readerAudio.volumes[sound];
}

/** Hepsini durdurur; `fade` ile ~0,6 sn'de kısarak (hikâyeden çıkış). */
export function stopAllAmbience({ fade = false } = {}) {
  Object.keys(store.getState().readerAudio.ambience).forEach(sound => bump(sound as ReaderMood));
  store.dispatch(clearAmbience());
  const fading = [...players.entries()];
  players.clear();
  if (!fade) {
    fading.forEach(([, player]) => { player.pause(); player.remove(); });
    return;
  }
  const start = fading.map(([, player]) => player.volume);
  let step = 0;
  const timer = setInterval(() => {
    step += 1;
    fading.forEach(([, player], index) => { player.volume = start[index] * (1 - step / FADE_STEPS); });
    if (step < FADE_STEPS) return;
    clearInterval(timer);
    fading.forEach(([, player]) => { player.pause(); player.remove(); });
  }, FADE_MS / FADE_STEPS);
}
