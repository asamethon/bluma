import { useAppSelector } from '@/store/hooks';
import type { ReactNode } from 'react';
import { useSpoilerVeil } from '../../hooks/useSpoilerVeil';
import { SpoilerShown, SpoilerVeil } from './SpoilerVeil';

/**
 * Gönderinin içeriğini (gövde, ekler, "Yazar beğendi") spoiler kalkanının
 * arkasına alır. Künye ve aksiyonlar örtünün dışında kalır.
 */
export function SpoilerGate({ postId, children }: { postId: string; children: ReactNode }) {
  const veil = useSpoilerVeil(postId);
  const storyTitle = useAppSelector(s => s.feed.posts[postId]?.chapterLink?.storyTitle ?? null);
  const theory = useAppSelector(s => !!s.feed.posts[postId]?.theory);

  if (veil.veiled && veil.storyId && veil.chapterNumber) {
    return (
      <SpoilerVeil
        storyId={veil.storyId}
        storyTitle={storyTitle}
        chapterNumber={veil.chapterNumber}
        reached={veil.reached}
        theory={theory}
        onReveal={veil.reveal}
      />
    );
  }
  return (
    <>
      {veil.shown ? <SpoilerShown onHide={veil.hide} /> : null}
      {children}
    </>
  );
}
