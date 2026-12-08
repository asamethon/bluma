import {
  clearYouTubeDebug, lastYouTubeDiag, prefersHostingSource, setHostingSource, subscribeYouTubeDebug,
  youTubeDebugEntries,
} from '@/features/story/services/song/youtubeDebug';
import { hasYouTubePlayer, youTubeCommand } from '@/features/story/services/song/youtubePlayer';
import { useSyncExternalStore } from 'react';

const time = (at: number) => new Date(at).toLocaleTimeString('tr-TR', { hour12: false });

/** Günlükte tanının kısa hâli; tamamı "Son tanı"da. */
function summary(kind: string, detail: string) {
  if (kind !== 'diag') return detail;
  try {
    const diag = JSON.parse(detail);
    return `${diag.reason} · iframe ${diag.frame?.w}×${diag.frame?.h} ${diag.frame?.visibility} · durum ${diag.state}`;
  } catch {
    return detail;
  }
}

/** Tanı satırını okunur biçime çevirir; JSON değilse olduğu gibi. */
function prettyDiag(raw: string | null) {
  if (!raw) return null;
  try {
    return JSON.stringify(JSON.parse(raw), null, 1);
  } catch {
    return raw;
  }
}

/**
 * Okuyucudaki YouTube oynatıcısının tanı günlüğü. Günlük modül belleğinde
 * durur; okuyucu kapansa da panel son kayıtları gösterir.
 */
export function useYouTubeDebug() {
  const entries = useSyncExternalStore(subscribeYouTubeDebug, youTubeDebugEntries);
  const diag = useSyncExternalStore(subscribeYouTubeDebug, lastYouTubeDiag);
  const hosting = useSyncExternalStore(subscribeYouTubeDebug, prefersHostingSource);
  const log = [...entries].reverse().slice(0, 40)
    .map(entry => `${time(entry.at)}  ${entry.kind}  ${summary(entry.kind, entry.detail)}`).join('\n');
  return {
    log,
    diag: prettyDiag(diag),
    hosting,
    attached: hasYouTubePlayer(),
    requestDiag: () => youTubeCommand('diag'),
    clear: clearYouTubeDebug,
    setHosting: setHostingSource,
  };
}
