// App Information Name/Subtitle: docs/BLUMA-3.0.0-MAGAZA-METINLERI.md'nin "## App Store Connect"
// bloklarından ayrıştırılır. Ayrıca keyword ↔ Name/Subtitle kelime çakışması kontrolü.
// Saf mantık. Testi: __tests__/storeAsoParse.test.ts

// asc kodu → 3.0.0 belgesindeki "# <bölüm>" başlığının başı. tr bilerek yok (dokunulmaz).
const NAME_SECTIONS = {
  'en-US': 'English (U.S.)',
  'en-GB': 'English (U.S.)',
  'es-MX': 'Spanish',
  'es-ES': 'Spanish',
  'pt-BR': 'Portuguese (Brazil)',
  'pt-PT': 'Portuguese (Portugal)',
  id: 'Indonesian',
  'de-DE': 'German',
  'ar-SA': 'Arabic',
  ja: 'Japanese',
  ko: 'Korean',
  'zh-Hant': 'Chinese (Traditional)',
};

// "# Bölüm · `kod`" → { Name, Subtitle } (yalnız "## App Store Connect" altı; Play hariç)
function parseNameSections(md) {
  const lines = md.split('\n');
  const out = {};
  let section = null;
  let inAppStore = false;
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (/^# /.test(line)) {
      section = line.slice(2).split('·')[0].trim();
      inAppStore = false;
      continue;
    }
    if (line.startsWith('## ')) {
      inAppStore = line.trim() === '## App Store Connect';
      continue;
    }
    const f = /^\*\*(Name|Subtitle)\*\*\s*\((\d+)\/30\)/.exec(line);
    if (!f || !section || !inAppStore) continue;
    const open = lines.findIndex((l, j) => j > i && l.startsWith('```'));
    const close = lines.findIndex((l, j) => j > open && l.startsWith('```'));
    if (open < 0 || close < 0) throw new Error(`Kapanmayan blok: ${section} ${f[1]}`);
    out[section] = out[section] || {};
    out[section][f[1].toLowerCase()] = { text: lines.slice(open + 1, close).join('\n'), declared: Number(f[2]) };
    i = close;
  }
  return out;
}

// tr dışındaki 12 dil için { 'en-US': { name, subtitle }, ... }
function buildAppInfoNames(md) {
  const sections = parseNameSections(md);
  const out = {};
  for (const [asc, prefix] of Object.entries(NAME_SECTIONS)) {
    const key = Object.keys(sections).find((s) => s.startsWith(prefix));
    const s = key && sections[key];
    if (!s || !s.name || !s.subtitle) throw new Error(`3.0.0 belgesinde Name/Subtitle yok: ${prefix} (${asc})`);
    out[asc] = { name: s.name, subtitle: s.subtitle, section: key };
  }
  return out;
}

// Küçük harf + noktalama/simge ayıklama; boşlukla ayrılmış kelimeler.
// CJK'da boşluk olmadığı için bir keyword tek token sayılır (tam eşitlik).
function words(text, lang) {
  return text
    .toLocaleLowerCase(lang)
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

// [{ keyword, word }]: keyword'ün bir kelimesi Name/Subtitle'da da geçiyorsa
function keywordOverlaps(keywords, name, subtitle, lang) {
  const taken = new Set(words(`${name} ${subtitle}`, lang));
  const hits = [];
  for (const kw of keywords.split(',')) {
    for (const w of words(kw, lang)) if (taken.has(w)) hits.push({ keyword: kw.trim(), word: w });
  }
  return hits;
}

module.exports = { NAME_SECTIONS, parseNameSections, buildAppInfoNames, keywordOverlaps, words };
