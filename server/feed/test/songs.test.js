// YouTube eşleştirmesi (v4 Faz 3): aday seçimi, kota, kuyruk, 25 gün yenileme,
// uç durumları. Dış API'ler sahte: ağ yok.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { pickVideo } from '../lib/pickVideo.js';
import { createSongMatcher } from '../services/songMatch.js';
import { setupDb, startApp } from './helpers.js';

const SONG = { title: 'Gymnopedie No.1', artist: 'Erik Satie' };

describe('pickVideo', () => {
  it('Topic kanalını ve resmi sesi seçer; klip/canlı/cover/karaoke/lyric en sona düşer', () => {
    const candidates = [
      { videoId: 'live', title: 'Erik Satie - Gymnopedie No.1 (Live in Paris)', channelTitle: 'Piano Fan' },
      { videoId: 'cover', title: 'Gymnopedie No.1 piano cover', channelTitle: 'Someone' },
      { videoId: 'plain', title: 'Gymnopedie No.1', channelTitle: 'Piano Classics' },
      { videoId: 'topic', title: 'Gymnopedie No.1', channelTitle: 'Erik Satie - Topic' },
      { videoId: 'official', title: 'Erik Satie - Gymnopedie No.1 (Official Audio)', channelTitle: 'Label' },
    ];
    assert.equal(pickVideo(candidates, SONG), 'topic');
    assert.equal(pickVideo(candidates.filter(item => item.videoId !== 'topic'), SONG), 'official');
    // Resmi ses ve Topic yoksa sıradan yükleme, sürümlerden önce gelir.
    assert.equal(pickVideo(candidates.slice(0, 3), SONG), 'plain');
    // Yalnız sürümler kaldıysa yine seçilir; sanatçı adı geçen önde.
    assert.equal(pickVideo(candidates.slice(0, 2), SONG), 'live');
  });

  it('klip ve lyric video, sıradan yüklemenin ve Topic canlı kaydın arkasında', () => {
    const song = { title: 'Gece Treni', artist: 'Kuzey Sesi' };
    const clip = { videoId: 'clip', title: 'Kuzey Sesi - Gece Treni (Official Music Video)', channelTitle: 'Kuzey Sesi' };
    const lyric = { videoId: 'lyric', title: 'Kuzey Sesi - Gece Treni (Lyric Video)', channelTitle: 'Kuzey Sesi' };
    const karaoke = { videoId: 'karaoke', title: 'Gece Treni Karaoke', channelTitle: 'Sing' };
    const topicLive = { videoId: 'topicLive', title: 'Gece Treni (Canlı)', channelTitle: 'Kuzey Sesi - Topic' };
    const plain = { videoId: 'plain', title: 'Gece Treni', channelTitle: 'Müzik Arşivi' };
    assert.equal(pickVideo([clip, lyric, karaoke, topicLive, plain], song), 'plain');
    assert.equal(pickVideo([karaoke, lyric, clip], song), 'clip');
  });

  it('remix, slowed, nightcore gibi başka kayıtlar hiç seçilmez', () => {
    const remix = { videoId: 'r', title: 'Gymnopedie No.1 (Slowed + Reverb)', channelTitle: 'Erik Satie - Topic' };
    assert.equal(pickVideo([remix], SONG), null);
  });

  it('şarkı adı geçmeyen aday seçilmez; Türkçe karakter ve ekler tolere edilir', () => {
    assert.equal(pickVideo([{ videoId: 'x', title: 'Başka bir şarkı', channelTitle: 'Topic' }], SONG), null);
    const turkish = { title: 'Gülümse (Remastered 2011)', artist: 'Sezen Aksu' };
    assert.equal(pickVideo([{ videoId: 'g', title: 'Sezen Aksu - Gulumse', channelTitle: 'Sezen Aksu - Topic' }], turkish), 'g');
    const live = { title: 'Live Forever', artist: 'Oasis' };
    assert.equal(pickVideo([{ videoId: 'l', title: 'Oasis - Live Forever (Official Video)', channelTitle: 'Oasis' }], live), 'l');
  });
});

