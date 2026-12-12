// "Bu video çalınmıyor" bildiriminin kötüye kullanıma karşı korunması ve eski
// eşleşmelerin yeniden değerlendirilmesi (scripts/rematch-songs.js). Dış API'ler sahte.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, beforeEach, describe, it } from 'node:test';
import { promisify } from 'node:util';
import { playableHere } from '../lib/musicApis.js';
import { createSongMatcher } from '../services/songMatch.js';
import { TEST_DB, setupDb, startApp } from './helpers.js';

const SONG = { title: 'Deli Gönlüm', artist: 'Aşkın Nur Yengi' };
const CANDIDATES = [
  { videoId: 'topicVideo1', title: 'Deli Gönlüm', channelTitle: 'Aşkın Nur Yengi - Topic' },
  { videoId: 'netdMuzik01', title: 'Aşkın Nur Yengi - Deli Gönlüm', channelTitle: 'netd müzik' },
];

describe('playableHere', () => {
  const ok = { status: { embeddable: true, privacyStatus: 'public', uploadStatus: 'processed' }, contentDetails: {} };
  it('gömülebilir, herkese açık, TR kısıtsız → çalınır', () => assert.equal(playableHere(ok), true));
  it('gömme kapalı, gizli, işlenmemiş, yok → çalınmaz', () => {
    assert.equal(playableHere({ ...ok, status: { ...ok.status, embeddable: false } }), false);
    assert.equal(playableHere({ ...ok, status: { ...ok.status, privacyStatus: 'private' } }), false);
    assert.equal(playableHere({ ...ok, status: { ...ok.status, uploadStatus: 'rejected' } }), false);
    assert.equal(playableHere(undefined), false);
  });
  it('bölge: TR engelli ya da izin listesinde yoksa çalınmaz', () => {
    assert.equal(playableHere({ ...ok, contentDetails: { regionRestriction: { blocked: ['TR', 'DE'] } } }), false);
    assert.equal(playableHere({ ...ok, contentDetails: { regionRestriction: { allowed: ['US'] } } }), false);
    assert.equal(playableHere({ ...ok, contentDetails: { regionRestriction: { allowed: ['US', 'TR'] } } }), true);
    assert.equal(playableHere({ ...ok, contentDetails: { regionRestriction: { blocked: ['DE'] } } }), true);
  });
});

