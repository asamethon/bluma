import { hasMediaLibrary } from '@/lib/nativeCapabilities';
import Share from 'react-native-share';
import { fileUrl } from './shareCard';
import { saveToGallery } from './saveToGallery';

/** `saved`: galeriye yazıldı; `sheet`: paylaşım sayfası açıldı (kayıt orada). */
export type SaveCardResult = 'saved' | 'sheet';

/**
 * "Kaydet"in tek giriş noktası (karar 9). Galeriye kayıt yeteneği varsa
 * oraya yazar; yoksa (bugünkü binary) yalnız görüntü dosyasıyla sistem
 * paylaşım sayfasını açar: iOS'ta "Görüntüyü Kaydet", Android'de galeri/
 * Dosyalar orada. Karar modülün çalışma anında var olup olmadığına göre verilir.
 */
export async function saveCard(imageUri: string): Promise<SaveCardResult> {
  if (hasMediaLibrary()) {
    const gallery = await saveToGallery(imageUri);
    if (gallery.ok) return 'saved';
  }
  await Share.open({
    url: fileUrl(imageUri),
    type: 'image/png',
    failOnCancel: false,
    useInternalStorage: true,
  });
  return 'sheet';
}
