import { store } from '@/store';
import { AMBIENCE_FILES, AMBIENCE_SOUNDS, ambienceRemoteUrl } from '@/features/story/services/ambience/ambienceCatalog';
import {
  changeAmbienceVolume,
  startAmbience,
  stopAllAmbience,
  stopAmbience,
} from '@/features/story/services/ambience/ambienceEngine';
import { resolveAmbienceSource } from '@/features/story/services/ambience/ambienceFiles';
import { createAudioPlayer } from 'expo-audio';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readAmbienceTargets } = require('../scripts/ota/check-ambience.cjs');

type FakePlayer = { loop: boolean; volume: number; play: jest.Mock; pause: jest.Mock; remove: jest.Mock };

jest.mock('@/store', () => {
  const { configureStore } = jest.requireActual('@reduxjs/toolkit');
  const readerAudio = jest.requireActual('@/store/slices/readerAudioSlice').default;
  return { store: configureStore({ reducer: { readerAudio } }) };
});
jest.mock('@/constants/config', () => ({ IMAGE_SERVER_URL: 'https://blumaimg.example' }));
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ loop: false, volume: 1, play: jest.fn(), pause: jest.fn(), remove: jest.fn() })),
}));
jest.mock('@/features/story/services/readerAudioSession', () => ({ enterReaderAudioSession: jest.fn(async () => {}) }));
jest.mock('@/features/story/services/ambience/ambienceFiles', () => ({ resolveAmbienceSource: jest.fn(async () => 1) }));

const channels = () => store.getState().readerAudio.ambience;
const players = () => jest.mocked(createAudioPlayer).mock.results.map(result => result.value as FakePlayer);

beforeEach(() => {
  stopAllAmbience();
  jest.clearAllMocks();
});

describe('ambiyans karıştırıcısı', () => {
  it('iki ses birlikte, döngüde ve kayıtlı seviyede çalar', async () => {
    changeAmbienceVolume('night', 0.3);
    await Promise.all([startAmbience('rain'), startAmbience('night')]);
    expect(channels()).toEqual({ rain: 'playing', night: 'playing' });
    expect(players().map(player => [player.loop, player.volume])).toEqual([[true, 0.6], [true, 0.3]]);
    expect(players().every(player => player.play.mock.calls.length === 1)).toBe(true);
  });

  it('hazırlanırken kapatılan ses çalmaya başlamaz; yeniden açılınca tek oynatıcı', async () => {
    const first = startAmbience('sea');
    expect(channels().sea).toBe('loading');
    stopAmbience('sea');
    const second = startAmbience('sea');
    await Promise.all([first, second]);
    expect(createAudioPlayer).toHaveBeenCalledTimes(1);
    expect(channels().sea).toBe('playing');
  });

  it('seviye 0–1 aralığına sıkışır ve çalan oynatıcıya anında geçer', async () => {
    await startAmbience('cafe');
    changeAmbienceVolume('cafe', 1.4);
    expect(players()[0].volume).toBe(1);
    expect(store.getState().readerAudio.volumes.cafe).toBe(1);
  });

  it('hikâyeden çıkış: hepsi kısılarak durur, oynatıcılar bırakılır', async () => {
    jest.useFakeTimers();
    await startAmbience('rain');
    await startAmbience('fireplace');
    stopAllAmbience({ fade: true });
    expect(channels()).toEqual({});
    jest.advanceTimersByTime(300);
    expect(players()[0].volume).toBeGreaterThan(0);
    expect(players()[0].volume).toBeLessThan(0.6);
    jest.advanceTimersByTime(400);
    expect(players().every(player => player.volume === 0 && player.remove.mock.calls.length === 1)).toBe(true);
    jest.useRealTimers();
  });

  it('kaynak çözülemezse kanal kapanır', async () => {
    jest.mocked(resolveAmbienceSource).mockRejectedValueOnce(new Error('disk'));
    expect(await startAmbience('rain')).toBe(false);
    expect(channels()).toEqual({});
  });
});

describe('ambiyans dosya adresi', () => {
  it('dosya adı ya da sunucu yoksa adres yok (yer tutucu çalar)', () => {
    expect(ambienceRemoteUrl('rain', {}, 'https://img.example')).toBeNull();
    expect(ambienceRemoteUrl('rain', { rain: 'rain-v1.m4a' }, '')).toBeNull();
  });

  it('beş sesin hepsi sürümlü .m4a adıyla sunucudan gelir', () => {
    expect(AMBIENCE_SOUNDS.map(sound => AMBIENCE_FILES[sound]))
      .toEqual(['rain-v1.m4a', 'fireplace-v1.m4a', 'cafe-v1.m4a', 'night-v1.m4a', 'sea-v1.m4a']);
  });

  it('OTA öncesi sunucu denetimi uygulamanın okuduğu adları ve adresi görür', () => {
    expect(readAmbienceTargets()).toEqual({ files: AMBIENCE_FILES, base: 'https://blumaimg.d4tecompany.com' });
  });

  it('sürümlü adla görsel servisinin statik yolunu kurar', () => {
    expect(ambienceRemoteUrl('rain', { rain: 'rain-v1.m4a' }, 'https://img.example'))
      .toBe('https://img.example/i/sounds/rain-v1.m4a');
    expect(ambienceRemoteUrl('sea', { rain: 'rain-v1.m4a' }, 'https://img.example')).toBeNull();
  });
});
