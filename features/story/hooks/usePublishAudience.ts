import { useEffect, useState } from 'react';
import { loadPublishAudience, type PublishAudience } from '../services/publishAudience';

/**
 * Yayın sayfasının kitle sayısı. Sayfa gövdesi her açılışta yeniden kurulur;
 * sorgu açılışta bir kez atılır, sonuç yalnız bu sayfanın (geçici UI durumu).
 */
export function usePublishAudience(authorId: string | undefined, storyId: string, withReaders: boolean) {
  const [audience, setAudience] = useState<PublishAudience | null>(null);

  useEffect(() => {
    // Dış sistemden tek seferlik okuma; sayfa kapanırsa sonuç yazılmaz.
    if (!authorId) return;
    const lifecycle = { active: true };
    void loadPublishAudience(authorId, storyId, withReaders).then(result => {
      if (lifecycle.active) setAudience(result);
    });
    return () => { lifecycle.active = false; };
  }, [authorId, storyId, withReaders]);

  return audience;
}
