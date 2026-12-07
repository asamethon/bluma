import { createSingleFlight } from '@/lib/singleFlight';
import type { ReaderMood } from '@/types';
import { logger } from '@/utils/logger';
import type { AudioSource } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { AMBIENCE_FILES, ambienceRemoteUrl } from './ambienceCatalog';

// CC0: ffmpeg ile üretilmiş 20 sn kahverengi gürültü. Sunucu dosyaları gelene
// kadar her ses bunu çalar; indirme başarısız olursa da yedek budur.
const PLACEHOLDER: AudioSource = require('@/assets/sounds/ambience-test.m4a');

const singleFlight = createSingleFlight<AudioSource>();

/**
 * Ambiyans dosyası: ilk açılışta VPS'ten `documentDirectory/ambience/` altına
 * indirilir, sonra hep yerelden çalar (çevrimdışı da). Android yarım kalan
 * indirmeyi hedefte bırakabildiği için önce `.part` adına iner, bitince
 * taşınır. Sunucu adresi yoksa ya da indirme başarısızsa yer tutucu çalar.
 */
export function resolveAmbienceSource(sound: ReaderMood): Promise<AudioSource> {
  const url = ambienceRemoteUrl(sound);
  const name = AMBIENCE_FILES[sound];
  if (!url || !name) return Promise.resolve(PLACEHOLDER);
  return singleFlight(sound, async () => {
    try {
      const directory = new Directory(Paths.document, 'ambience');
      const target = new File(directory, name);
      if (target.exists) return { uri: target.uri };
      directory.create({ intermediates: true, idempotent: true });
      const partial = new File(directory, `${name}.part`);
      if (partial.exists) partial.delete();
      await File.downloadFileAsync(url, partial, { idempotent: true });
      partial.move(target);
      return { uri: target.uri };
    } catch (error) {
      logger.debug('Ambience download failed:', sound, error);
      return PLACEHOLDER;
    }
  });
}
