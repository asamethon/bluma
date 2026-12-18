import * as Application from 'expo-application';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { formatSupportInfo, type VersionInfo } from './versionInfo';

/** Gerçek binary sürümü + çalışan OTA; Expo Go'da sürüm manifest'e düşer. Değerler oturum boyunca sabit. */
export const CURRENT_VERSION: VersionInfo = {
  appVersion: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '-',
  buildNumber: Application.nativeBuildVersion ?? null,
  updateId: Updates.isEmbeddedLaunch ? null : (Updates.updateId ?? null),
  runtimeVersion: Updates.runtimeVersion ?? null,
  channel: Updates.channel ?? null,
};

/** Destek için tam kimliği panoya yazar; pano erişilemezse false döner. */
export async function copySupportInfo(): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(formatSupportInfo(CURRENT_VERSION));
    return true;
  } catch {
    return false;
  }
}
