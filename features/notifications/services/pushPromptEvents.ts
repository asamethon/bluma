import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { PushPermission, PushPromptReason } from '@/types';

/**
 * Bildirim izni hunisi: kart/şerit göründü → kullanıcı kabul etti → sistem
 * izni verildi. Hepsi fire-and-forget; ölçüm akışı bloklamaz.
 * Kaynaklar: değer anı kartları (`follow`, `comment`, `chapter_end`), ana
 * sayfa/bildirimler şeridi (`banner`), bildirimler ekranındaki "Ayarlardan aç"
 * satırı (`settings_row`) ve iOS'ta sessiz geçici izin (`provisional`).
 */
export type PromptSource = PushPromptReason | 'banner' | 'settings_row' | 'provisional';

const track = (name: string, params: Record<string, string>) => {
  logEvent(getAnalytics(), name, params).catch(() => {});
};

const shownOnce = new Set<string>();

export function trackPromptShown(source: PromptSource, permission: PushPermission) {
  if (source === 'banner' || source === 'settings_row') {
    // Şerit/satır her render'da görünür; oturum başına bir kez sayılır.
    const key = `${source}:${permission}`;
    if (shownOnce.has(key)) return;
    shownOnce.add(key);
  }
  track('push_prompt_shown', { source, permission });
}

export function trackPromptAnswer(source: PromptSource, accepted: boolean) {
  track(accepted ? 'push_prompt_accepted' : 'push_prompt_declined', { source });
}

export function trackPermissionResult(source: PromptSource, granted: boolean) {
  track('push_permission_result', { source, granted: granted ? 'yes' : 'no' });
}