describe('bildirim doğrulaması', () => {
  let pool;
  let api;
  let matcher;
  let clock = 1_000_000;
  const broken = new Set();
  const calls = { inspect: 0 };
  let inspectFails = false;
  const youtube = {
    enabled: true,
    search: async () => CANDIDATES,
    inspect: async ids => {
      calls.inspect++;
      if (inspectFails) throw new Error('upstream 500');
      return new Map(ids.map(id => [id, { title: '', channelTitle: '', playable: !broken.has(id) }]));
    },
  };
  const itunes = { lookup: async () => SONG };
  const report = (videoId, as) => api.call('POST', '/v1/songs/7/youtube/unplayable', { as, body: { videoId } });
  const current = async () => (await pool.query('SELECT status, video_id FROM song_matches WHERE track_id = 7')).rows[0];

  before(async () => {
    pool = await setupDb();
    matcher = createSongMatcher({ pool, itunes, youtube, dailyLimit: 10, now: () => clock });
    api = await startApp(pool, { songs: { enabled: true, find: id => matcher.find(id),
      reportUnplayable: (id, videoId, uid) => matcher.reportUnplayable(id, videoId, uid) } });
  });
  after(async () => { await api.close(); await pool.end(); });
  beforeEach(async () => {
    calls.inspect = 0;
    inspectFails = false;
    broken.clear();
    clock += 60 * 60_000; // önbellek ve pencere testten teste taşmasın
    await pool.query('DELETE FROM song_matches');
    await api.call('GET', '/v1/songs/7/youtube', { as: 'ali' });
  });

  it('API\'ye göre sağlam video: tek kullanıcı (tekrar tekrar da) değiştiremez', async () => {
    assert.deepEqual((await report('topicVideo1', 'ali')).body, { status: 'matched', videoId: 'topicVideo1' });
    assert.deepEqual((await report('topicVideo1', 'ali')).body, { status: 'matched', videoId: 'topicVideo1' });
    assert.deepEqual(await current(), { status: 'matched', video_id: 'topicVideo1' });
    assert.equal(calls.inspect, 1, 'doğrulama önbellekli');
  });

  it('sağlam video: ikinci farklı kullanıcı bildirince sıradakine geçilir', async () => {
    await report('topicVideo1', 'ali');
    assert.deepEqual((await report('topicVideo1', 'ece')).body, { status: 'matched', videoId: 'netdMuzik01' });
    assert.deepEqual(await current(), { status: 'matched', video_id: 'netdMuzik01' });
  });

  it('24 saati geçmiş bildirim sayılmaz', async () => {
    await report('topicVideo1', 'ali');
    clock += 25 * 60 * 60_000;
    assert.deepEqual((await report('topicVideo1', 'ece')).body, { status: 'matched', videoId: 'topicVideo1' });
  });

  it('API\'ye göre bozuk video (gömme kapalı / TR / silinmiş): tek bildirim yeter', async () => {
    broken.add('topicVideo1');
    assert.deepEqual((await report('topicVideo1', 'ali')).body, { status: 'matched', videoId: 'netdMuzik01' });
  });

  it('doğrulanamazsa (API hatası) sağlam sayılır: iki kullanıcı gerekir', async () => {
    inspectFails = true;
    assert.deepEqual((await report('topicVideo1', 'ali')).body, { status: 'matched', videoId: 'topicVideo1' });
    assert.deepEqual((await report('topicVideo1', 'ece')).body, { status: 'matched', videoId: 'netdMuzik01' });
  });

  it('eşleşme olmayan video için API çağrılmaz', async () => {
    assert.deepEqual((await report('netdMuzik01', 'ali')).body, { status: 'matched', videoId: 'topicVideo1' });
    assert.equal(calls.inspect, 0);
  });

  it('adaylar bitince unplayable (iki kullanıcıyla)', async () => {
    broken.add('topicVideo1');
    await report('topicVideo1', 'ali');
    await report('netdMuzik01', 'ali');
    assert.deepEqual((await report('netdMuzik01', 'ece')).body, { status: 'unplayable' });
  });

  it('kullanıcı başına saatte 10 bildirim; fazlası 429', async () => {
    const strict = await startApp(pool, { limitScale: 1, songs: { enabled: true, find: id => matcher.find(id),
      reportUnplayable: (id, videoId, uid) => matcher.reportUnplayable(id, videoId, uid) } });
    try {
      const statuses = [];
      for (let i = 0; i < 11; i++) {
        statuses.push((await strict.call('POST', '/v1/songs/7/youtube/unplayable', { as: 'kotu', body: { videoId: 'xxxxxxxxxxx' } })).status);
      }
      assert.deepEqual(statuses, [...Array(10).fill(200), 429]);
    } finally {
      await strict.close();
    }
  });
});

