/**
 * Uzak bayraklar: v4 özellikleri binary'ye erkenden girer, kapalı gelir ve
 * hazır oldukça sunucudan açılır (docs/V4-KODLAMA-PLANI.md, "native önce").
 * Yeni bayrak buraya varsayılanıyla eklenir; sunucunun bilmediği ya da
 * yanlış tipte gönderdiği değer yok sayılır.
 */
export const FLAG_DEFAULTS = {
  feed: false,
  chapterSong: false,
  appleMusic: false,
  ambience: false,
  paragraphComments: false,
  widgets: false,
  chapterEnd: false,
  premiere: false,
  presence: false,
  selectionMenu: false,
  // 3.11.2: bölüm tek seçilebilir metin (seçim paragraflar arası); eski binary'de satır satır kalır.
  readerSingleText: false,
  // v4 Faz 4 (yazar tarafı, docs/V4-FAZ4-PLANI.md §8); `premiere` yukarıda.
  chapterAttachments: false,
  publishSheet: false,
  scheduledPublish: false,
  questions: false,
  loyalReaders: false,
  milestones: false,
  shareCards: false,
} as const;

export type FlagName = keyof typeof FLAG_DEFAULTS;
export type Flags = Record<FlagName, boolean>;
