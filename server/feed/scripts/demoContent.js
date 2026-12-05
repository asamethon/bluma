// seed-demo.js içeriği: design-refs/v4-tasarim/tur1-akis çerçevelerindeki örnek
// kişiler, hikâyeler ve gönderiler. Görseller yer tutucu (picsum).
const img = (seed, w = 800, h = 600) => ({ url: `https://picsum.photos/seed/${seed}/${w}/${h}`, width: w, height: h, alt: '' });

export const DEMO_USERS = [
  { id: 'demo_isik', username: 'isiksokak', name: 'Işık' },
  { id: 'demo_defne', username: 'defnedeniz', name: 'Defne' },
  { id: 'demo_mert', username: 'mertyazar', name: 'Mert' },
  { id: 'demo_elif', username: 'elifkalem', name: 'Elif' },
  { id: 'demo_ece', username: 'eceokur', name: 'Ece' },
  { id: 'demo_baran', username: 'baranokuyor', name: 'Baran' },
  { id: 'demo_su', username: 'suyunsesi', name: 'Su' },
  { id: 'demo_kaan', username: 'kaangece', name: 'Kaan' },
  { id: 'demo_ada', username: 'adaokuyor', name: 'Ada' },
  { id: 'demo_nehir', username: 'nehirsatir', name: 'Nehir' },
  { id: 'demo_deniz', username: 'denizdalga', name: 'Deniz' },
  { id: 'demo_zeynep', username: 'zeynepmasal', name: 'Zeynep' },
];

export const DEMO_STORIES = [
  { id: 'demo_sontren', author: 'demo_mert', title: 'Son Tren', category: 'mystery', chapters: 12, views: 1200, minutes: 96,
    chapterTitles: { 7: 'Delinmiş Bilet', 11: 'Gece Yarısı', 12: 'Üçüncü Durak' } },
  { id: 'demo_adanin', author: 'demo_defne', title: 'Adanın Defteri', category: 'drama', chapters: 18, views: 5400, minutes: 140 },
  { id: 'demo_kirik', author: 'demo_elif', title: 'Kırık Camlar', category: 'romance', chapters: 24, views: 8100, minutes: 180, completed: true },
  { id: 'demo_gece', author: 'demo_kaan', title: 'Gece Vardiyası', category: 'horror', chapters: 7, views: 910, minutes: 40, adult: true },
  { id: 'demo_sisli', author: 'demo_zeynep', title: 'Sisli Orman', category: 'fantasy', chapters: 9, views: 640, minutes: 54 },
  { id: 'demo_kizil', author: 'demo_baran', title: 'Kızıl Gezegen', category: 'sci_fi', chapters: 6, views: 2300, minutes: 48 },
  { id: 'demo_ucseker', author: 'demo_su', title: 'Üç Şekerli Kahve', category: 'comedy', chapters: 11, views: 1900, minutes: 70 },
];

const LONG = 'Üç Şekerli Kahve’nin yeni bölümünde Nazlı teyze yine her şeyi biliyor. Bu kadını yazarken kendi teyzemi '
  + 'düşünüyorum, o da mahallede kimin neyi ne zaman yaptığını benden önce öğrenir. Dün bana “sen bu kitaba beni '
  + 'yazıyorsun değil mi” dedi, inkâr ettim ama sanırım artık saklamanın anlamı yok. Bir sonraki bölümde teyzenin '
  + 'gençliğine dönüyoruz; o yılların mahallesini anlatırken annemin fotoğraf albümünü açtım, iki gece uyumadım.';