describe('eşleştirme, kota ve yenileme', () => {
  let pool;
  let api;
  const calls = { search: 0, lookup: 0 };
  const catalog = new Map([[1, SONG], [2, { title: 'Bilinmeyen Parça', artist: 'Yok' }], [3, SONG], [4, SONG]]);
  const alive = new Set(['topic']);
  const itunes = { lookup: async id => { calls.lookup++; return catalog.get(id) ?? null; } };
  const youtube = {
    enabled: true,
    search: async query => {
      calls.search++;
      return query.includes('Bilinmeyen') ? [] : [{ videoId: 'topic', title: 'Gymnopedie No.1', channelTitle: 'Erik Satie - Topic' }];
    },
    embeddable: async ids => new Set(ids.filter(id => alive.has(id))),
  };
  let matcher;

  before(async () => {
    pool = await setupDb();
    matcher = createSongMatcher({ pool, itunes, youtube, dailyLimit: 2 });
    api = await startApp(pool, { songs: { enabled: true, find: id => matcher.find(id) } });
  });
  after(async () => { await api.close(); await pool.end(); });
  beforeEach(() => { calls.search = 0; calls.lookup = 0; });

  it('ilk istek arar ve kaydeder, ikincisi önbellekten; katalogda yoksa 404', async () => {
    assert.equal((await api.call('GET', '/v1/songs/1/youtube')).status, 401);
    const first = await api.call('GET', '/v1/songs/1/youtube', { as: 'ali' });
    assert.deepEqual([first.status, first.body], [200, { videoId: 'topic' }]);
    await api.call('GET', '/v1/songs/1/youtube', { as: 'ece' });
    assert.deepEqual(calls, { search: 1, lookup: 1 });
    assert.equal((await api.call('GET', '/v1/songs/2/youtube', { as: 'ali' })).body.error, 'no_match');
    assert.equal((await api.call('GET', '/v1/songs/999/youtube', { as: 'ali' })).status, 404, 'iTunes’ta yok');
    assert.equal((await api.call('GET', '/v1/songs/abc/youtube', { as: 'ali' })).status, 400);
  });

  it('kota dolunca 202 kuyruk; ertesi gün iş kuyruğu arar', async () => {
    const queued = await api.call('GET', '/v1/songs/3/youtube', { as: 'ali' });
    assert.deepEqual([queued.status, queued.body], [202, { status: 'queued' }]);
    assert.equal(calls.search, 0, 'kota (2) önceki testte doldu');
    await pool.query('DELETE FROM youtube_quota');
    assert.equal(await matcher.processQueue(), 1);
    assert.deepEqual((await api.call('GET', '/v1/songs/3/youtube', { as: 'ali' })).body, { videoId: 'topic' });
  });

  it('25 günü geçen eşleşme yenilenir; silinen video gone olur ve ertesi gün yeniden aranır', async () => {
    await pool.query("UPDATE song_matches SET refreshed_at = now() - interval '26 days' WHERE track_id IN (1, 3)");
    alive.clear();
    assert.equal(await matcher.refresh(), 2);
    const { rows } = await pool.query('SELECT status, video_id FROM song_matches WHERE track_id = 1');
    assert.deepEqual(rows[0], { status: 'gone', video_id: null });
    assert.equal(await matcher.processQueue(), 0, 'gone satır aynı gün aranmaz');
    await pool.query("UPDATE song_matches SET refreshed_at = now() - interval '2 days' WHERE status = 'gone'");
    await pool.query('DELETE FROM youtube_quota');
    assert.equal(await matcher.processQueue(), 2);
  });

  it('30 günden eski eşleşme sunulmaz (yenileme düşmüşse yeniden aranır)', async () => {
    await pool.query("UPDATE song_matches SET refreshed_at = now() - interval '31 days' WHERE track_id = 1");
    await pool.query('DELETE FROM youtube_quota');
    await api.call('GET', '/v1/songs/1/youtube', { as: 'ali' });
    assert.equal(calls.search, 1);
  });

  it('YouTube 403 (kota aşımı) günün kotasını kapatır, satır kuyrukta kalır', async () => {
    const failing = createSongMatcher({ pool, itunes, dailyLimit: 5, youtube: { ...youtube,
      search: async () => { const error = new Error('quota'); error.status = 403; throw error; } } });
    await pool.query('DELETE FROM youtube_quota');
    assert.deepEqual(await failing.find(4), { status: 'queued' });
    const { rows } = await pool.query('SELECT searches FROM youtube_quota');
    assert.equal(rows[0].searches, 5);
  });

  it('anahtar yoksa uç 503', async () => {
    const off = await startApp(pool);
    assert.equal((await off.call('GET', '/v1/songs/1/youtube', { as: 'ali' })).status, 503);
    await off.close();
  });
});

describe('saatlik işler, anahtarsız', () => {
  let pool;
  before(async () => { pool = await setupDb(); });
  after(() => pool.end());

  it('YOUTUBE_API_KEY yokken YouTube adımları hiç çağrılmaz, hata loglanmaz', async () => {
    const { runHourly } = await import('../jobs.js');
    const { createYouTube } = await import('../lib/musicApis.js');
    const youtube = createYouTube('');
    assert.equal(youtube.enabled, false);
    const touched = [];
    const songs = { refresh: async () => touched.push('refresh'), processQueue: async () => touched.push('queue') };
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args);
    try {
      await runHourly({ pool, notifier: { readerNotices: async () => {} }, songs, youtubeEnabled: youtube.enabled });
    } finally {
      console.error = original;
    }
    assert.deepEqual(touched, []);
    assert.deepEqual(errors, []);
  });
});
