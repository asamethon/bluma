// Async işleyici sarmalayıcısı: bilinen hataları HTTP koduna çevirir.
import { BadRequest } from '../lib/cursor.js';
import { HttpError } from '../services/createPost.js';

export const handle = fn => async (req, res, next) => {
  try {
    const result = await fn(req, res);
    if (result !== undefined && !res.headersSent) res.json(result);
  } catch (error) {
    if (error instanceof BadRequest) return res.status(400).json({ error: error.code });
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.code });
    // Postgres: var olmayan gönderiye FK (silinmiş alıntı vb.) ya da kural ihlali.
    if (error?.code === '23503') return res.status(404).json({ error: 'post_not_found' });
    if (error?.code === '23514' || error?.code === '22P02') return res.status(400).json({ error: 'bad_input' });
    return next(error);
  }
};
