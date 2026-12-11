export type GallerySaveResult = { ok: true } | { ok: false; reason: 'unsupported' | 'denied' | 'failed' };

/**
 * Görseli doğrudan galeriye yazar. Bugünkü binary'de `expo-media-library`
 * yok (PR 4.0n, 28 Aralık build'i ekliyor); o PR bu gövdeyi doldurur. O güne
 * kadar "desteklenmiyor" döner ve `saveCard` paylaşım sayfasına düşer.
 */
export async function saveToGallery(imageUri: string): Promise<GallerySaveResult> {
  void imageUri;
  return { ok: false, reason: 'unsupported' };
}
