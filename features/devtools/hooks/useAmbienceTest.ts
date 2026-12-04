import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';

// CC0: ffmpeg ile üretilmiş 20 sn kahverengi gürültü (assets/sounds/ambience-test.m4a).
const AMBIENCE = require('@/assets/sounds/ambience-test.m4a');

/** Ambiyans testi: döngüde çalan yerel ses, ses seviyesi ve kilit ekranı kontrolü. */
export function useAmbienceTest() {
  const player = useAudioPlayer(AMBIENCE);
  const status = useAudioPlayerStatus(player);
  const [volume, setVolumeState] = useState(0.6);
  const [lockScreen, setLockScreenState] = useState(false);

  const play = () => {
    player.loop = true;
    player.volume = volume;
    player.play();
  };
  const stop = () => {
    player.pause();
    void player.seekTo(0);
  };
  const setVolume = (value: number) => {
    setVolumeState(value);
    player.volume = value;
  };
  const setLockScreen = (on: boolean) => {
    setLockScreenState(on);
    player.setActiveForLockScreen(on, { title: 'Bluma ambiyans testi', artist: 'Bluma' });
  };

  return { playing: status.playing, volume, lockScreen, play, stop, setVolume, setLockScreen };
}

export type AmbienceTest = ReturnType<typeof useAmbienceTest>;
