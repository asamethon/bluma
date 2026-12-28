// YALNIZ YEREL EMÜLATÖR: İngilizce (en-US) mağaza kareleri için demo içerik. Kimlikler Türkçe setle aynı;
// seed-firestore.mjs SEED_LANG=en ile bunu kullanır, pg-en.sql Postgres tarafını çevirir.

export const LANGUAGE = 'en';
export const STOREFRONT = 'us';
export const ASSET_PREFIX = '/en';
export const chapterTitle = n => `Chapter ${n}`;

export const ADANIN_18 = [
  'The sun had not yet touched the sea when the ferry pulled into the pier. Nell slung her bag over her shoulder and slipped the notebook into the inside pocket of her jacket, where no one could see it. She did the same thing every time she came to the island: first she hid the notebook, then herself.',
  'The tea stall at the end of the pier was still open. When Old Hank saw her, he put down his glass and smiled as if he had finally received a letter he had been waiting on for years.',
  '“You’re late,” he said. “But I knew you’d come. The notebook calls you back.”',
  'Nell didn’t answer. On the last page of the notebook, in her mother’s handwriting, there was a single sentence, and it hadn’t left her mind for three days: “The key is where the sea is calmest.”',
  'The path to the beach house was narrower than she remembered. Blackberries covered both sides, and the wind carried a salty smell. With every step a piece of her childhood came back: a broken bucket, a boat with moss on its back, the half song her mother used to sing in the evenings.',
  'The door of the house was ajar. Someone was waiting for her, or someone had gotten there first.',
  'When she stepped inside, she saw a candle burning on the table. Next to it lay a folded map, with a small note pinned to its corner. The note was written in a familiar hand.',
  '“Kieran,” Nell whispered. Hearing that name in her own voice after so many years hurt more than she expected.',
  'When she unfolded the map, she saw a circle drawn in red ink on the northern tip of the island. Inside the circle was a single word: Lighthouse.',
];

export const SONTREN_11 = [
  'The train left the station at twelve past midnight. Ivy took the window seat and squeezed the ticket in her palm. It was still warm, as if someone had just let go of it.',
  'There were only three people in the car: an old man asleep, a woman holding a cage in her lap, and Ivy. There was no bird in the cage. The woman whispered to it anyway.',
  'When the conductor came, Ivy held out her ticket. He raised it to the light, studied it for a while, and punched it a second time.',
  '“This ticket is already punched,” Ivy said.',
  '“I know,” said the conductor. “But tonight you’re traveling twice.”',
  'When she looked out the window, she saw a lantern blinking in the dark. One, two, three. Then nothing. Her father had taught her that signal when she was a child: a light that blinks three times means someone is waiting for you.',
  'The train slowed. A crackling voice rose from the speaker: “Next stop, the second stop.” Ivy checked the map. There was no place called the second stop on this line.',
  'The woman with the cage stood, walked to the door and turned to look at Ivy. “Don’t get off,” she said. “Your stop is the next one.”',
  'When the doors opened, cold wind rushed in. The platform was empty, except for a bench and a notebook someone had left on it. Ivy’s own name was written on the cover.',
];

export const SONTREN_12 = [
  'The train didn’t stop at the third stop; it only held its breath. Ivy waited by the door, the notebook in her hand, the twice-punched ticket in her pocket.',
  'Her father’s handwriting filled the first page. “You will drive this train,” it said. “I only showed you the way.”',
  'The corridor to the engineer’s cab ran past the end of the last car. With every step, Ivy felt the train speed up. The lights outside no longer passed in order; it was as if time were running with her.',
  'When she opened the cab door, no one was inside. The throttle moved on its own, and the clock ran three minutes behind.',
  'She sat down. When she put her hands on the lever, the train obeyed her for the first time.',
  '“Fine,” Ivy said to the dark. “Where are we going?”',
];

