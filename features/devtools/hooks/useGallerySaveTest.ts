import { saveToGallery } from '@/features/sharecards/services/saveToGallery';
import { useRef, useState } from 'react';
import { captureRef, type ViewShotRef } from 'react-native-view-shot';

/** Native testler › örnek kartı yakalayıp doğrudan galeriye ekler (PR 4.0n; paylaşım sayfasına düşmez). */
export function useGallerySaveTest() {
  const cardRef = useRef<ViewShotRef>(null);
  const [status, setStatus] = useState('—');

  const save = async () => {
    setStatus('Kaydediliyor…');
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
      const result = await saveToGallery(uri);
      setStatus(result.ok ? `Kaydedildi (${new Date().toLocaleTimeString('tr')})` : `Kaydedilmedi: ${result.reason}`);
    } catch (error) {
      setStatus(`Hata: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  return { cardRef, status, save };
}
