import { requireOptionalNativeModule } from 'expo';

/** "default" ya da assets/app-icons/icons.json'daki bir ikon kimliği. */
export type AppIconId = string;

/** iOS hemen uygular; Android uygulama arka plana geçince ("scheduled"). */
export type SetAppIconResult = 'applied' | 'scheduled';

type NativeAppIcon = {
  supportsAlternateIcons(): Promise<boolean>;
  getAppIcon(): Promise<AppIconId>;
  getPendingAppIcon(): Promise<AppIconId | null>;
  setAppIcon(id: AppIconId): Promise<SetAppIconResult>;
};

/** Binary'de yoksa (3.0.1 ya da Android'de kapalı) null: ikon arayüzü hiç görünmez. */
const native = requireOptionalNativeModule<NativeAppIcon>('BlumaAppIcon');

export function supportsAlternateIcons(): Promise<boolean> {
  return native ? native.supportsAlternateIcons().catch(() => false) : Promise.resolve(false);
}

export function getAppIcon(): Promise<AppIconId> {
  return native ? native.getAppIcon() : Promise.resolve('default');
}

/** Android: arka plana geçişte uygulanacak seçim. iOS'ta her zaman null. */
export function getPendingAppIcon(): Promise<AppIconId | null> {
  return native ? native.getPendingAppIcon() : Promise.resolve(null);
}

export function setAppIcon(id: AppIconId): Promise<SetAppIconResult> {
  if (!native) return Promise.reject(new Error('BlumaAppIcon yok'));
  return native.setAppIcon(id);
}
