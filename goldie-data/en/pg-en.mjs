// YALNIZ YEREL: İngilizce mağaza kareleri için Postgres demo verisini çevirir (bluma_feed_en kopyası).
// Metne göre eşler; seed-demo / seed-author-demo yeniden koşunca tekrar çalıştırılabilir.
//   node goldie-data/en/pg-en.mjs postgres://bluma@localhost:5439/bluma_feed_en_dev
import { createRequire } from 'node:module';
import { READERS, STORIES, USERS, KIRIK_24 } from './content.mjs';
import { KIRIK_24 as KIRIK_TR } from '../prose.mjs';

const require = createRequire(new URL('../../server/feed/package.json', import.meta.url).pathname);
const pg = require('pg');
const url = process.argv[2];
if (!/^postgres:\/\/[^@]+@(localhost|127\.0\.0\.1):5439\/bluma_feed_en_dev$/.test(url ?? '')) throw new Error('Yalnız yerel bluma_feed_en_dev.');
const IMG = 'http://127.0.0.1:8799';

const TEXT = {
  // Akış gönderileri
  'Evet! Haydarpaşa–Kars hattından bir fotoğraf, biraz karanlıkta bıraktım.': 'Yes! It’s a photo of an old night line. I left it a little dark on purpose.',
  'Makinistin kızı teorisi çok güçlü ama trenin saati tutmuyor bence.': 'The engineer’s-daughter theory is strong, but the train’s clock doesn’t add up for me.',
  'Bu yorumu kaydettim.': 'Saving this comment.',
  'Cuma çok uzak…': 'Friday is so far away…',
  'Ben de defter diyecektim!': 'I was about to say the notebook!',
  '@eceokur makinistin defterini de unutma, 4. bölümde sayfası eksikti.': '@evareads don’t forget the engineer’s notebook, a page was missing in chapter 4.',
  'BİLİYORDUM. Cuma’yı bekleyemeyeceğim.': 'I KNEW IT. I can’t wait until Friday.',
  'Bilet detayını fark eden ilk kişi sensin. Başka bir şey söylemiyorum.': 'You’re the first one to notice the ticket detail. That’s all I’m saying.',
  'Dönecek, ama kimsenin beklediği gibi değil. 14. bölümü bekleyin.': 'She’s coming back, but not the way anyone expects. Wait for chapter 14.',
  'Bu teoriye katılıyorum ama bir eksik var: bilet görevlisi de aynı kadın olabilir mi?': 'I agree with this theory, but one thing is missing: could the ticket inspector be the same woman?',
  'Adanın Defteri’nin 19. bölümünü yazarken üç kez durup pencereye baktım. Bu hafta sonu geliyor, bir sahil kasabasına geri dönüyoruz. #adanındefteri':
    'While writing chapter 19 of The Island Notebook, I stopped three times to stare out the window. It’s coming this weekend: we’re going back to a seaside town. #islandnotebook',
  'Son Tren’in 11. bölüm şarkısı tekrar modunda. Bu bölümü şarkısız okumak yasak olmalı.': 'The chapter 11 song from The Last Train is on repeat. Reading this chapter without it should be illegal.',
  '10. bölümün sonundaki mektup her şeyi değiştirdi. Kimin yazdığından artık eminim.': 'The letter at the end of chapter 10 changed everything. Now I’m sure who wrote it.',
  'Bu cümleyi yazdığım gece dışarıda gerçekten kar yağıyordu.': 'It really was snowing outside the night I wrote this sentence.',
  'Adanın Defteri 19. bölüm geliyor ve kararı size bırakıyorum. Sahil evinin anahtarı kimde kalsın?': 'Chapter 19 of The Island Notebook is coming, and I’m leaving this one to you. Who should keep the key to the beach house?',
  'Kulaklık önerilir, bölüm şarkısı ekli. Üçüncü durağa bir bölüm kaldı.': 'Headphones recommended, chapter song attached. One chapter left until the third stop.',
  'Gece Vardiyası’nın yeni bölümünü okuyan herkesin şu anki hâli:': 'Everyone who just read the new Night Shift chapter:',
  'Prömiyer Cuma 21:00’de. Bölümü bitiren herkesle bir saat konuşacağız, spoiler yok, söz.': 'The premiere is Friday at 9 PM. We’ll talk for an hour with everyone who finishes the chapter. No spoilers, promise.',
  'Üçüncü durakta inen kadın makinistin kızı. 7. bölümde biletini iki kez deldirmesi tesadüf olamaz, Mert bizi en baştan uyardı bence.':
    'The woman who gets off at the third stop is the engineer’s daughter. Her ticket getting punched twice in chapter 7 can’t be a coincidence. Max warned us from the start.',
  'Adanın Defteri’nin geçtiği kasabadan dört kare.': 'Four shots from the town where The Island Notebook takes place.',
  'Gece okumayın dediler, gece okudum. Hâlâ ışığı kapatamıyorum.': 'They said don’t read it at night. I read it at night. I still can’t turn the light off.',
  'Kızıl Gezegen için çalışma masam. Altıncı bölüm bu kahvenin sayesinde bitti. #yazmasaati': 'My writing desk for Red Planet. Chapter six got finished thanks to this coffee. #writinghour',
  'Kış gelmeden okunması gereken tek hikâye. Bitirdiğim gün iki saat tavana baktım. #kırıkcamlarfinali': 'The one story to read before winter. The day I finished it, I stared at the ceiling for two hours. #brokenglassfinale',
  'Fenerdeki ışık 9. bölümde iki kez yanıp söndü; Mert bunu boşuna yazmadı. Bence makinist zaten ölü ve kızı onun yerine treni sürüyor.':
    'The lighthouse blinked twice in chapter 9, and Max didn’t write that for nothing. I think the engineer is already dead and his daughter is driving the train.',
  '24 bölüm, iki kış. Sonuna kadar gelen herkese teşekkürler.': '24 chapters, two winters. Thank you to everyone who came all the way to the end.',
  'Uzun zamandır içimde duran bir orman. İlk üç bölüm hazır.': 'A forest that has lived in me for a long time. The first three chapters are ready.',
  'Trenin saatleri hep 3 dakika geri. Her bölümde aynı. Bence zaman bu trende işlemiyor.': 'The train’s clocks are always 3 minutes behind. Every chapter. I think time doesn’t work on this train.',
  'Üç Şekerli Kahve’nin yeni bölümünde Nazlı teyze yine her şeyi biliyor. Bu kadını yazarken kendi teyzemi düşünüyorum, o da mahallede kimin neyi ne zaman yaptığını benden önce öğrenir. Dün bana “sen bu kitaba beni yazıyorsun değil mi” dedi, inkâr ettim ama sanırım artık saklamanın anlamı yok. Bir sonraki bölümde teyzenin gençliğine dönüyoruz; o yılların mahallesini anlatırken annemin fotoğraf albümünü açtım, iki gece uyumadım.':
    'In the new chapter of Three Sugars, Aunt Marge knows everything again. I think of my own aunt while writing her: she finds out who did what on our street before I do. Yesterday she asked me, “You’re writing me into this book, aren’t you?” I denied it, but I guess there’s no point hiding it anymore. Next chapter we go back to her youth. I opened my mother’s photo album to get those years right and didn’t sleep for two nights.',
  // Prömiyer sohbeti
  'Bu sonu hiç beklemiyordum!': 'Did NOT see that ending coming!',
  'Kapı kendiliğinden mi açıldı yani?': 'So the door just opened by itself?',
  'Üçüncü durak ne demek şimdi': 'Wait, what does “third stop” mean',
  'Yazar bizi yine uçurumda bıraktı': 'The author left us on a cliff again',
  'Bileti delen kişi bence kondüktör': 'I bet the conductor punched the ticket',
  'Bir haftadır bu bölümü bekliyordum': 'Been waiting all week for this chapter',
  'Mektuptaki imza kimin?': 'Whose signature is on the letter?',
  'Tren hiç durmamalıydı': 'The train should never have stopped',
  'İpek haklıydı baştan beri': 'Ivy was right all along',
  'Sonraki bölüm ne zaman?': 'When is the next chapter?',
  'Okuduğunuz için çok teşekkürler, sorularınızı bekliyorum!': 'Thank you so much for reading. Ask me anything!',
  'Kapı kendiliğinden açıldı.': 'The door opened by itself.',
  // Yazara sor
  'Üçüncü durakta inen kadını en baştan mı planladın?': 'Did you plan the woman at the third stop from the very beginning?',
  'Makinistin adı neden hiç geçmiyor?': 'Why is the engineer never named?',
  'Son Tren bitince ne yazacaksın?': 'What will you write after The Last Train?',
  'Bölümleri hangi saatte yazıyorsun?': 'What time of day do you write your chapters?',
  'Nehir gerçekten geri dönecek mi?': 'Is Nell really coming back?',
  'Kapaktaki tren gerçek bir hat mı?': 'Is the train on the cover a real line?',
  // Anket
  'Nehir, geri dönmeli': 'Nell, she should come back',
  'Kerem, gitmemeli': 'Kieran, he shouldn’t leave',
  'İkisi de kaybolsun': 'Neither, let it be lost',
  // Paragraf alıntısı
  [KIRIK_TR[1]]: KIRIK_24[1],
};
const TAGS = { kırıkcamlarfinali: 'brokenglassfinale', sontren: 'lasttrain', adanındefteri: 'islandnotebook', yazmasaati: 'writinghour' };
const SONG = { 'Gece Treni': 'Night Train', 'Son Durak': 'Last Stop', Peron: 'Platform', Fener: 'Lighthouse', 'Kuzey Sesi': 'North Echo', 'Ayaz Kıyı': 'Frost Coast' };
const ART = { 'gece-treni': 'gece-treni', 'son-durak': 'son-durak', peron: 'peron', 'deniz-feneri': 'deniz-feneri' };

