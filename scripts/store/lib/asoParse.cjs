// docs/V4-MAGAZA-GONDERIM.md §6 (What's New) ve §6b (ASO) bölümlerini ayrıştırır.
// Saf mantık: dosya okumaz, yalnız markdown metni alır. Testi: __tests__/storeAsoParse.test.ts

// asc: App Store Connect / fastlane deliver kodu · doc: belgedeki §6b başlık kodu
// notes: §6'daki What's New kodu · media: hangi görsel/video seti gider
const LOCALES = [
  { asc: 'tr', doc: 'tr', notes: 'tr', media: 'tr' },
  { asc: 'en-US', doc: 'en-US', notes: 'en-US', media: 'en-US' },
  { asc: 'en-GB', doc: 'en-GB', notes: 'en-US', media: 'en-US' },
  { asc: 'es-MX', doc: 'es-MX', notes: 'es-MX', media: 'en-US' },
  { asc: 'es-ES', doc: 'es-ES', notes: 'es-MX', media: 'en-US' },
  { asc: 'pt-BR', doc: 'pt-BR', notes: 'pt-BR', media: 'en-US' },
  { asc: 'pt-PT', doc: 'pt-PT', notes: 'pt-PT', media: 'en-US' },
  { asc: 'id', doc: 'id', notes: 'id', media: 'en-US' },
  { asc: 'de-DE', doc: 'de-DE', notes: 'de-DE', media: 'en-US' },
  { asc: 'ar-SA', doc: 'ar', notes: 'ar', media: 'en-US' },
  { asc: 'ja', doc: 'ja', notes: 'ja', media: 'en-US' },
  { asc: 'ko', doc: 'ko', notes: 'ko', media: 'en-US' },
  { asc: 'zh-Hant', doc: 'zh-Hant', notes: 'zh-Hant', media: 'en-US' },
];

// Apple sınırları (karakter = Unicode kod noktası)
const LIMITS = {
  keywords: 100,
  promotionalText: 170,
  description: 4000,
  releaseNotes: 4000,
  name: 30,
  subtitle: 30,
};

// Belgedeki alan başlığı → alan anahtarı. "Play ..." alanları bilerek yok.
const FIELD_HEADERS = {
  Keywords: 'keywords',
  'Promotional Text': 'promotionalText',
  Description: 'description',
  'Name (App Information)': 'name',
  'Subtitle (App Information)': 'subtitle',
};

const charCount = (s) => [...s].length;

// "## 6b." gibi bir başlıktan bir sonraki "## " başlığına kadar olan satırlar
function sectionLines(md, prefix) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## ${prefix} `));
  if (start < 0) throw new Error(`Bölüm bulunamadı: ## ${prefix}`);
  const rel = lines.slice(start + 1).findIndex((l) => l.startsWith('## '));
  return lines.slice(start + 1, rel < 0 ? undefined : start + 1 + rel);
}

// i'den sonraki ilk ``` bloğunun içeriği ve bloğun bittiği satır
function fenceAfter(lines, i) {
  let open = i + 1;
  while (open < lines.length && !lines[open].startsWith('```')) {
    if (lines[open].startsWith('**') || lines[open].startsWith('#')) {
      throw new Error(`Kod bloğu bekleniyordu, satır ${open + 1}: ${lines[open]}`);
    }
    open++;
  }
  const close = lines.findIndex((l, j) => j > open && l.startsWith('```'));
  if (open >= lines.length || close < 0) throw new Error(`Kapanmayan kod bloğu, satır ${i + 1}`);
  return { text: lines.slice(open + 1, close).join('\n'), end: close };
}

