/**
 * Yorum thread'lerinin ölçüleri (genel liste ve paragraf sayfası ortak): iki seviye,
 * yanıtlar kökün avatar hizasından TEK ve sabit girintiyle; iç içe girinti yok.
 */
export const CommentLayout = {
  rootAvatar: 32,
  replyAvatar: 24,
  /** Avatar ile metin arası. */
  gap: 10,
  /** Yanıtın kökün metin hizasına oturan girintisi: kök avatarı + aradaki boşluk. */
  replyIndent: 42,
} as const;