/** `key`: alıntı ve yeniden paylaşım bağları için. `ago`: dakika. counts: [beğeni, yanıt, paylaşım]. */
export function demoPosts(scenario) {
  if (scenario === 'few') {
    return [
      { key: 'sisli', author: 'demo_zeynep', kind: 'event', event: 'new_story', story: 'demo_sisli', ago: 480,
        body: 'Uzun zamandır içimde duran bir orman. İlk üç bölüm hazır.', counts: [73, 9, 5] },
    ];
  }
  return [
    { key: 'defne', author: 'demo_defne', ago: 18, tags: ['adanındefteri'], counts: [49, 12, 4],
      body: 'Adanın Defteri’nin 19. bölümünü yazarken üç kez durup pencereye baktım. Bu hafta sonu geliyor, bir sahil kasabasına geri dönüyoruz. #adanındefteri' },
    { key: 'chapter', author: 'demo_mert', kind: 'event', event: 'new_chapter', story: 'demo_sontren', chapter: 'demo_sontren_c11', ago: 60,
      body: 'Kulaklık önerilir, bölüm şarkısı ekli. Üçüncü durağa bir bölüm kaldı.', counts: [212, 31, 9],
      song: { trackId: 1, title: 'Gece Treni', artist: 'Kuzey Sesi', artworkUrl: img('gece-treni', 300, 300).url, durationMs: 214000, appleMusicUrl: null } },
    { key: 'quote', author: 'demo_elif', ago: 42, story: 'demo_kirik', counts: [134, 8, 21],
      body: 'Bu cümleyi yazdığım gece dışarıda gerçekten kar yağıyordu.',
      quote: 'Bazı camlar kırılınca ses çıkarmaz; sadece içeri soğuk dolmaya başlar.' },
    { key: 'theory', author: 'demo_ece', ago: 120, theory: true, link: { story: 'demo_sontren', chapter: 'demo_sontren_c7' },
      authorLiked: 'demo_mert', counts: [88, 27, 6], tags: ['sontren'],
      body: 'Üçüncü durakta inen kadın makinistin kızı. 7. bölümde biletini iki kez deldirmesi tesadüf olamaz, Mert bizi en baştan uyardı bence.' },
    { key: 'image', author: 'demo_baran', ago: 180, tags: ['yazmasaati'], media: { kind: 'image', items: [img('bluma-masa', 900, 1100)] },
      body: 'Kızıl Gezegen için çalışma masam. Altıncı bölüm bu kahvenin sayesinde bitti. #yazmasaati', counts: [61, 5, 2] },
    { key: 'long', author: 'demo_su', ago: 25, body: LONG, counts: [39, 4, 1] },
    { key: 'four', author: 'demo_defne', ago: 125, counts: [93, 7, 0], body: 'Adanın Defteri’nin geçtiği kasabadan dört kare.',
      media: { kind: 'image', items: ['ada1', 'ada2', 'ada3', 'ada4'].map(seed => img(seed)) } },
    { key: 'gif', author: 'demo_kaan', ago: 65, media: { kind: 'gif', items: [img('gece-gif', 480, 270)] }, counts: [58, 11, 3],
      body: 'Gece Vardiyası’nın yeni bölümünü okuyan herkesin şu anki hâli:' },
    { key: 'attach', author: 'demo_ada', ago: 240, story: 'demo_kirik', counts: [84, 6, 12], tags: ['kırıkcamlarfinali'],
      body: 'Kış gelmeden okunması gereken tek hikâye. Bitirdiğim gün iki saat tavana baktım. #kırıkcamlarfinali' },
    // Spoiler kalkanı ve Teoriler (Spoiler-Akis, Teoriler çerçeveleri): farklı bölümlere bağlı gönderiler.
    { key: 'theory9', author: 'demo_baran', ago: 300, theory: true, link: { story: 'demo_sontren', chapter: 'demo_sontren_c9' },
      counts: [41, 12, 2], tags: ['sontren'],
      body: 'Fenerdeki ışık 9. bölümde iki kez yanıp söndü; Mert bunu boşuna yazmadı. Bence makinist zaten ölü ve kızı onun yerine treni sürüyor.' },
    { key: 'spoiler10', author: 'demo_baran', ago: 40, link: { story: 'demo_sontren', chapter: 'demo_sontren_c10' },
      counts: [31, 6, 0], tags: ['sontren'],
      body: '10. bölümün sonundaki mektup her şeyi değiştirdi. Kimin yazdığından artık eminim.' },
    { key: 'theory5', author: 'demo_su', ago: 1380, theory: true, link: { story: 'demo_sontren', chapter: 'demo_sontren_c5' },
      counts: [56, 9, 1], tags: ['sontren'],
      body: 'Trenin saatleri hep 3 dakika geri. Her bölümde aynı. Bence zaman bu trende işlemiyor.' },
    { key: 'adult', author: 'demo_nehir', ago: 130, story: 'demo_gece', counts: [22, 3, 0],
      body: 'Gece okumayın dediler, gece okudum. Hâlâ ışığı kapatamıyorum.' },
    { key: 'song', author: 'demo_deniz', ago: 35, counts: [26, 2, 3], tags: ['sontren'],
      body: 'Son Tren’in 11. bölüm şarkısı tekrar modunda. Bu bölümü şarkısız okumak yasak olmalı.',
      song: { trackId: 1, title: 'Gece Treni', artist: 'Kuzey Sesi', artworkUrl: img('gece-treni', 300, 300).url, durationMs: 214000, appleMusicUrl: null } },
    { key: 'poll', author: 'demo_defne', ago: 50, pollEndsInHours: 26, counts: [64, 19, 7],
      body: 'Adanın Defteri 19. bölüm geliyor ve kararı size bırakıyorum. Sahil evinin anahtarı kimde kalsın?',
      poll: [['Nehir, geri dönmeli', 59], ['Kerem, gitmemeli', 40], ['İkisi de kaybolsun', 29]] },
    { key: 'premiere', author: 'demo_mert', ago: 70, story: 'demo_sontren', counts: [140, 18, 24],
      body: 'Prömiyer Cuma 21:00’de. Bölümü bitiren herkesle bir saat konuşacağız, spoiler yok, söz.' },
    { key: 'quoting', author: 'demo_isik', ago: 12, quotes: 'theory', counts: [20, 4, 1],
      body: 'Bu teoriye katılıyorum ama bir eksik var: bilet görevlisi de aynı kadın olabilir mi?' },
    { key: 'newstory', author: 'demo_zeynep', kind: 'event', event: 'new_story', story: 'demo_sisli', ago: 480,
      body: 'Uzun zamandır içimde duran bir orman. İlk üç bölüm hazır.', counts: [73, 9, 5] },
    { key: 'completed', author: 'demo_elif', kind: 'event', event: 'story_completed', story: 'demo_kirik', ago: 360,
      body: '24 bölüm, iki kış. Sonuna kadar gelen herkese teşekkürler.', counts: [320, 41, 18] },
  ];
}

