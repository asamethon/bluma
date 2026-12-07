/** Saniyeyi "m:ss" yapar (MusicBar ve şarkı kartı: "1:34 / 3:42"). */
export function formatSongTime(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, '0')}`;
}

/** Konum / süre çifti; süre bilinmiyorsa yalnız konum. */
export function formatSongProgress(time: number, duration: number): string {
  return duration > 0 ? `${formatSongTime(time)} / ${formatSongTime(duration)}` : formatSongTime(time);
}