// §6: "**Türkçe · tr / tr-TR (454)**" → { tr: '...' }. "/" solundaki kodlar App Store'undur.
function parseWhatsNew(md) {
  const lines = sectionLines(md, '6.');
  const out = {};
  for (let i = 0; i < lines.length; i++) {
    const m = /^\*\*[^*·]+·\s*([^(*]+?)\s*\((\d+)\)\*\*$/.exec(lines[i]);
    if (!m) continue;
    const codes = m[1].split('/')[0].split(',').map((c) => c.trim()).filter(Boolean);
    const { text, end } = fenceAfter(lines, i);
    for (const code of codes) out[code] = { text, declared: Number(m[2]) };
    i = end;
  }
  return out;
}

// §6b: "### ... · `tr`" alt bölümleri; alan başlıkları + "**X ve Y:** en-US ile aynı" atıfları
function parseAso(md) {
  const lines = sectionLines(md, '6b.');
  const out = {};
  const refs = [];
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = /^### .*?·\s*`([^`]+)`/.exec(line);
    if (h) {
      cur = h[1];
      out[cur] = {};
      continue;
    }
    if (!cur) continue;
    // "Name `X` · Subtitle `Y` (değişmiyor)": mağazadaki güncel ad, çapraz kontrol için
    const now = /^Name `([^`]+)` · Subtitle `([^`]+)`/.exec(line);
    if (now) {
      out[cur].current = { name: now[1], subtitle: now[2] };
      continue;
    }
    const ref = /^\*\*([^*]+?):\*\*\s*`?([A-Za-z]{2,3}(?:-[A-Za-z]+)?)`? ile aynı/.exec(line);
    if (ref) {
      for (const label of ref[1].split(' ve ')) {
        const key = FIELD_HEADERS[label.trim()];
        if (!key) throw new Error(`Bilinmeyen atıf alanı: ${label} (${cur})`);
        refs.push({ to: cur, key, from: ref[2] });
      }
      continue;
    }
    const f = /^\*\*([^*]+)\*\*\s*\((\d+)\/(\d+)\)/.exec(line);
    if (!f) continue;
    const { text, end } = fenceAfter(lines, i);
    // "Play ..." gibi App Store dışı alanların bloğu da atlanır
    if (FIELD_HEADERS[f[1]]) out[cur][FIELD_HEADERS[f[1]]] = { text, declared: Number(f[2]) };
    i = end;
  }
  for (const r of refs) {
    const src = out[r.from] && out[r.from][r.key];
    if (!src) throw new Error(`${r.to}.${r.key} → ${r.from} atfı çözülemedi`);
    out[r.to][r.key] = { ...src, from: r.from };
  }
  return out;
}

// 13 yerel ayar için yüklenecek metinler. names: buildAppInfoNames() çıktısı (isteğe bağlı).
// Eksik alan varsa hata fırlatır.
function buildStoreTexts(md, names) {
  const notes = parseWhatsNew(md);
  const aso = parseAso(md);
  return LOCALES.map((loc) => {
    const a = aso[loc.doc];
    if (!a) throw new Error(`§6b'de yerel ayar yok: ${loc.doc}`);
    const n = notes[loc.notes];
    if (!n) throw new Error(`§6'da What's New yok: ${loc.notes}`);
    const fields = { keywords: a.keywords, promotionalText: a.promotionalText, description: a.description, releaseNotes: n };
    // Name/Subtitle: tr dışındaki 12 dil, kaynak 3.0.0 belgesi (appInfoParse.cjs)
    const nm = names && names[loc.asc];
    if (nm) Object.assign(fields, { name: nm.name, subtitle: nm.subtitle });
    for (const [k, v] of Object.entries(fields)) {
      if (!v || !v.text.trim()) throw new Error(`${loc.asc}: ${k} boş`);
    }
    return { ...loc, fields };
  });
}

// Sınır kontrolü: [{ field, length, limit, ok }]
function checkLimits(fields) {
  return Object.entries(fields).map(([field, v]) => {
    const length = charCount(v.text);
    return { field, length, limit: LIMITS[field], ok: length <= LIMITS[field] };
  });
}

module.exports = { LOCALES, LIMITS, charCount, parseWhatsNew, parseAso, buildStoreTexts, checkLimits };
