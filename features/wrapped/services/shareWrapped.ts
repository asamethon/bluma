import { META_APP_ID } from '@/constants/config';
import { shareToInstagramStory } from '@/modules/bluma-instagram-share';
import { logger } from '@/utils/logger';
import { withTimeout } from '@/utils/withTimeout';
import { Clipboard, Linking, Platform } from 'react-native';
import Share, { Social } from 'react-native-share';

export type WrappedShareTarget = 'instagram' | 'save' | 'more';

const fileUrl = (uri: string) => (uri.startsWith('file://') ? uri : `file://${uri}`);
const STORY_COLORS = { topColor: '#121116', bottomColor: '#7057D9' } as const;
const STORY_SCHEME = 'instagram-stories://share';
/** Instagram yüklüyken Story düzenleyicisi bu sürede açılır; geçerse takılmış sayarız. */
const IG_TIMEOUT_MS = 4000;

/**
 * Lansman ve 1K paylaşımıyla aynı yol: Story düzenleyicisi doğrudan açılır,
 * bağlantı panoya bırakılır (Instagram bağlantı etiketine izin vermiyor);
 * açılamazsa sistem paylaşım sayfasına düşülür. "Kaydet" yeni native modül
 * gerektirmesin diye sistem sayfası üzerinden ("Görüntüyü Kaydet") gider.
 * Dönüş: paylaşım tamamlandıysa (Instagram açıldı ya da sistem sayfasında
 * bir eylem seçildi) true; sayfa vazgeçilerek kapandıysa false.
 */
export async function shareWrappedImage(target: WrappedShareTarget, imageUri: string, link: string, message: string): Promise<boolean> {
  const image = fileUrl(imageUri);
  if (target === 'instagram' && META_APP_ID && Platform.OS !== 'web') {
    try {
      Clipboard.setString(link);
    } catch {
      // Pano erişilemezse paylaşım yine sürer.
    }
    if (await openInstagramStory(image, link)) return true;
  }
  const result = await Share.open({
    url: image,
    type: 'image/png',
    ...(target === 'save' ? {} : { message }),
    failOnCancel: false,
    useInternalStorage: true,
  });
  return result.success !== false;
}

/** Tümünü paylaş: bütün kartlar tek sistem sayfasında ("N Görüntüyü Kaydet"). */
/** Dönüş: sistem sayfasında bir eylem seçildiyse true. */
export async function shareWrappedImages(imageUris: string[]): Promise<boolean> {
  const result = await Share.open({ urls: imageUris.map(fileUrl), type: 'image/png', failOnCancel: false, useInternalStorage: true });
  return result.success !== false;
}

/**
 * iOS: Instagram yüklü değilse native modüle hiç girilmez (şema
 * LSApplicationQueriesSchemes'te, canOpenURL güvenilir). Modül çağrısı da süreyle
 * sınırlı: bir gün başka bir nedenle takılırsa düğme "Instagram açılıyor…"da
 * kalmaz, sistem paylaşım sayfasına düşülür.
 */
async function openInstagramStoryIos(image: string, link: string): Promise<boolean> {
  const installed = await withTimeout(Linking.canOpenURL(STORY_SCHEME).catch(() => false), IG_TIMEOUT_MS, false);
  if (!installed) return false;
  const story = shareToInstagramStory({ imageUri: image, link, appId: META_APP_ID, ...STORY_COLORS });
  const result = await withTimeout<boolean | null>(story, IG_TIMEOUT_MS, null);
  if (result === null) logger.warn('Instagram Story modülü yanıt vermedi (Wrapped); sistem sayfasına düşülüyor');
  return result === true;
}

async function openInstagramStory(image: string, link: string): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') return await openInstagramStoryIos(image, link);
    await Share.shareSingle({
      social: Social.InstagramStories,
      appId: META_APP_ID,
      backgroundImage: image,
      attributionURL: link,
      backgroundTopColor: STORY_COLORS.topColor,
      backgroundBottomColor: STORY_COLORS.bottomColor,
    });
    return true;
  } catch (error) {
    logger.warn('Instagram Story açılamadı (Wrapped)', error);
    return false;
  }
}
