// Akış servisinin sağlığını yoklar; bluma-cron.sh 5 dakikada bir çağırır.
// Çıkış kodu 0 değilse bluma-cron yöneticiye e-posta atar (cron/alert.js).
//
// E-posta yağmuru olmasın diye: arıza İLK görüldüğünde ve arıza sürdükçe
// saatte bir hata döner; aradaki yoklamalar yalnızca günlüğe yazar.
// Düzelince bir kez "düzeldi" yazar (e-posta değil).
//
//   node check-feed-health.js            (FEED_HEALTH_URL, varsayılan 127.0.0.1:8790)
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const URL_ = process.env.FEED_HEALTH_URL || 'http://127.0.0.1:8790/health';
const STATE = process.env.FEED_HEALTH_STATE || '/var/tmp/bluma-feed-health.json';
const REPEAT_MS = 60 * 60 * 1000;

function readState() {
  try { return JSON.parse(readFileSync(STATE, 'utf8')); } catch { return null; }
}

async function probe() {
  try {
    const response = await fetch(URL_, { signal: AbortSignal.timeout(10_000) });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body.ok) return null;
    return `HTTP ${response.status}: ${JSON.stringify(body)}`;
  } catch (error) {
    return `ulaşılamadı: ${error.message}`;
  }
}

const problem = await probe();
const state = readState();
if (!problem) {
  if (state) console.log('Akış servisi düzeldi.');
  rmSync(STATE, { force: true });
} else {
  const now = Date.now();
  const shouldAlert = !state || now - state.alertedAt >= REPEAT_MS;
  console.error(`Akış servisi sağlıksız (${URL_}): ${problem}`);
  if (shouldAlert) {
    writeFileSync(STATE, JSON.stringify({ since: state?.since ?? now, alertedAt: now }));
    process.exitCode = 1;
  }
}
