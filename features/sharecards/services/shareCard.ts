import { META_APP_ID } from '@/constants/config';
import { shareToInstagramFeed, shareToInstagramStory } from '@/modules/bluma-instagram-share';
import { logger } from '@/utils/logger';
import { Clipboard, Platform, Share as SystemShare } from 'react-native';
import Share, { Social } from 'react-native-share';
import type { ShareTarget } from '../types';

export type ShareCardParams = {
  target: ShareTarget;
  imageUri: string;
  url: string;
  message: string;
  /** Paylaşım sayfasının başlığı (e-posta konusu vb.). */
  title: string;
  /** Instagram Story'de görselin arkasında kalan zemin. */
  backdrop?: { top: string; bottom: string };
};

type Payload = Required<Omit<ShareCardParams, 'imageUri' | 'title'>> & { image: string };

const DEFAULT_BACKDROP = { top: '#2A1B52', bottom: '#7057D9' } as const;

export const fileUrl = (uri: string) => (uri.startsWith('file://') ? uri : `file://${uri}`);

/**
 * Paylaşılabilir kartların tek paylaşım yolu (lansmandan taşındı).
 * Instagram, uygulamaların hikâyeye tıklanabilir bağlantı etiketi koymasına
 * izin vermiyor; bağlantıyı panoya bırakıp kullanıcının "Bağlantı" etiketine
 * yapıştırmasını sağlıyoruz. iOS Story akışı panoyu kendi öğesiyle
 * değiştirdiği için bağlantıyı o öğeye native modül yazıyor
 * (modules/bluma-instagram-share). Instagram açılamazsa sistem sayfası.
 */
export async function shareCard({ target, imageUri, url, message, title, backdrop = DEFAULT_BACKDROP }: ShareCardParams) {
  if (Platform.OS === 'web') {
    await SystemShare.share({ title, message });
    return;
  }

  const payload: Payload = { target, image: fileUrl(imageUri), url, message, backdrop };

  if (target !== 'message') {
    copyLink(url);
    const opened = Platform.OS === 'ios' ? await openOnIos(payload) : await openOnAndroid(payload);
    if (opened) return;
  }

  await Share.open({
    title,
    subject: title,
    message,
    url: payload.image,
    type: 'image/png',
    failOnCancel: false,
    useInternalStorage: true,
  });
}

function copyLink(url: string) {
  try {
    Clipboard.setString(url);
  } catch {
    // Pano erişilemezse paylaşımı yine de sürdür.
  }
}

// iOS: Story düzenleyicisi ya da gönderi akışı doğrudan açılır. Instagram yoksa,
// izin verilmezse veya modül derlemede yoksa false → sistem sayfası.
async function openOnIos({ target, image, url, backdrop }: Payload): Promise<boolean> {
  try {
    if (target === 'instagramStory') {
      if (!META_APP_ID) return false;
      return await shareToInstagramStory({
        imageUri: image, link: url, appId: META_APP_ID, topColor: backdrop.top, bottomColor: backdrop.bottom,
      });
    }
    return await shareToInstagramFeed(image);
  } catch (error) {
    logger.warn('Instagram doğrudan paylaşım açılamadı', error);
    return false;
  }
}

// Android: görsel intent ile taşındığından pano korunur.
async function openOnAndroid({ target, image, url, message, backdrop }: Payload): Promise<boolean> {
  if (target === 'instagramStory' && META_APP_ID) {
    await Share.shareSingle({
      social: Social.InstagramStories,
      appId: META_APP_ID,
      backgroundImage: image,
      // Instagram bugün yok sayıyor; desteklerse bağlantı hazır gelsin diye duruyor.
      attributionURL: url,
      linkUrl: url,
      linkText: "Bluma'da oku",
      backgroundTopColor: backdrop.top,
      backgroundBottomColor: backdrop.bottom,
    });
    return true;
  }
  // Instagram'ın kendi seçicisi (Hikâye / Gönderi) doğru görselle açılır.
  await Share.shareSingle({
    social: Social.Instagram,
    url: image,
    type: 'image/png',
    message,
    forceDialog: true,
    useInternalStorage: true,
  });
  return true;
}
