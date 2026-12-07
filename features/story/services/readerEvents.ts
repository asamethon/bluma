import type { ReaderMood } from '@/types';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';

// Okuyucu ölçümü (docs/V4-FAZ3-PLANI.md §11). Fire-and-forget, kişisel veri yok.
const log = (name: string, params: Record<string, string | number>) => {
  logEvent(getAnalytics(), name, params).catch(() => {});
};

/** `ambience_play`: bir ambiyans sesi başlatıldı. */
export function trackAmbiencePlay(sound: ReaderMood, source: 'mood' | 'panel', withSong: boolean) {
  log('ambience_play', { sound, src: source, with_song: withSong ? 1 : 0 });
}

/** `mood_suggestion`: bölüm ruh hali önerisi gösterildi, başlatıldı ya da kapatıldı. */
export function trackMoodSuggestion(action: 'shown' | 'start' | 'dismiss', mood: ReaderMood) {
  log('mood_suggestion', { action, mood });
}

/** `sound_panel_open`: Ses paneli açıldı. */
export function trackSoundPanelOpen(source: 'top_bar' | 'music_bar') {
  log('sound_panel_open', { src: source });
}
