import { ExtensionStorage } from '@bacons/apple-targets';
import * as Application from 'expo-application';
import { useState } from 'react';

/** App Group = "group." + paket kimliği (mağaza ve yerel build kendi grubunu kullanır). */
const APP_GROUP = `group.${Application.applicationId ?? 'com.asamethon.bluma'}`;

/** Widget'ın okuduğu "okumaya devam et" anahtarları (targets/widget/BlumaWidget.swift ile aynı). */
// Kapak: test şarkısının iTunes kapağı (kalıcı mzstatic adresi).
const SAMPLE = {
  continueTitle: 'Son Tren',
  continueChapter: '11. Bölüm · Gece Yarısı',
  continueCover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/fd/fe/23/fdfe23c0-ed10-4485-a8e1-702a99a8336c/859712317261_cover.tif/600x600bb.jpg',
  streakDays: 7,
};

/** Widget testi: örnek veriyi App Group'a yazar, zaman çizelgelerini yeniler, geri okur. */
export function useWidgetTest() {
  const [readBack, setReadBack] = useState<string | null>(null);
  const storage = new ExtensionStorage(APP_GROUP);

  const write = () => {
    storage.set('continueTitle', SAMPLE.continueTitle);
    storage.set('continueChapter', SAMPLE.continueChapter);
    storage.set('continueCover', SAMPLE.continueCover);
    storage.set('streakDays', SAMPLE.streakDays);
    ExtensionStorage.reloadWidget();
    setReadBack(storage.get('continueTitle'));
  };
  const clear = () => {
    ['continueTitle', 'continueChapter', 'continueCover', 'streakDays'].forEach(key => storage.remove(key));
    ExtensionStorage.reloadWidget();
    setReadBack(storage.get('continueTitle'));
  };

  return { appGroup: APP_GROUP, sample: SAMPLE, readBack, write, clear };
}
