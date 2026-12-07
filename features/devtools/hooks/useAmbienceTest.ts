import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';

// CC0: ffmpeg ile üretilmiş 20 sn kahverengi gürültü (assets/sounds/ambience-test.m4a).
const AMBIENCE = require('@/assets/sounds/ambience-test.m4a');

/** Ambiyans testi: döngüde çalan yerel ses ve ses seviyesi. Kilit ekranı oynatıcısı yok (karar §0-1). */
export function useAmbienceTest() {
  const player = useAudioPlayer(AMBIENCE);
  const status = useAudioPlayerStatus(player);
  const [volume, setVolumeState] = useState(0.6);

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

  return { playing: status.playing, volume, play, stop, setVolume };
}

export type AmbienceTest = ReturnType<typeof useAmbienceTest>;