export const KIRIK_24 = [
  'The snow began just before dawn. Elena stood at the window and watched the flakes turn in the light of the streetlamp. Years ago they had watched the same snow from the same window; back then the glass was whole.',
  'Some glass breaks without a sound; the cold just starts coming in.',
  'She read the letter for the third time. The paper had gone soft, worn thin along the folds. The last line said: “If I come back, don’t let me find the door locked.”',
  'The door had never been locked. For seven winters she had checked it every night, and every night she had left it open.',
  'A sound came from the stairs. A footstep, then a pause, then another. Elena held her breath. Her heart hummed like wind behind broken glass.',
  'The door opened slowly. On the threshold stood someone with snow on their shoulders. Shorter hair, fine lines at the corners of the eyes, but the same smile.',
  '“It wasn’t locked,” he said.',
  '“It never was,” said Elena.',
  'Outside, the snow kept falling. This time the cold didn’t come in.',
];

export function filler(title, n) {
  return [
    `Chapter ${n} of ${title}. The night was quiet; only a distant wind kept repeating an old song on the windowsill.`,
    'Everyone was hiding something, and everyone thought they knew what the others were hiding. No one dared to ask the first question.',
    'In the morning everything looked the same. But the cup on the table hadn’t been there the night before.',
    'The footprints by the door ran to the end of the garden and then simply stopped. As if someone had lifted off from there.',
  ];
}

// [uid, kullanıcı adı, görünen ad, avatar, bio]
export const USERS = [
  ['goldie_lal', 'lilareads', 'Lila', 'reader', 'I read at night and write in the morning. Two stories so far.'],
  ['demo_isik', 'irislane', 'Iris', 'isik'], ['demo_defne', 'daphnesea', 'Daphne', 'defne', 'Islands, the sea and old notebooks.'],
  ['demo_mert', 'maxwrites', 'Max', 'mert', 'Author of The Last Train. New chapters Fridays at 9 PM.'],
  ['demo_elif', 'elliepen', 'Ellie', 'elif', 'Broken Glass is finished. On to the next winter.'],
  ['demo_ece', 'evareads', 'Eva', 'ece'], ['demo_baran', 'benreading', 'Ben', 'baran'], ['demo_su', 'suewaves', 'Sue', 'su'],
  ['demo_kaan', 'kainight', 'Kai', 'kaan'], ['demo_ada', 'adareads', 'Ada', 'ada'], ['demo_nehir', 'noralines', 'Nora', 'nehir'],
  ['demo_deniz', 'deanwaves', 'Dean', 'deniz'], ['demo_zeynep', 'zoetales', 'Zoe', 'zeynep'],
];

// Prömiyer odasının 55 demo okuru (demo_okur_01..55).
export const READERS = ('Sophie Aaron Mia Ethan Yara Cole Daisy Evan Isla Caleb Hazel Owen Nina Blake Aria Milo Theo Ella Dylan Luna '
  + 'Asher Lara Jade River Bella Alex Zara Noah Chloe Jack Amelia Oliver Grace Mason Willow Finn Riley Leo Nadia Kyle Piper Rowan '
  + 'Elise Dana Ian Maya Sam Ruby Atlas Nova Kevin Olive Eli Lily Parker').split(' ');

