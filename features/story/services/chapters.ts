import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
} from '@react-native-firebase/firestore';
import { StudioChapter } from '../utils/chapterContent';
import { resolveChapterId, type ChapterIdentity } from '../utils/chapterIdentity';

export interface ChapterDoc {
  title: string;
  content: string;
  order: number;
  wordCount: number;
  likesCount?: number;
  sourceId?: string;
}

function chaptersRef(storyId: string) {
  return collection(getFirestore(), 'stories', storyId, 'chapters');
}

export async function getChapter(storyId: string, index: number): Promise<ChapterDoc | null> {
  const snap = await getDoc(doc(chaptersRef(storyId), String(index)));
  return snap.exists() ? (snap.data() as ChapterDoc) : null;
}

/** Yalnız Firestore'un yerel önbelleği: daha önce açılmış bölüm internetsiz de açılır. */
export async function getChapterFromCache(storyId: string, index: number): Promise<ChapterDoc | null> {
  const snap = await getDocFromCache(doc(chaptersRef(storyId), String(index))).catch(() => null);
  return snap?.exists() ? (snap.data() as ChapterDoc) : null;
}

/**
 * Bölümlerin kimliği önce hikâyedeki kimlik listesinden çözülür: eski sürüm
 * bölüm silip içeriği kaydırdıysa dokümandaki `sourceId` bayattır.
 */
export async function loadAllChapters(storyId: string, identity?: ChapterIdentity): Promise<StudioChapter[]> {
  const snap = await getDocs(chaptersRef(storyId));
  return snap.docs
    .map(d => ({ id: d.id, ...(d.data() as ChapterDoc) }))
    .sort((a, b) => a.order - b.order)
    .map((d, index) => ({
      id: (identity && resolveChapterId(identity, index, d.content)) || d.sourceId || d.id,
      title: d.title,
      content: d.content,
    }));
}

export const chaptersActions = { getChapter, loadAllChapters };
