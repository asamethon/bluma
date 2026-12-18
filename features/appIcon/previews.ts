import type { ImageSourcePropType } from 'react-native';

/**
 * Seçicideki önizlemeler. Metro statik `require` istediği için liste burada da
 * yazılı; assets/app-icons/icons.json ile eşliği testte denetlenir
 * (__tests__/appIconSeason.test.ts).
 */
export const ICON_PREVIEWS: Record<string, ImageSourcePropType> = {
  // Ana ikon 4.0.0'dan beri Karlı Çiçek (app.json); eski ana ikon "klasik".
  default: require('@/assets/app-icons/karli-cicek/picker.png'),
  klasik: require('@/assets/app-icons/klasik/picker.png'),
  'kis-gecesi': require('@/assets/app-icons/kis-gecesi/picker.png'),
  'kislik-bluma': require('@/assets/app-icons/kislik-bluma/picker.png'),
  sade: require('@/assets/app-icons/sade/picker.png'),
  katmanli: require('@/assets/app-icons/katmanli/picker.png'),
  'cam-yildiz': require('@/assets/app-icons/cam-yildiz/picker.png'),
  'gece-neonu': require('@/assets/app-icons/gece-neonu/picker.png'),
  'yildiz-tozu': require('@/assets/app-icons/yildiz-tozu/picker.png'),
};
