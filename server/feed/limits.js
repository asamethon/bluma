// Hız sınırları. Girişliyse kullanıcı başına (uid), misafirse IP başına.
// Bellek deposu: tek süreç çalışıyor (systemd birimi), yeniden başlatmada sıfırlanır.
import rateLimit from 'express-rate-limit';

const limiter = (windowMs, limit, scale) => rateLimit({
  windowMs,
  limit: limit * scale,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => (req.uid ? `u:${req.uid}` : `ip:${req.ip}`),
  handler: (_req, res) => res.status(429).json({ error: 'rate_limited' }),
});

const MIN = 60_000;
const HOUR = 60 * MIN;

/** `scale`: testlerde sınırları gevşetmek için çarpan (üretimde 1). */
export function createLimits(scale = 1) {
  return {
    // Okuma: Akış ekranı 45 sn'de bir yoklar; sayfalama + detay için bol pay.
    read: limiter(MIN, 120, scale),
    // Gönderi ve yanıt: dakikada 5, saatte 30 (spam seli olmasın).
    postBurst: limiter(MIN, 5, scale),
    postHourly: limiter(HOUR, 30, scale),
    // Beğeni, yeniden paylaşım, oy: hızlı dokunuşlar meşru.
    react: limiter(MIN, 60, scale),
    mute: limiter(HOUR, 60, scale),
    // "Şu an okuyor" sinyali: okuyucu dakikada 1 yollar (+ çıkışta silme). Hikâyeler
    // arası hızlı geçişe pay; fazlası 429 ve istemci sessizce atlar.
    presence: limiter(MIN, 10, scale),
    report: limiter(24 * HOUR, 30, scale),
    // "Bu video çalınmıyor" bildirimi: herkesin eşleşmesini etkileyebildiği için dar
    // (okur saatte birkaç şarkı değiştirir). Fazlası 429; istemci yedeğe düşer.
    songReport: limiter(HOUR, 10, scale),
    // Prömiyer sohbeti (PR 4.8): kullanıcı başına 3 sn'de 1, dakikada 15 mesaj. Yoklama
    // (4 sn'de bir GET) genel `read` kovasında.
    premiereBurst: limiter(3_000, 1, scale),
    premiereMinute: limiter(MIN, 15, scale),
  };
}
