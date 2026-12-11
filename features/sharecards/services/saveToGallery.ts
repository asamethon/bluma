import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { fileUrl } from './shareCard';

export type GallerySaveResult = { ok: true } | { ok: false; reason: 'unsupported' | 'denied' | 'failed' };

/**
 * Görseli doğrudan galeriye yazar (PR 4.0n, 28 Aralık binary'si). Yalnız EKLEME
 * izni istenir: iOS'ta `NSPhotoLibraryAddUsageDescription`, Android 13+'ta hiçbir
 * izin (MediaStore ekleme izinsiz), Android 12 ve altında `WRITE_EXTERNAL_STORAGE`.
 * `READ_MEDIA_*` hiç istenmez (app.json `blockedPermissions`; Play beyanı ister).
 *
 * Çağıran (`saveCard`) önce `hasMediaLibrary()`'ye bakar; izin yoksa ya da
 * yazma düşerse paylaşım sayfasına düşer.
 */
export async function saveToGallery(imageUri: string): Promise<GallerySaveResult> {
  try {
    const { granted } = await requestPermissionsAsync(true, []);
    if (!granted) return { ok: false, reason: 'denied' };
    await Asset.create(fileUrl(imageUri));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
