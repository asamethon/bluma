import type { ChapterAttachmentsModel } from '../../../hooks/useChapterAttachments';
import { AttachmentsSheet } from './AttachmentsSheet';
import { ChapterPollEditor } from './ChapterPollEditor';
import { MoodPicker } from './MoodPicker';
import { SongPicker } from './SongPicker';

/** Editörün ek sayfaları (Ekler menüsü + şarkı, anket, ruh hali); bayrak kapalıysa hiçbiri yok. */
export function ChapterAttachmentSheets({ a }: { a: ChapterAttachmentsModel }) {
  if (!a.visible) return null;
  return (
    <>
      <AttachmentsSheet a={a} />
      <SongPicker a={a} />
      <ChapterPollEditor a={a} />
      <MoodPicker a={a} />
    </>
  );
}