// [id, yazar, başlık, kategori, bölüm, görüntülenme, dk, kapak, açıklama, ek]
export const STORIES = [
  ['demo_sontren', 'demo_mert', 'The Last Train', 'mystery', 12, 1200, 96, 'son-tren', 'A train that leaves at midnight, stops that aren’t on the map, and a ticket punched twice.', { titles: { 7: 'The Punched Ticket', 11: 'Midnight', 12: 'The Third Stop' }, text: { 11: SONTREN_11, 12: SONTREN_12 } }],
  ['demo_adanin', 'demo_defne', 'The Island Notebook', 'drama', 18, 5400, 140, 'adanin-defteri', 'The notebook her mother left behind calls Nell back to the island after years.', { titles: { 18: 'Lighthouse' }, text: { 18: ADANIN_18 }, pick: true }],
  ['demo_kirik', 'demo_elif', 'Broken Glass', 'romance', 24, 8100, 180, 'kirik-camlar', 'A door left unlocked for seven winters, and someone who is expected to come back.', { titles: { 24: 'Snow' }, text: { 24: KIRIK_24 }, completed: true, pick: true }],
  ['demo_gece', 'demo_kaan', 'Night Shift', 'horror', 7, 910, 40, 'gece-vardiyasi', 'After 3 AM, no one should stay on the hospital’s fourth floor.', {}],
  ['demo_sisli', 'demo_zeynep', 'The Misty Forest', 'fantasy', 9, 640, 54, 'sisli-orman', 'A forest that remembers, and a village that vanished.', {}],
  ['demo_kizil', 'demo_baran', 'Red Planet', 'sci_fi', 6, 2300, 48, 'kizil-gezegen', 'A journey with no return ticket.', {}],
  ['demo_ucseker', 'demo_su', 'Three Sugars', 'comedy', 11, 1900, 70, 'uc-sekerli-kahve', 'Aunt Marge knows every secret on the street. Almost.', {}],
  ['goldie_mavikapi', 'goldie_lal', 'The Blue Door', 'fantasy', 6, 430, 38, 'mavi-kapi', 'There was a door in my grandmother’s house that was never opened.', { titles: { 1: 'The Key', 2: 'Threshold', 3: 'The Other Room', 4: 'Clocks', 5: 'Blue', 6: 'Return' } }],
  ['goldie_yazsonu', 'goldie_lal', 'Summer’s End', 'romance', 3, 120, 18, 'yaz-sonu', 'A September letter and three questions left unanswered.', { titles: { 1: 'The Letter', 2: 'The Pier', 3: 'September' } }],
];

export const SONGS = {
  demo_adanin_c18: { title: 'Lighthouse', artist: 'Frost Coast', art: 'deniz-feneri', trackId: 900000101, mood: 'sea' },
  demo_sontren_c11: { title: 'Night Train', artist: 'North Echo', art: 'gece-treni', trackId: 900000102, mood: 'night' },
  demo_sontren_c12: { title: 'Last Stop', artist: 'Frost Coast', art: 'son-durak', trackId: 900000103, mood: 'night' },
  goldie_mavikapi_c6: { title: 'Platform', artist: 'North Echo', art: 'peron', trackId: 900000104, mood: 'rain' },
};

export const PARAGRAPH_COMMENTS = [
  [1, [
    ['demo_ada', 'I read this line, put my phone down and looked out the window. Really.', 212, 50],
    ['demo_ece', 'This one line is the whole story.', 148, 140],
    ['demo_nehir', 'Took a screenshot. It’s going in my notebook.', 96, 300],
    ['demo_isik', 'Ellie, how did you write this? I read it three times.', 71, 420],
    ['demo_su', 'The cold coming in through broken glass… all seven winters are in this sentence.', 54, 600],
    ['demo_baran', 'Someone should write a song that starts with this line.', 33, 900],
  ], 128],
  [3, [['demo_deniz', 'Leaving the door open for seven winters. I cried.', 88, 80], ['demo_zeynep', 'Did he come back because she never locked it, or did she never lock it because she knew he would?', 41, 200]], 37],
  [6, [['demo_kaan', '“It wasn’t locked.” The simplest, heaviest line.', 64, 30]], 52],
  [8, [['demo_ada', 'The last line. This time the cold didn’t come in. Thank you, Ellie.', 120, 20]], 89],
];

// Mavi Kapı taslağı: yazarın 7. bölümü (Stüdyo sahnesi).
export const DRAFT = {
  storyId: 'goldie_mavikapi', title: 'Nine Forty-One', sourceId: '1797542139046',
  content: [
    'This time the door didn’t open by itself. When Lila put her hand on the knob, the metal wasn’t cold, as if someone had held it in the same place a moment ago.',
    'The clock at the end of the hallway had stopped again. Nine forty-one. The same minute every time.',
    '“In this house, time waits for us,” her mother had said years ago. She had laughed then. She wasn’t laughing now.',
    'An old inscription had surfaced beneath the blue paint: a name, half worn away. Its first letter was L.',
    'Lila pushed the door. Inside, on the table, sat a cup that hadn’t been there the night before. It was still warm.',
  ].join('\n\n'),
};
