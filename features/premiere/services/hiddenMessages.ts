import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from '@/store';
import { messageHidden } from '@/store/slices/premiereSlice';
import { viewerKey } from './viewerKey';

/**
 * Şikâyet edilen mesajlar kişiden gizli kalır: sunucu şikâyet edenden süzmez,
 * bu yüzden kimlikler cihazda tutulur (uygulama yeniden açılınca mesaj geri
 * gelmesin). Oda en çok bir saat açık; kayıtlar iki gün sonra atılır.
 */
const KEY = 'premiere.hidden.v2'; // anahtar: kişi:bölüm
const KEEP_MS = 2 * 24 * 60 * 60 * 1000;

type Saved = Record<string, { ids: string[]; at: number }>;

const restored = new Set<string>();

async function read(): Promise<Saved> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Saved) : {};
  } catch {
    return {};
  }
}

async function write(change: (saved: Saved) => void) {
  const saved = await read();
  change(saved);
  const now = Date.now();
  for (const [key, entry] of Object.entries(saved)) {
    if (!Array.isArray(entry?.ids) || !entry.ids.length || now - entry.at > KEEP_MS) delete saved[key];
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

export function rememberHidden(chapterId: string, id: string) {
  void write(saved => {
    const key = viewerKey(chapterId);
    const ids = (saved[key]?.ids ?? []).filter(item => item !== id);
    saved[key] = { ids: [...ids, id], at: Date.now() };
  });
}

/** Oda ilk açıldığında (oturumda bir kez) saklı gizlemeler store'a geri yazılır. */
export async function restoreHidden(chapterId: string) {
  const key = viewerKey(chapterId);
  if (restored.has(key)) return;
  restored.add(key);
  const entry = (await read())[key];
  for (const id of entry?.ids ?? []) store.dispatch(messageHidden({ chapterId, id, hidden: true }));
}
