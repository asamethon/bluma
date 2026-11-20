import { META_APP_ID } from '@/constants/config';
import { shareToInstagramStory } from '@/modules/bluma-instagram-share';
import { logger } from '@/utils/logger';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import Share, { Social } from 'react-native-share';

const STORY_COLORS = { topColor: '#14121B', bottomColor: '#14121B' } as const;

/** Afişi önbelleğe indirir; paylaşım sayfaları yerel dosya ister. */
async function localCopy(url: string): Promise<string> {
  const target = `${FileSystem.cacheDirectory}celebration-poster.png`;
  const { uri } = await FileSystem.downloadAsync(url, target);
  return uri;
}

/**
 * Story düzenleyicisini doğrudan açar (1K kartıyla aynı yol); Instagram
 * açılamazsa sistem paylaşım sayfasına düşer.
 */
export async function sharePosterToStory(url: string, link: string) {
  const image = await localCopy(url);
  if (META_APP_ID && Platform.OS !== 'web') {
    try {
      if (Platform.OS === 'ios') {
        if (await shareToInstagramStory({ imageUri: image, link, appId: META_APP_ID, ...STORY_COLORS })) return;
      } else {
        await Share.shareSingle({
          social: Social.InstagramStories,
          appId: META_APP_ID,
          backgroundImage: image,
          attributionURL: link,
          backgroundTopColor: STORY_COLORS.topColor,
          backgroundBottomColor: STORY_COLORS.bottomColor,
        });
        return;
      }
    } catch (error) {
      logger.warn('Instagram Story açılamadı (kutlama afişi)', error);
    }
  }
  await Share.open({ url: image, type: 'image/png', failOnCancel: false, useInternalStorage: true });
}
