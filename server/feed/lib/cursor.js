// İmleçli sayfalama: imleç istemciye opak base64url JSON olarak gider.
// Bozuk imleç 400 döndürür (sessizce ilk sayfaya düşmek kopya üretir).

export class BadRequest extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export function encodeCursor(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** `shape`: alan adı → 'string' | 'number'. Eksik/yanlış tip → BadRequest. */
export function decodeCursor(raw, shape) {
  if (raw == null || raw === '') return null;
  let value;
  try {
    value = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
  } catch {
    throw new BadRequest('bad_cursor');
  }
  if (!value || typeof value !== 'object') throw new BadRequest('bad_cursor');
  for (const [key, type] of Object.entries(shape)) {
    if (typeof value[key] !== type || (type === 'number' && !Number.isFinite(value[key]))) {
      throw new BadRequest('bad_cursor');
    }
  }
  return value;
}

/** Sayfa boyu: varsayılan 20, en fazla 50. */
export function pageSize(raw, fallback = 20) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 50) : fallback;
}

/** `/:id` parametresi → pozitif tamsayı ya da BadRequest. */
export function postIdParam(raw) {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) throw new BadRequest('bad_id');
  return id;
}
