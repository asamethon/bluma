/**
 * `promise` `ms` içinde sonuçlanmazsa `fallback` ile çözülür; zamanlayıcı her
 * durumda temizlenir. Asıl iş iptal edilmez, yalnızca beklemeyi bırakırız —
 * native bir çağrı takılırsa arayüz "bekliyor" durumunda kalmasın diye.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>(resolve => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
