import type { AudioPlayer } from 'expo-audio';

const STEP_MS = 40;

/**
 * Oynatıcının sesini `ms` içinde `to`ya taşır (kare başına değil, 40 ms'lik
 * adımlarla: ses için yeterince pürüzsüz). Dönen fonksiyon geçişi yarıda keser.
 * Oynatıcı bu arada serbest bırakılmışsa sessizce durur.
 */
export function fadeVolume(player: AudioPlayer, to: number, ms: number, done?: () => void): () => void {
  const from = player.volume;
  const start = Date.now();
  const timer = setInterval(() => {
    const progress = ms <= 0 ? 1 : Math.min(1, (Date.now() - start) / ms);
    try {
      player.volume = from + (to - from) * progress;
    } catch {
      clearInterval(timer);
      return;
    }
    if (progress >= 1) {
      clearInterval(timer);
      done?.();
    }
  }, STEP_MS);
  return () => clearInterval(timer);
}
