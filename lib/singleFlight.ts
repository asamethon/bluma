/**
 * Aynı anahtarla aynı anda gelen ikinci çağrı yeni iş başlatmaz, ilkinin
 * sonucunu bekler. İş bitince (başarı ya da hata) anahtar serbest kalır.
 */
export function createSingleFlight<T>() {
  const inFlight = new Map<string, Promise<T>>();
  return function run(key: string, work: () => Promise<T>): Promise<T> {
    const running = inFlight.get(key);
    if (running) return running;
    const promise = work().finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  };
}
