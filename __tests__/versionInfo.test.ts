import { formatSupportInfo, formatVersionLabel, type VersionInfo } from '@/features/updates/services/versionInfo';

const ota: VersionInfo = {
  appVersion: '4.0.0',
  buildNumber: '33',
  updateId: 'b1d72305-9c4e-4f1a-8a2b-0123456789ab',
  runtimeVersion: '303f4f88',
  channel: 'production',
};
const embedded: VersionInfo = { ...ota, updateId: null };

describe('formatVersionLabel', () => {
  it('OTA kimliğinin ilk 8 hanesini ekler', () => {
    expect(formatVersionLabel(ota, 'gömülü')).toBe('4.0.0 (33) · b1d72305');
  });
  it('gömülü pakette etiketi yazar', () => {
    expect(formatVersionLabel(embedded, 'gömülü')).toBe('4.0.0 (33) · gömülü');
  });
  it('build numarası yoksa parantez koymaz', () => {
    expect(formatVersionLabel({ ...embedded, buildNumber: null }, 'embedded')).toBe('4.0.0 · embedded');
  });
});

describe('formatSupportInfo', () => {
  it('tam updateId, runtime ve kanalı içerir', () => {
    expect(formatSupportInfo(ota)).toBe(
      'version: 4.0.0 (33)\nupdateId: b1d72305-9c4e-4f1a-8a2b-0123456789ab\nruntimeVersion: 303f4f88\nchannel: production',
    );
  });
  it('gömülü pakette eksikleri işaretler', () => {
    expect(formatSupportInfo({ ...embedded, runtimeVersion: null, channel: null })).toBe(
      'version: 4.0.0 (33)\nupdateId: embedded\nruntimeVersion: -\nchannel: -',
    );
  });
});
