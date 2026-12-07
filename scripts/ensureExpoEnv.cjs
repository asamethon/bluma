// Tip denetimi her yerde aynı girdiyle çalışsın: `expo start` bu (gitignore'lu)
// dosyayı üretir ve `expo/types` küresel tiplerini ekler. Yoksa aynısı yazılır;
// böylece tsc temiz ağaçta, OTA betiğinde ve Metro açıkken aynı sonucu verir.
const fs = require('node:fs');
const path = require('node:path');

const file = path.join(__dirname, '..', 'expo-env.d.ts');
const content = '/// <reference types="expo/types" />\n\n// NOTE: This file should not be edited and should be in your git ignore';
if (!fs.existsSync(file)) fs.writeFileSync(file, content);
