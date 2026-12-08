import type { ImageSourcePropType } from 'react-native';

/**
 * Seçicideki önizlemeler. Metro statik `require` istediği için liste burada da
 * yazılı; assets/app-icons/icons.json ile eşliği testte denetlenir
 * (__tests__/appIconSeason.test.ts).
 */
export const ICON_PREVIEWS: Record<string, ImageSourcePropType> = {
  default: require('@/assets/images/icon.png'),
  'kis-gecesi': require('@/assets/app-icons/kis-gecesi/ios-light.png'),
  'karli-cicek': require('@/assets/app-icons/karli-cicek/ios-light.png'),
  'kislik-bluma': require('@/assets/app-icons/kislik-bluma/ios-light.png'),
};