const client = new pg.Client({ connectionString: url });
await client.connect();
const q = (sql, params) => client.query(sql, params);
let changed = 0;
const run = async (sql, params) => { changed += (await q(sql, params)).rowCount; };

await q('BEGIN');
for (const [uid, username, name] of USERS) await run('UPDATE users SET display_name = $2, username = $3 WHERE id = $1', [uid, name, username]);
for (const [i, name] of READERS.entries()) {
  const id = `demo_okur_${String(i + 1).padStart(2, '0')}`;
  await run('UPDATE users SET display_name = $2, username = $3, profile_image = $4 WHERE id = $1',
    [id, name, `${name.toLowerCase()}.reads`, `${IMG}/en/avatars/okur${i + 1}.png?v=en1`]);
}
for (const [id, , title, , count, , , cover, , extra] of STORIES) {
  const titles = Array.from({ length: count }, (_, k) => extra.titles?.[k + 1] ?? `Chapter ${k + 1}`);
  await run('UPDATE stories SET title = $2, chapter_titles = $3, cover_image = $4 WHERE id = $1', [id, title, titles, `${IMG}/en/covers/${cover}.png`]);
}
for (const [tr, en] of Object.entries(TEXT)) {
  await run('UPDATE posts SET body = $2 WHERE body = $1', [tr, en]);
  await run('UPDATE posts SET quote_text = $2 WHERE quote_text = $1', [tr, en]);
  await run('UPDATE premiere_messages SET body = $2 WHERE body = $1', [tr, en]);
  await run('UPDATE premiere_messages SET quote_text = $2 WHERE quote_text = $1', [tr, en]);
  await run('UPDATE questions SET body = $2 WHERE body = $1', [tr, en]);
  await run('UPDATE poll_options SET label = $2 WHERE label = $1', [tr, en]);
}
for (const [tr, en] of Object.entries(TAGS)) {
  await run('UPDATE post_tags SET tag = $2 WHERE tag = $1', [tr, en]);
  await run('UPDATE posts SET tags = array_replace(tags, $1, $2) WHERE $1 = ANY(tags)', [tr, en]);
}
// Şarkı JSON'ları: başlık, sanatçı, kapak yolu, mağaza.
const fixSong = song => {
  if (!song) return song;
  const out = { ...song, title: SONG[song.title] ?? song.title, artist: SONG[song.artist] ?? song.artist };
  if (typeof out.artworkUrl === 'string') out.artworkUrl = out.artworkUrl.replace(`${IMG}/songs/`, `${IMG}/en/songs/`);
  if (out.storefront) out.storefront = 'us';
  return out;
};
for (const row of (await q('SELECT id, song FROM posts WHERE song IS NOT NULL')).rows) await run('UPDATE posts SET song = $2 WHERE id = $1', [row.id, fixSong(row.song)]);
for (const row of (await q('SELECT chapter_id, song FROM chapter_extras_mirror WHERE song IS NOT NULL')).rows) {
  await run('UPDATE chapter_extras_mirror SET song = $2 WHERE chapter_id = $1', [row.chapter_id, fixSong(row.song)]);
}
await q('COMMIT');

