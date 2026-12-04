import { FLAG_DEFAULTS, type FlagName, type Flags } from '../flags';

/** Sunucu cevabını (`{ flags: {...} }`) varsayılanların üstüne güvenle uygular. */
export function mergeFlags(raw: unknown): Flags {
  const merged: Flags = { ...FLAG_DEFAULTS };
  const source = raw && typeof raw === 'object' ? (raw as { flags?: unknown }).flags : undefined;
  if (!source || typeof source !== 'object') return merged;
  for (const name of Object.keys(FLAG_DEFAULTS) as FlagName[]) {
    const value = (source as Record<string, unknown>)[name];
    if (typeof value === 'boolean') merged[name] = value;
  }
  return merged;
}
