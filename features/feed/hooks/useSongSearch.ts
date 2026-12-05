import { useEffect, useState } from 'react';
import { searchSongs } from '../services/itunesSearch';
import type { FeedSong } from '../types';

const DEBOUNCE_MS = 350;
const MIN_LENGTH = 2;

type Result = { term: string; songs: FeedSong[]; failed: boolean };

/**
 * Yazdıkça şarkı arar (gecikmeli, eski istek iptal edilir). Dış ağa abonelik
 * olduğu için effect burada, ekranda değil.
 */
export function useSongSearch(query: string) {
  const term = query.trim();
  const [result, setResult] = useState<Result>({ term: '', songs: [], failed: false });

  useEffect(() => {
    if (term.length < MIN_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchSongs(term, controller.signal)
        .then(songs => setResult({ term, songs, failed: false }))
        .catch(() => { if (!controller.signal.aborted) setResult({ term, songs: [], failed: true }); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const active = term.length >= MIN_LENGTH;
  const current = active && result.term === term;
  return {
    songs: current ? result.songs : active ? result.songs : [],
    loading: active && !current,
    failed: current && result.failed,
    empty: current && !result.failed && result.songs.length === 0,
  };
}
