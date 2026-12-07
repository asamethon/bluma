import { useAppSelector } from '@/store/hooks';
import type { ReaderMood } from '@/types';
import { useEffect } from 'react';
import { startAmbience } from '../services/ambience/ambienceEngine';
import { dismissMood, loadDismissedMoods } from '../services/ambience/moodDismissals';
import { trackAmbiencePlay, trackMoodSuggestion } from '../services/readerEvents';
import { useReaderFeatures } from './useReaderFeatures';

/**
 * Son "shown" bildirilen bölüm. Okuyucu yeniden bağlanınca ya da görünürlük
 * bir kare gidip gelince (yüklenme, ses durumu) aynı bölüm iki kez sayılmasın;
 * başka bölüme geçip dönünce yeniden sayılır.
 */
let lastShown: string | null = null;

function reportShown(chapterKey: string, mood: ReaderMood) {
  const key = `${chapterKey}:${mood}`;
  if (lastShown === key) return;
  lastShown = key;
  trackMoodSuggestion('shown', mood);
}

/**
 * "Bu bölümün ruh hali" önerisi: ambiyans açık, ayar açık, bölümün ruh hali
 * var, bu bölümde × ile kapatılmamış ve o ses zaten çalmıyorsa görünür.
 * `chapterKey`: kalıcı bölüm kimliği (demo verisinde kimliksiz bölüm için yedek).
 */
export function useMoodSuggestion(chapterKey: string | null, mood: ReaderMood | null) {
  const { ambience } = useReaderFeatures();
  const enabled = useAppSelector(state => state.preferences.moodSuggestion);
  const loaded = useAppSelector(state => state.readerAudio.dismissedLoaded);
  const dismissed = useAppSelector(state => (chapterKey ? state.readerAudio.dismissedMoods.includes(chapterKey) : false));
  const playing = useAppSelector(state => (mood ? !!state.readerAudio.ambience[mood] : false));
  const wanted = ambience && enabled && !!mood && !!chapterKey;
  const visible = wanted && loaded && !dismissed && !playing;

  useEffect(() => {
    // Kapatılan bölümler listesi cihazdan bir kez okunur (idempotent).
    if (wanted) void loadDismissedMoods();
  }, [wanted]);

  useEffect(() => {
    if (visible && mood && chapterKey) reportShown(chapterKey, mood);
  }, [chapterKey, mood, visible]);

  return {
    visible,
    start: () => {
      if (!mood) return;
      trackMoodSuggestion('start', mood);
      trackAmbiencePlay(mood, 'mood');
      void startAmbience(mood);
    },
    dismiss: () => {
      if (!mood || !chapterKey) return;
      trackMoodSuggestion('dismiss', mood);
      dismissMood(chapterKey);
    },
  };
}