// Kalan Türkçe izi: Türkçe harf ya da bilinen sözcük.
const TR_RE = '[çğıöşüÇĞİÖŞÜ]|Bölüm|bölüm';
const left = await q(`
  SELECT 'posts' t, id::text, body v FROM posts WHERE body ~ $1 OR quote_text ~ $1
  UNION ALL SELECT 'premiere_messages', id::text, body FROM premiere_messages WHERE body ~ $1 OR quote_text ~ $1
  UNION ALL SELECT 'questions', id::text, body FROM questions WHERE body ~ $1
  UNION ALL SELECT 'poll_options', post_id::text, label FROM poll_options WHERE label ~ $1
  UNION ALL SELECT 'users', id, display_name FROM users WHERE display_name ~ $1
  UNION ALL SELECT 'stories', id, title FROM stories WHERE title ~ $1 OR array_to_string(chapter_titles, ' ') ~ $1
  UNION ALL SELECT 'tags', tag, tag FROM post_tags WHERE tag ~ $1
  UNION ALL SELECT 'songs', chapter_id, song::text FROM chapter_extras_mirror WHERE song::text ~ $1`, [TR_RE]);
console.log(`pg-en: ${changed} satır güncellendi; Türkçe kalan: ${left.rowCount}`);
for (const row of left.rows) console.log('  ', row.t, row.id, row.v?.slice(0, 80));
await client.end();
