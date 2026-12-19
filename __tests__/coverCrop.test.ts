import { centerCropRect } from '@/services/image/coverCrop';

// babel-jest bunu importların üstüne taşır; native modül yüklenmez.
jest.mock('expo-image-manipulator', () => ({}));

describe('centerCropRect', () => {
  it('kare görseli ortadan 2:3 dikeye kırpar', () => {
    expect(centerCropRect(1200, 1200)).toEqual({ originX: 200, originY: 0, width: 800, height: 1200 });
  });

  it('uzun dikey görseli üstten-alttan eşit kırpar', () => {
    expect(centerCropRect(1080, 1920)).toEqual({ originX: 0, originY: 150, width: 1080, height: 1620 });
  });

  it('yatay görsel: yükseklik korunur, ortadan dar dilim', () => {
    expect(centerCropRect(4032, 3024)).toEqual({ originX: 1008, originY: 0, width: 2016, height: 3024 });
  });

  it('zaten 2:3 ise (tolerans içinde) dokunmaz', () => {
    expect(centerCropRect(800, 1200)).toBeNull();
    expect(centerCropRect(801, 1200)).toBeNull();
  });

  it('geçersiz ölçü', () => {
    expect(centerCropRect(0, 100)).toBeNull();
  });
});
