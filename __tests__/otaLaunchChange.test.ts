import { detectLaunchChange, EMBEDDED } from '@/features/updates/services/otaLaunchChange';

const ota = (updateId: string) => ({ updateId, isEmbeddedLaunch: false, isEmergencyLaunch: false });
const embedded = { updateId: null, isEmbeddedLaunch: true, isEmergencyLaunch: false };

describe('ota_applied { source: native_launch } tespiti', () => {
  it('ilk açılış (kayıt yok): olay yok, şimdiki paket kaydedilir', () => {
    expect(detectLaunchChange(null, embedded)).toEqual({ store: EMBEDDED, applied: null });
    expect(detectLaunchChange(null, ota('u1'))).toEqual({ store: 'u1', applied: null });
  });

  it('aynı paket: olay da yazma da yok', () => {
    expect(detectLaunchChange(EMBEDDED, embedded)).toEqual({ store: null, applied: null });
    expect(detectLaunchChange('u1', ota('u1'))).toEqual({ store: null, applied: null });
  });

  it('gömülüden ya da eski OTA\'dan yeni OTA\'ya: update', () => {
    expect(detectLaunchChange(EMBEDDED, ota('u2'))).toEqual({ store: 'u2', applied: { kind: 'update', updateId: 'u2' } });
    expect(detectLaunchChange('u1', ota('u2'))).toEqual({ store: 'u2', applied: { kind: 'update', updateId: 'u2' } });
  });

  it('OTA\'dan gömülüye (embedded rollback): rollback', () => {
    expect(detectLaunchChange('u1', embedded)).toEqual({ store: EMBEDDED, applied: { kind: 'rollback', updateId: EMBEDDED } });
  });

  it('acil açılış: sayılmaz ve kayıt değişmez (sonraki açılış aynı paketi yeniden dener)', () => {
    expect(detectLaunchChange('u1', { ...embedded, isEmergencyLaunch: true })).toEqual({ store: null, applied: null });
  });

  it('updateId yoksa gömülü sayılır', () => {
    expect(detectLaunchChange(EMBEDDED, { updateId: null, isEmbeddedLaunch: false, isEmergencyLaunch: false }))
      .toEqual({ store: null, applied: null });
  });
});
