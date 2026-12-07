import type { MusicAuthorization, MusicPlaybackStatus } from '@/modules/bluma-music-kit';
import type { AppleMusicFake } from '@/store/slices/readerSongSlice';

/**
 * Simülatörde MusicKit çalmaz: Native testler › "Apple Music sahte durumu"
 * seçilince okuyucu bu sahte istemciyle konuşur. Yalnız iç build'de seçilebilir.
 * Çalma süresi saatle ilerler; bitince durur.
 */
const DURATION = 191;

let mode: AppleMusicFake = 'off';
let auth: MusicAuthorization = 'notDetermined';
let startedAt = 0;
let offset = 0;
let playing = false;
const listeners = new Set<(status: MusicPlaybackStatus) => void>();

const position = () => Math.min(DURATION, offset + (playing ? (Date.now() - startedAt) / 1000 : 0));
const emit = (status: MusicPlaybackStatus) => listeners.forEach(listener => listener(status));

export function resetFakeMusicKit(next: AppleMusicFake) {
  mode = next;
  auth = next === 'connect' || next === 'connectDeny' ? 'notDetermined' : 'authorized';
  playing = false;
  offset = 0;
}

export const fakeMusicKit = {
  authorizationStatus: async () => auth,
  requestAuthorization: async () => {
    if (auth === 'notDetermined') auth = mode === 'connectDeny' ? 'denied' : 'authorized';
    return auth;
  },
  subscriptionStatus: async () => ({ canPlayCatalogContent: mode !== 'noSubscription', canBecomeSubscriber: mode === 'noSubscription' }),
  canPlay: async () => mode !== 'notInRegion',
  progress: async () => {
    const time = position();
    if (playing && time >= DURATION) {
      playing = false;
      offset = 0;
      emit('stopped');
    }
    return { time, duration: DURATION };
  },
  play: async () => {
    offset = 0;
    startedAt = Date.now();
    playing = true;
    emit('playing');
    return true;
  },
  pause: async () => {
    offset = position();
    playing = false;
    emit('paused');
  },
  stop: async () => {
    playing = false;
    offset = 0;
    emit('stopped');
  },
  onPlaybackStateChange: (listener: (status: MusicPlaybackStatus) => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};
