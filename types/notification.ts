import type { FirestoreDate } from './firestore';
// Bildirim metninin dilden bağımsız tarifi: metin okuyanın cihazında üretilir.
export interface NotificationI18n {
  titleKey: string;
  messageKey?: string;
  params?: Record<string, string | number>;
}

type NotificationType =
  | 'follow'
  | 'follow_request'
  | 'follow_accepted'
  | 'like'
  | 'comment'
  | 'mention'
  | 'story_published'
  | 'new_chapter'
  | 'chapter_reminder'
  // Prömiyer (Akış servisi, PR 4.8): okura "Prömiyer başladı", yazara özet hazır.
  | 'premiere_started'
  | 'premiere_summary'
  | 'poll_result'
  // Yazara Sor (Akış servisi, PR 4.10): yazara yeni soru (gönderen kimliği YOK) · sorana yanıt.
  | 'question_received'
  | 'question_answered'
  // Sadık Okur (Akış servisi, PR 4.11): listeye yeni giren okura, okur + hikâye başına tek.
  | 'loyal_reader'
  // Planlı yayın (Akış servisi, PR 4.2/4.7): plan iptal edildi · yazara plan yayınlanamadı.
  | 'chapter_postponed'
  | 'schedule_failed'
  // Dönüm noktası (Akış servisi, PR 4.12): yazara okur · takipçi · bölüm eşiği; kutlama ekranı açar.
  | 'milestone'
  | 'welcome'
  | 'conversation_announcement'
  | 'board_post'
  | 'announcement'
  | 'verify_email'
  // Akış moderasyonu: şikâyet sonucu (feed API, Admin SDK ile yazar).
  | 'report_resolved'
  // Gönderi etkileşimi (Akış servisi, FEED_NOTICES): yanıt, alıntı, bahsetme olay başına;
  // beğeni ve yeniden paylaşım özet ("X ve N kişi daha"). `data.postId` açılacak gönderi.
  | 'post_reply'
  | 'post_quote'
  | 'post_mention'
  | 'post_like'
  | 'post_repost';

export interface Notification {
  id: string;
  userId: string;
  senderId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: {
    storyId?: string;
    conversationId?: string;
    conversationTitle?: string;
    commentId?: string;
    parentId?: string;
    followerId?: string;
    storyTitle?: string;
    commentText?: string;
    followerProfileImage?: string;
    likerProfileImage?: string;
    commenterProfileImage?: string;
    chapterIndex?: string;
    /** İstemci bildirimlerinde metin; Akış servisinin okuyucu bildirimlerinde sayı (3.13). */
    chapterNumber?: string | number;
    /** Kalıcı bölüm kimliği (okuyucu bildirimleri). */
    chapterId?: string;
    /** Yazara Sor (PR 4.10): soru; yanıtta Akış gönderisi; günlük özette `digest` + `count`. */
    questionId?: string;
    postId?: string;
    /** Gönderi etkileşiminde alıcının etkilenen gönderisi (yanıtlanan / alıntılanan). */
    targetPostId?: string;
    digest?: boolean;
    count?: number;
    /** Sadık Okur (PR 4.11): listedeki sıra. */
    rank?: number;
    authorId?: string;
    authorName?: string;
    /** Dönüm noktası (PR 4.12): ölçü, eşik, ilk bölümden bu yana gün, kartın künyesi ve kapağı. */
    metric?: 'readers' | 'followers' | 'chapters';
    value?: number;
    days?: number | null;
    handle?: string | null;
    coverImage?: string | null;
    boardOwnerId?: string;
    url?: string;
    route?: string;
    tag?: string;
    i18n?: NotificationI18n;
  };
  isRead: boolean;
  createdAt: FirestoreDate;
  updatedAt: FirestoreDate;
  // İstemcide doldurulur (dokümanda saklanmaz): avatar ve eski kayıtların
  // metnini yerelleştirmek için gönderenin adı.
  senderName?: string;
  senderAvatar?: string;
}

export interface NotificationSettings {
  userId: string;
  followNotifications: boolean;
  likeNotifications: boolean;
  commentNotifications: boolean;
  mentionNotifications: boolean;
  storyNotifications: boolean;
  pushNotifications: boolean;
  updatedAt: FirestoreDate;
}

/**
 * Cihazın bildirim izni. `askable`: sistem penceresi gösterilebilir.
 * `blocked`: yalnızca telefonun Ayarlar'ından açılır (iOS'ta bir kez
 * reddedilince böyle kalır). `provisional`: iOS geçici izni; bildirim yalnız
 * Bildirim Merkezi'ne sessizce düşer, tam izne yükseltilebilir.
 * `unsupported`: simülatör / yerel emülatör.
 */
export type PushPermission = 'granted' | 'provisional' | 'askable' | 'blocked' | 'unsupported';

/** Yumuşak izin kartını açan an. `chapter_end`: okur bölüm sonunda "Haber ver" dedi (açık istek). */
export type PushPromptReason = 'follow' | 'comment' | 'chapter_end';
