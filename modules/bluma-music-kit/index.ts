import { requireOptionalNativeModule } from 'expo';

type EventSubscription = { remove(): void };

export type MusicAuthorization = 'authorized' | 'denied' | 'restricted' | 'notDetermined' | 'unknown' | 'unavailable';
export type MusicPlaybackStatus = 'playing' | 'paused' | 'stopped' | 'interrupted' | 'seeking' | 'unknown';
export type MusicSubscriptionStatus = { canPlayCatalogContent: boolean; canBecomeSubscriber: boolean };
/** Saniye cinsinden; süre bilinmiyorsa 0. */
export type MusicProgress = { time: number; duration: number };

type NativeModule = {
  authorizationStatus(): Promise<MusicAuthorization>;
  requestAuthorization(): Promise<MusicAuthorization>;
  subscriptionStatus(): Promise<MusicSubscriptionStatus>;
  canPlay(songId: string): Promise<boolean>;
  progress(): Promise<MusicProgress>;
  play(songId: string): Promise<void>;
  pause(): Promise<void>;
  stop(): Promise<void>;
  addListener(event: 'onPlaybackStateChange', listener: (event: { status: MusicPlaybackStatus }) => void): EventSubscription;
};

/**
 * Apple Music (MusicKit) köprüsü; yalnız iOS ve yalnız native modülü içeren
 * binary'de. Modül yoksa (Android, eski binary, Expo Go) bütün çağrılar
 * "kullanılamaz" cevabı döner ve çağıran YouTube / Spotify yoluna düşer.
 */
const native = requireOptionalNativeModule<NativeModule>('BlumaMusicKit');

export const isMusicKitAvailable = native != null;

const NO_SUBSCRIPTION: MusicSubscriptionStatus = { canPlayCatalogContent: false, canBecomeSubscriber: false };

export const musicKit = {
  authorizationStatus: (): Promise<MusicAuthorization> => native?.authorizationStatus() ?? Promise.resolve('unavailable'),
  requestAuthorization: (): Promise<MusicAuthorization> => native?.requestAuthorization() ?? Promise.resolve('unavailable'),
  subscriptionStatus: (): Promise<MusicSubscriptionStatus> => native?.subscriptionStatus() ?? Promise.resolve(NO_SUBSCRIPTION),
  /** Bölgede çalınabilir mi; modül ya da yetki yoksa `false`. */
  canPlay: (songId: string): Promise<boolean> => native?.canPlay(songId) ?? Promise.resolve(false),
  progress: (): Promise<MusicProgress> => native?.progress() ?? Promise.resolve({ time: 0, duration: 0 }),
  /** Modül yoksa `false`: çağıran yedek yola geçer. */
  play: async (songId: string): Promise<boolean> => {
    if (!native) return false;
    await native.play(songId);
    return true;
  },
  pause: (): Promise<void> => native?.pause() ?? Promise.resolve(),
  stop: (): Promise<void> => native?.stop() ?? Promise.resolve(),
  onPlaybackStateChange: (listener: (status: MusicPlaybackStatus) => void): (() => void) => {
    const subscription = native?.addListener('onPlaybackStateChange', event => listener(event.status));
    return () => subscription?.remove();
  },
};
