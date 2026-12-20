import { useAppSelector } from '@/store/hooks';
import { useCallback, useEffect, useState } from 'react';
import { hidePushSettingsRow, requestPushPermission, snoozePushBanner } from '../services/pushPermission';
import { trackPromptAnswer, trackPromptShown } from '../services/pushPromptEvents';
import { readPromptRecord } from '../services/pushPromptStorage';
import {
  BANNER_SNOOZE_MS,
  canShowBanner,
  canShowSettingsRow,
  EMPTY_PROMPT_RECORD,
  type BannerPlace,
  type PushPromptRecord,
} from '../utils/pushPermissionRules';

/**
 * İzin hatırlatmasının durumu (kural: `pushPermissionRules`). `askable`:
 * "Bildirimler kapalı" şeridi; ana sayfada "Şimdi değil" bir hafta gizler,
 * bildirimler ekranında hep görünür. `blocked`: yalnız bildirimler ekranında
 * kapatılabilen tek "Ayarlardan aç" satırı.
 *
 * `record` üç durumlu: `null` = yerel karar henüz okunmadı, o sırada hiçbir
 * şey gösterilmez (açılışta bir an görünüp kaybolmasın).
 */
export function usePushBanner(place: BannerPlace) {
  const userId = useAppSelector(state => (state.auth.isGuest ? undefined : state.auth.user?.id));
  const permission = useAppSelector(state => state.notification.pushPermission);
  const [record, setRecord] = useState<PushPromptRecord | null>(null);

  useEffect(() => {
    if (!userId) return;
    const lifecycle = { cancelled: false };
    void readPromptRecord(userId).then(value => {
      if (!lifecycle.cancelled) setRecord(value);
    });
    return () => { lifecycle.cancelled = true; };
  }, [userId]);

  const ready = !!userId && !!record;
  const banner = ready && canShowBanner(record, permission, Date.now(), place);
  const settingsRow = ready && place === 'notifications' && canShowSettingsRow(record, permission);

  // Gösterim ölçümü; olay servisi oturum başına bir kez gönderiyor.
  useEffect(() => {
    if (!permission) return;
    if (banner) trackPromptShown('banner', permission);
    if (settingsRow) trackPromptShown('settings_row', permission);
  }, [banner, permission, settingsRow]);

  const enable = useCallback(() => {
    trackPromptAnswer('banner', true);
    void requestPushPermission('banner');
  }, []);

  const snooze = useCallback(() => {
    if (!userId) return;
    // Optimistic: şerit anında kapanır, kayıt arka planda.
    setRecord(current => ({ ...(current ?? EMPTY_PROMPT_RECORD), bannerUntil: Date.now() + BANNER_SNOOZE_MS }));
    trackPromptAnswer('banner', false);
    void snoozePushBanner(userId);
  }, [userId]);

  const openSettings = useCallback(() => {
    trackPromptAnswer('settings_row', true);
    void requestPushPermission('settings_row');
  }, []);

  const hideSettingsRow = useCallback(() => {
    if (!userId) return;
    setRecord(current => ({ ...(current ?? EMPTY_PROMPT_RECORD), settingsRowHidden: true }));
    trackPromptAnswer('settings_row', false);
    void hidePushSettingsRow(userId);
  }, [userId]);

  return {
    banner,
    settingsRow,
    enable,
    snooze: place === 'home' ? snooze : undefined,
    openSettings,
    hideSettingsRow,
  };
}
