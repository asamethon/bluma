import { readNextChapter } from '@/features/story/utils/chapterExtras';
import { collection, doc, getDoc, getDocs, getFirestore } from '@react-native-firebase/firestore';

/**
 * Native testler › Planlı yayın denemesi: planlı yayının Firestore'daki izini
 * okur (taslak, planlı doküman, yayındaki bölümler, `nextChapter`). Yalnız
 * okuma; uçtan uca denemede sunucunun (PR 4.2) ne yaptığını arayüzsüz görmek için.
 */
export async function inspectSchedule(storyId: string) {
  const db = getFirestore();
  const titles = (snapshot: { docs: { id: string; data: () => Record<string, unknown> }[] }) =>
    snapshot.docs.filter(item => item.id !== '_meta').map(item => String(item.data().title ?? item.id));
  const [story, draft, scheduled, chapters] = await Promise.all([
    getDoc(doc(db, 'stories', storyId)),
    getDocs(collection(db, 'stories', storyId, 'draftChapters')),
    getDocs(collection(db, 'stories', storyId, 'scheduledChapters')),
    getDocs(collection(db, 'stories', storyId, 'chapters')),
  ]);
  const next = readNextChapter(story.data()?.nextChapter);
  return {
    draft: titles(draft),
    scheduled: titles(scheduled),
    chapters: titles(chapters),
    nextChapter: next ? `${next.number}. ${next.title} · ${new Date(next.publishAt).toLocaleString('tr-TR')}${next.premiere ? ' · prömiyer' : ''}` : 'yok',
  };
}

export type ScheduleInspection = Awaited<ReturnType<typeof inspectSchedule>>;
