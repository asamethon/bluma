/** Gövde parçaları: #etiket ve @anma vurgulanır (sunucunun kuralıyla aynı: harf, rakam, _). */
const TOKEN = /([#@][\p{L}\p{N}_]+)/u;

export type BodyPart = { text: string; kind: 'text' | 'tag' | 'mention' };

export const splitBody = (body: string, { mentions = true } = {}): BodyPart[] =>
  body.split(TOKEN).filter(Boolean).map(text => {
    if (!TOKEN.test(text)) return { text, kind: 'text' };
    if (text.startsWith('#')) return { text, kind: 'tag' };
    return { text, kind: mentions ? 'mention' : 'text' };
  });
