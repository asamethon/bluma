import { useAppSelector } from '@/store/hooks';

/**
 * Bu şarkı şu an Bluma'da mı çalıyor (Apple Music) — kart, panel ve bar aynı
 * dar seçicilerle okur. `status` yalnız bu parça çalan parçaysa dolu.
 */
export function useSongStatus(trackId: number | undefined) {
  return useAppSelector(state => {
    const now = state.readerSong.nowPlaying;
    return now && now.trackId === trackId ? now.status : null;
  });
}
