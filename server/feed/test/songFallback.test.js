// Gömülemeyen şarkı (cihaz testi: Aşkın Nur Yengi, "Deli Gönlüm"): aramanın seçilebilir
// adayları sıralı saklanır; oynatıcı bir videoyu çalamazsa sıradakine geçilir (yeni arama
// yok), sonuç herkes için önbellekte. Aday kalmazsa `unplayable` (GET 404 unplayable).
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { rankVideos } from '../lib/pickVideo.js';
import { createSongMatcher } from '../services/songMatch.js';
import { setupDb, startApp } from './helpers.js';

const SONG = { title: 'Deli Gönlüm', artist: 'Aşkın Nur Yengi' };
const CANDIDATES = [
  { videoId: 'netdMuzik01', title: 'Aşkın Nur Yengi - Deli Gönlüm', channelTitle: 'netd müzik' },
  { videoId: 'remixVideo1', title: 'Aşkın Nur Yengi - Deli Gönlüm (Remix)', channelTitle: 'DJ' },
  { videoId: 'topicVideo1', title: 'Deli Gönlüm', channelTitle: 'Aşkın Nur Yengi - Topic' },
  { videoId: 'nukhetDuru1', title: 'Nükhet Duru - Deli Gönlüm', channelTitle: 'Nükhet Duru' },
  { videoId: 'efoDeliGon1', title: 'EFO - Deli Gönlüm', channelTitle: 'Dinazor Yapım' },
  { videoId: 'klipVideo01', title: 'Aşkın Nur Yengi - Deli Gönlüm (Official Video)', channelTitle: 'Arşiv' },
];

describe('rankVideos', () => {
  it('Topic önce, sonra sıradan yükleme, en sonda klip; remix ve başka sanatçının aynı adlı şarkısı yok', () => {
    assert.deepEqual(rankVideos(CANDIDATES, SONG), ['topicVideo1', 'netdMuzik01', 'klipVideo01']);
  });
  it('aynı kimlik bir kez', () => {
    assert.deepEqual(rankVideos([CANDIDATES[2], CANDIDATES[2]], SONG), ['topicVideo1']);
  });
});

describe('oynatıcı çalamadı → sıradaki aday', () => {
  let pool;
  let api;
  const calls = { search: 0 };
  const itunes = { lookup: async id => (id === 7 ? SONG : null) };
  // Bildirilen videolar API'ye göre de bozuk: tek bildirim yeter (doğrulama: songReports.test.js).
  const youtube = { enabled: true, search: async () => { calls.search++; return CANDIDATES; }, embeddable: async ids => new Set(ids),
    inspect: async ids => new Map(ids.map(id => [id, { title: '', channelTitle: '', playable: false }])) };
  let matcher;
  const report = (videoId, as = 'ali') => api.call('POST', '/v1/songs/7/youtube/unplayable', { as, body: { videoId } });

  before(async () => {
    pool = await setupDb();
    matcher = createSongMatcher({ pool, itunes, youtube, dailyLimit: 10 });
    api = await startApp(pool, { songs: { enabled: true, find: id => matcher.find(id),
      reportUnplayable: (id, videoId, uid) => matcher.reportUnplayable(id, videoId, uid) } });
  });
  after(async () => { await api.close(); await pool.end(); });
  beforeEach(() => { calls.search = 0; });

  it('ilk eşleşme Topic; adaylar sıralı saklanır', async () => {
    assert.deepEqual((await api.call('GET', '/v1/songs/7/youtube', { as: 'ali' })).body, { videoId: 'topicVideo1' });
    const { rows: [row] } = await pool.query('SELECT candidates, rejected FROM song_matches WHERE track_id = 7');
    assert.deepEqual(row, { candidates: ['topicVideo1', 'netdMuzik01', 'klipVideo01'], rejected: [] });
  });

  it('girdi doğrulanır; giriş şart', async () => {
    assert.equal((await api.call('POST', '/v1/songs/7/youtube/unplayable', { body: { videoId: 'topicVideo1' } })).status, 401);
    assert.equal((await report('kısa')).status, 400);
    assert.equal((await report(undefined)).status, 400);
  });

  it('bildirilen video reddedilir, sıradaki herkes için seçilir; yeni arama yok', async () => {
    assert.deepEqual((await report('topicVideo1')).body, { status: 'matched', videoId: 'netdMuzik01' });
    assert.deepEqual((await api.call('GET', '/v1/songs/7/youtube', { as: 'ece' })).body, { videoId: 'netdMuzik01' });
    assert.equal(calls.search, 0);
  });

  it('eski videoyu geç bildiren okur bugünkü eşleşmeyi alır, bir şey değişmez', async () => {
    assert.deepEqual((await report('topicVideo1', 'ece')).body, { status: 'matched', videoId: 'netdMuzik01' });
    const { rows: [row] } = await pool.query('SELECT rejected FROM song_matches WHERE track_id = 7');
    assert.deepEqual(row.rejected, ['topicVideo1']);
  });

  it('adaylar bitince unplayable; GET 404 unplayable, arama yapılmaz', async () => {
    assert.deepEqual((await report('netdMuzik01')).body, { status: 'matched', videoId: 'klipVideo01' });
    assert.deepEqual((await report('klipVideo01')).body, { status: 'unplayable' });
    const get = await api.call('GET', '/v1/songs/7/youtube', { as: 'ali' });
    assert.equal(get.status, 404);
    assert.equal(get.body.error, 'unplayable');
    assert.deepEqual((await report('klipVideo01')).body, { status: 'unplayable' });
    assert.equal(calls.search, 0);
  });

  it('30 gün sonra kuyruk yeniden arar; reddedilenler sıfırlanır', async () => {
    await pool.query(`UPDATE song_matches SET refreshed_at = now() - interval '31 days' WHERE track_id = 7`);
    assert.equal(await matcher.processQueue(), 1);
    const { rows: [row] } = await pool.query('SELECT status, video_id, rejected FROM song_matches WHERE track_id = 7');
    assert.deepEqual(row, { status: 'matched', video_id: 'topicVideo1', rejected: [] });
  });

  it('eşleşmesi olmayan parça için bildirim no_match', async () => {
    assert.deepEqual((await api.call('POST', '/v1/songs/99/youtube/unplayable', { as: 'ali', body: { videoId: 'topicVideo1' } })).body,
      { status: 'no_match' });
  });
});