const FRESH = [
  ['demo_defne', 'Sahil evinin anahtarı bulundu. Kimde olduğunu cumartesi öğreneceksiniz.'],
  ['demo_mert', 'Üçüncü durağın haritasını çizdim, bölümle birlikte paylaşacağım.'],
  ['demo_elif', 'Kırık Camlar’ın son bölümünü yeniden okudum, hâlâ ağlıyorum.'],
];

/** Yeni gönderi balonu için: şimdi atılmış gönderiler. */
export const newPosts = count => FRESH.slice(0, count).map(([author, body]) => ({ author, body, ago: 0, counts: [0, 0, 0] }));

/**
 * Ece'nin teorisine (key: theory) yanıt ağacı — detay ekranı için.
 * [yazar, metin, alt yanıtlar[]]; alt yanıtlar 2. seviyede kalır.
 */
export const THEORY_REPLIES = [
  ['demo_mert', 'Bilet detayını fark eden ilk kişi sensin. Başka bir şey söylemiyorum.', [
    ['demo_ece', 'BİLİYORDUM. Cuma’yı bekleyemeyeceğim.'],
    ['demo_baran', '@eceokur makinistin defterini de unutma, 4. bölümde sayfası eksikti.'],
    ['demo_isik', 'Ben de defter diyecektim!'],
    ['demo_su', 'Cuma çok uzak…'],
    ['demo_kaan', 'Bu yorumu kaydettim.'],
  ]],
  ['demo_defne', 'Makinistin kızı teorisi çok güçlü ama trenin saati tutmuyor bence.', []],
];
