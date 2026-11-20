/**
 * Kişiye özel, süreli profil rozeti (users/{uid}.celebration). Yalnızca admin
 * script'i yazar (scripts/celebration/celebration.cjs); kural istemciyi engeller.
 * Metinler veride durur çünkü her kutlama tek seferliktir.
 *
 * Tarihler BİLEREK sayı (epoch ms): oturum önbelleği JSON'dan geçer, Timestamp
 * orada şekil değiştirir ve profil kaydı alanı "değişmiş" gösterip kurala takılırdı.
 */
export interface Celebration {
  label: string;
  /** Rozetin sol parçasındaki kısa işaret (ör. "19"); yoksa çiçek çizilir. */
  mark?: string;
  title: string;
  note: string;
  /** Tam ekran afiş (https). Varsa doğum günü ilk açılışta bir kez gösterilir. */
  posterUrl?: string;
  startsAt: number;
  endsAt: number;
}