describe('scripts/rematch-songs.js', () => {
  const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'rematch-songs.js');
  let pool;
  let server;
  let base;
  const searched = [];
  // Mevcut eşleşmeler: 1 sıradan yükleme (Deli Gönlüm), 2 Topic (kalır), 3 silinmiş, 4 arama boş ama eski çalınıyor.
  const VIDEOS = {
    oldNetd0001: { snippet: { title: 'Aşkın Nur Yengi - Deli Gönlüm', channelTitle: 'netd müzik' } },
    topicGece01: { snippet: { title: 'Gece Treni', channelTitle: 'Kuzey Sesi - Topic' } },
    plainLast01: { snippet: { title: 'Son Şarkı', channelTitle: 'Arşiv' } },
  };
  const SEARCH = {
    'Aşkın Nur Yengi Deli Gönlüm': [{ id: { videoId: 'topicDeli01' }, snippet: { title: 'Deli Gönlüm', channelTitle: 'Aşkın Nur Yengi - Topic' } },
      { id: { videoId: 'oldNetd0001' }, snippet: { title: 'Aşkın Nur Yengi - Deli Gönlüm', channelTitle: 'netd müzik' } }],
    'Yok Olan Kayıp': [{ id: { videoId: 'kayipYeni01' }, snippet: { title: 'Kayıp', channelTitle: 'Yok Olan - Topic' } }],
    'Arşivci Son Şarkı': [],
  };
  const run = (...args) => promisify(execFile)(process.execPath, [SCRIPT, ...args], {
    env: { ...process.env, DATABASE_URL: TEST_DB, YOUTUBE_API_KEY: 'test', YOUTUBE_API_BASE: base, YOUTUBE_DAILY_SEARCH_LIMIT: '22' },
  });
  const rows = async () => Object.fromEntries((await pool.query(
    'SELECT track_id, status, video_id, candidates FROM song_matches ORDER BY track_id')).rows
    .map(row => [row.track_id, [row.status, row.video_id, row.candidates]]));

  before(async () => {
    pool = await setupDb();
    server = createServer((req, res) => {
      const url = new URL(req.url, 'http://x');
      let items = [];
      if (url.pathname.endsWith('/search')) {
        searched.push(url.searchParams.get('q'));
        items = SEARCH[url.searchParams.get('q')] ?? [];
      } else {
        items = url.searchParams.get('id').split(',').filter(id => VIDEOS[id]).map(id => ({
          id, ...VIDEOS[id], status: { embeddable: true, privacyStatus: 'public', uploadStatus: 'processed' }, contentDetails: {} }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ items }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
    await pool.query(`INSERT INTO song_matches (track_id, title, artist, video_id, status, matched_at, refreshed_at) VALUES
      (1, 'Deli Gönlüm', 'Aşkın Nur Yengi', 'oldNetd0001', 'matched', now(), now()),
      (2, 'Gece Treni', 'Kuzey Sesi', 'topicGece01', 'matched', now(), now()),
      (3, 'Kayıp', 'Yok Olan', 'silinmis001', 'matched', now(), now()),
      (4, 'Son Şarkı', 'Arşivci', 'plainLast01', 'matched', now(), now())`);
    // Yeni sıralamayla aranmış satır: dokunulmaz.
    await pool.query(`INSERT INTO song_matches (track_id, title, artist, video_id, status, candidates, refreshed_at)
      VALUES (5, 'Yeni', 'Yeni', 'yeniTopic01', 'matched', ARRAY['yeniTopic01'], now())`);
  });
  after(async () => { server.close(); await pool.end(); });

  it('argümansız kullanım yazar, kuru çalıştırma hiçbir şey yazmaz ve aramaz', async () => {
    await assert.rejects(run(), error => /Kullanım/.test(error.stdout));
    const before = await rows();
    const { stdout } = await run('--dry-run');
    assert.match(stdout, /Eski eşleşme \(aday listesi boş\): 4 satır/);
    assert.match(stdout, /Kalır .*: 1/);
    assert.match(stdout, /Yeniden aranacak: 3/);
    assert.match(stdout, /1 {2}Aşkın Nur Yengi - Deli Gönlüm {2}\[oldNetd0001\] Topic \/ resmi ses değil/);
    assert.match(stdout, /en çok 2 arama \(200 birim\)/, 'günlük 22 - 20 ayrılmış');
    assert.deepEqual(searched, []);
    assert.deepEqual(await rows(), before);
  });

  it('--yes: kota payı kadar arar, durur; ertesi gün kaldığı yerden sürer', async () => {
    const { stdout } = await run('--yes');
    assert.match(stdout, /Arandı: 2, değişti: 2, kalan: 1/);
    let state = await rows();
    assert.deepEqual(state[1], ['matched', 'topicDeli01', ['topicDeli01', 'oldNetd0001']]);
    assert.deepEqual(state[2], ['matched', 'topicGece01', ['topicGece01']], 'Topic kaldı, yeniden okunmaz');
    assert.deepEqual(state[3], ['matched', 'kayipYeni01', ['kayipYeni01']]);
    assert.deepEqual(state[4], ['matched', 'plainLast01', []], 'kota bitti, sırada');
    assert.deepEqual(state[5], ['matched', 'yeniTopic01', ['yeniTopic01']]);

    await pool.query('DELETE FROM youtube_quota'); // ertesi gün
    const second = await run('--yes');
    assert.match(second.stdout, /Eski eşleşme \(aday listesi boş\): 1 satır/);
    state = await rows();
    assert.deepEqual(state[4], ['matched', 'plainLast01', ['plainLast01']], 'arama boş, eski video çalınıyor: kalır');
    assert.equal(searched.length, 3);
    const { stdout: third } = await run('--dry-run');
    assert.match(third, /: 0 satır/);
  });
});
