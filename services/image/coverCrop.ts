import * as ImageManipulator from 'expo-image-manipulator';

/** Kitap kapağı oranı (genişlik / yükseklik): 2:3 dikey. */
export const COVER_CROP_ASPECT = 2 / 3;
/** Oran bu kadar yakınsa kırpma yapılmaz (Android kırpıcısı zaten 2:3 verir). */
const TOLERANCE = 0.01;

type Rect = { originX: number; originY: number; width: number; height: number };

/** Görselin ortasından `aspect` oranında en büyük dikdörtgen; zaten uygunsa null. */
export function centerCropRect(width: number, height: number, aspect = COVER_CROP_ASPECT): Rect | null {
  if (width <= 0 || height <= 0) return null;
  const current = width / height;
  if (Math.abs(current - aspect) / aspect < TOLERANCE) return null;
  if (current > aspect) {
    const cropWidth = Math.round(height * aspect);
    return { originX: Math.round((width - cropWidth) / 2), originY: 0, width: cropWidth, height };
  }
  const cropHeight = Math.round(width / aspect);
  return { originX: 0, originY: Math.round((height - cropHeight) / 2), width, height: cropHeight };
}

/**
 * Kapak seçildikten sonra merkezden 2:3'e kırpar. iOS seçicisinin kırpması
 * yalnız kare olduğundan iOS'ta düzenleme kapalı açılır ve oran burada verilir;
 * Android'in 2:3 kırpıcısından gelen görsel olduğu gibi kalır. Manipulator
 * yönü (EXIF) pikselleri döndürerek normalleştirir.
 */
export async function cropToCover(uri: string): Promise<string> {
  const source = await ImageManipulator.manipulateAsync(uri, []);
  const rect = centerCropRect(source.width, source.height);
  if (!rect) return source.uri;
  const cropped = await ImageManipulator.manipulateAsync(source.uri, [{ crop: rect }], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return cropped.uri;
}
