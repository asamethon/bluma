/**
 * Yazara Sor (v4 Faz 4, PR 4.10) istemci tipleri. Sözleşme: docs/AKIS-API.md
 * "Yazara Sor" (server/feed/routes/questions.js).
 */
import type { FeedUser } from '@/features/feed/types';

/** `GET /v1/users/:id/question-box`: kapalı kutu yalnız `{ open: false }` döner. */
export type QuestionBox =
  | { open: false }
  | { open: true; allowAnonymous: boolean; followersOnly: boolean; answered: number };

export type QuestionStatus = 'pending' | 'answered';

/** Gelen kutusundaki soru. Anonimde `asker` her zaman `null` (sunucu hiç doldurmaz). */
export interface Question {
  id: string;
  body: string;
  anonymous: boolean;
  asker: FeedUser | null;
  status: QuestionStatus | 'deleted' | 'removed';
  createdAt: string;
  answeredAt: string | null;
  answerPostId: string | null;
}

export interface InboxPage {
  items: Question[];
  nextCursor: string | null;
  /** Yalnız ilk sayfada. */
  pendingCount?: number;
}

export interface QuestionSettings {
  enabled: boolean;
  allowAnonymous: boolean;
  followersOnly: boolean;
  /** Ayar satırı yok, varsayılanlar (karar §12-10). */
  isDefault: boolean;
}

export type SettingsPatch = Partial<Pick<QuestionSettings, 'enabled' | 'allowAnonymous' | 'followersOnly'>>;

/** Soru gönderme sonucu: ekranda gösterilecek hata anahtarı ya da başarı. */
export type AskResult = { ok: true } | { ok: false; error: AskError };
export type AskError =
  | 'rate_limited' | 'duplicate_question' | 'links_not_allowed' | 'too_long' | 'empty_body'
  | 'questions_closed' | 'followers_only' | 'anonymous_disabled' | 'failed';
