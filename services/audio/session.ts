import { type AudioMode, setAudioModeAsync } from 'expo-audio';
import { Platform } from 'react-native';

type Mode = Partial<AudioMode>;

/**
 * Hiç kurulmamış oturumun karşılığı. iOS'ta sistem varsayılanı soloAmbient
 * (sessiz anahtara uyar, başkasını susturur); Android'de expo-audio'nun
 * başlangıcı (sessizde çalar, odak ister).
 */
const SYSTEM_DEFAULT: Mode = Platform.OS === 'ios'
  ? { playsInSilentMode: false, interruptionMode: 'doNotMix', allowsRecording: false, shouldPlayInBackground: false }
  : { playsInSilentMode: true, interruptionMode: 'doNotMix', shouldPlayInBackground: false };

let current: Mode = SYSTEM_DEFAULT;

/**
 * Ses oturumunu kurar ve hatırlar. expo-audio'da "şu anki mod" okunamıyor;
 * geçici bir mod kuran yer (Wrapped müziği) çıkarken öncekini buradan geri yükler.
 * Uygulamada oturum kuran her yer bunu kullanmalı.
 */
export function setAppAudioMode(mode: Mode): Promise<void> {
  current = mode;
  return setAudioModeAsync(mode);
}

export const currentAppAudioMode = (): Mode => current;
