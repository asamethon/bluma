import { hammingDistance, paragraphKey } from '@/features/story/utils/paragraphKey';

// Ölçüm betiği (server/push-worker/measure-paragraph-keys.js) anahtarın JS kopyasını
// kullanır; okuyucuyla aynı anahtarı üretmezse ölçüm yanlış eşiği önerirdi.
const SAMPLES = [
  'Şehrin ışıkları söndüğünde İpek pencereyi araladı.',
  'Rüzgâr, _yıllardır_ kimsenin açmadığı çekmeceden sararmış bir mektup getirdi!',
  'ILIK İÇECEK — ığdır, Çağrı; "öğle" vakti.',
  'Evet.',
  '***',
  '[[img:https://blumaimg.d4tecompany.com/i/a.webp]]',
  '  [[img:https://x/y.webp#v=mp4]]  ',
  '12 Mart 2026, saat 03:15',
];

it('push-worker/paragraphKey.js okuyucuyla aynı anahtarı ve mesafeyi verir', () => {
  const { execFileSync } = jest.requireActual('node:child_process');
  const port = `${process.cwd()}/server/push-worker/paragraphKey.js`;
  const script = `import(${JSON.stringify(port)}).then(m => {
    const samples = JSON.parse(process.argv[1]);
    const keys = samples.map(m.paragraphKey);
    console.log(JSON.stringify({ keys, distance: m.hammingDistance(keys[0], keys[1]) }));
  });`;
  const output = JSON.parse(execFileSync(process.execPath, ['-e', script, JSON.stringify(SAMPLES)], { encoding: 'utf8' }));
  const keys = SAMPLES.map(paragraphKey);
  expect(output.keys).toEqual(keys);
  expect(output.distance).toBe(hammingDistance(keys[0] as string, keys[1] as string));
});
