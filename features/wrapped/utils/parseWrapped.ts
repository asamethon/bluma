import type { WrappedCommunityDoc, WrappedUserDoc } from '../types';

const count = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;

/**
 * Sunucu belgesini yalnızca sürüm ve yıl tutuyorsa kabul eder; aksi hâlde null
 * (kart akışı hiç açılmaz). Alanların tipi betik tarafından garanti edilir.
 */
export function parseWrappedUser(data?: Record<string, unknown> | null): WrappedUserDoc | null {
  if (!data || data.version !== 1 || data.year !== 2026) return null;
  const doc = data as unknown as WrappedUserDoc;
  return { ...doc, visitedStories: count(doc.visitedStories), visitedByGenre: doc.visitedByGenre ?? {} };
}

export function parseWrappedCommunity(data?: Record<string, unknown> | null): WrappedCommunityDoc | null {
  if (!data || data.year !== 2026) return null;
  return {
    year: 2026,
    members: count(data.members),
    publishedStories: count(data.publishedStories),
    computedAt: typeof data.computedAt === 'string' ? data.computedAt : '',
  };
}
