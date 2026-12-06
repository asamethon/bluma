import type { Post } from '../types';

/** Gövde parçaları: #etiket ve @anma vurgulanır (sunucunun kuralıyla aynı: harf, rakam, _). */
const TOKEN = /([#@][\p{L}\p{N}_]+)/u;

export type BodyPart = { text: string; kind: 'text' | 'tag' | 'mention'; userId?: string };

/**
 * `mentions: true` (yazarken) her @kelimeyi vurgular. Yayınlanmış gönderide sunucunun
 * çözdüğü liste verilir: yalnız listedeki kullanıcı anma olur ve kimliğini taşır,
 * eşleşmeyen @kelime düz metin kalır. Eşleşme sunucudaki gibi lower() ile.
 */
export const splitBody = (body: string, { mentions = true }: { mentions?: boolean | Post['mentions'] } = {}): BodyPart[] =>
  body.split(TOKEN).filter(Boolean).map((text): BodyPart => {
    if (!TOKEN.test(text)) return { text, kind: 'text' };
    if (text.startsWith('#')) return { text, kind: 'tag' };
    if (typeof mentions === 'boolean') return { text, kind: mentions ? 'mention' : 'text' };
    const name = text.slice(1).toLowerCase();
    const user = mentions.find(m => m.username?.toLowerCase() === name);
    return user ? { text, kind: 'mention', userId: user.id } : { text, kind: 'text' };
  });
