// Wrapped 2026: taranan kayıtlar için arama tabloları ve uygunluk kuralları (saf).
import { ms } from './collect.js';

/** Bundan uzun adres görsel adresi sayılmaz (base64 ya da bozuk veri olabilir). */
const MAX_IMAGE_URL = 2048;

/**
 * Özete yalnız gerçek görsel ADRESİ girer: http(s) ile başlayan ve 2048
 * karakterden kısa. Eski kapak/profil fotoğrafları Firestore'da base64 data URI
 * olarak duruyor; olduğu gibi kopyalanınca doküman 1 MiB sınırını aşıyordu.
 * Diğer her şey null (istemci yer tutucu gösterir).
 * @public kök testte (__tests__/wrappedApplySize.test.ts) doğrulanır.
 */
export function safeImageUrl(value) {
  if (typeof value !== 'string' || value.length >= MAX_IMAGE_URL) return null;
  return /^https?:\/\//.test(value) ? value : null;
}

/**
 * Üye sayılan hesap: users dokümanı VE Auth kaydı var, Auth'ta devre dışı değil.
 * Silinen hesap iki yerden de kalkar; banlı (cihaz banı) ve doğrulanmadığı için
 * kapatılan hesap Auth'ta `disabled`. Firestore'da ayrı bir silindi/banlı alanı yok.
 */
export function buildIndex(raw) {
  const users = new Map(raw.users.map((u) => [u.id, u.data]));
  const eligible = new Set(raw.users.filter((u) => {
    const a = raw.auth.get(u.id);
    return a && !a.disabled;
  }).map((u) => u.id));

  const stories = new Map(raw.stories.map(({ id, data }) => [id, {
    id,
    authorId: data.authorId,
    title: typeof data.title === 'string' ? data.title.trim() : '',
    genre: data.category || 'other',
    coverImage: data.coverImage || null,
    chapters: Number(data.chaptersCount) || 0,
    views: Number(data.viewsCount) || 0,
    createdAt: ms(data.createdAt),
    // Yayında = isPublished, gizlenmemiş, silinmekte değil (istemci akışlarıyla aynı).
    published: data.isPublished === true && data.isHidden !== true && !data.deletingAt,
  }]));
  const writers = new Set([...stories.values()].filter((s) => s.published).map((s) => s.authorId));

  const blocked = new Set(raw.blocks.map((b) => `${b.from}>${b.to}`));
  const blockedEither = (a, b) => blocked.has(`${a}>${b}`) || blocked.has(`${b}>${a}`);
  const isPrivate = (uid) => users.get(uid)?.privacy?.privateAccount === true;

  /** Başka birine gösterilebilir kişi: üye, gizli değil, engel yok. */
  const canFeature = (authorId, viewer) =>
    authorId !== viewer && eligible.has(authorId) && !isPrivate(authorId) && !blockedEither(authorId, viewer);

  let joinedFromAuth = 0;
  return {
    users, eligible, stories, writers, canFeature,
    get joinedFromAuth() { return joinedFromAuth; },
    /** Kartta gösterilecek hikâye: yayında ve yazarı gösterilebilir. */
    showable: (storyId, viewer) => {
      const s = stories.get(storyId);
      return !!s && s.published && !!s.title && canFeature(s.authorId, viewer);
    },
    /** users.createdAt; yoksa Auth'un hesap oluşturma tarihi (milestone-1k ile aynı). */
    joinedAt(uid) {
      const own = ms(users.get(uid)?.createdAt);
      if (own !== null) return new Date(own).toISOString();
      const fromAuth = raw.auth.get(uid)?.createdAt ?? null;
      if (fromAuth === null) return null;
      joinedFromAuth += 1;
      return new Date(fromAuth).toISOString();
    },
    founderNumber(uid) {
      const n = users.get(uid)?.memberNumber;
      return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null;
    },
    person(uid) {
      const u = users.get(uid) ?? {};
      return {
        id: uid,
        displayName: u.displayName || u.username || '',
        username: u.username || null,
        profileImage: safeImageUrl(u.profileImage),
      };
    },
  };
}

export function storyRef(ix, storyId) {
  const s = ix.stories.get(storyId);
  const author = ix.person(s.authorId);
  return {
    id: s.id,
    title: s.title,
    coverImage: safeImageUrl(s.coverImage),
    genre: s.genre,
    authorName: author.displayName || null,
    authorUsername: author.username,
    chapterCount: s.chapters,
    createdAt: s.createdAt === null ? null : new Date(s.createdAt).toISOString(),
  };
}
