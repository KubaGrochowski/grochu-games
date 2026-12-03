/** Geometria strąka (jednostki sceny; `k` w LoadingScreen przelicza je na piksele). */
export const VIEW = { w: 360, h: 220 };
/** Oś strąka. */
export const C = 178;
const LEFT = 14;
const LEN = 332;
/** Ile groszków mieści strąk; ostatnie miejsce jest dla naszego. */
export const SLOTS = 12;

/** Połowa wysokości otworu. */
const half = (t: number) => 17 * Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** 4), 0.6);
const f = (n: number) => n.toFixed(1);
const N = 44;

/** Linia wzdłuż strąka: `at` = ile połówek od osi (−1 góra, 1 dół). */
function line(at: (t: number) => number, from = 0, to = 1) {
  const out: string[] = [];
  for (let i = 0; i <= N; i++) {
    const t = from + ((to - from) * i) / N;
    out.push(`${f(LEFT + LEN * t)} ${f(at(t))}`);
  }
  return out;
}

const belly = (t: number) => C + half(t) * 1.55;

/** Na czym stoi groszek: górna krawędź tylnej ścianki. */
export function rimY(x: number) {
  const t = Math.max(0.02, Math.min(0.98, (x - LEFT) / LEN));
  return C - half(t) - 5;
}

export function slotAt(i: number) {
  const t = (i + 0.9) / (SLOTS + 0.8);
  return { x: LEFT + LEN * t, y: C - 1, r: Math.min(11.4, half(t) * 0.82) };
}

/** Tylna ścianka (`grow` = grubość brzegu) ze szpicem po prawej. */
export function backPath(grow: number) {
  const top = line((t) => C - half(t) - grow);
  const bottom = line((t) => C + half(t) + grow, 1, 0);
  return `M${top.join('L')}${grow ? `L${LEFT + LEN + 11} ${C - 3}` : ''}L${bottom.join('L')}Z`;
}

/** Przednia ścianka; `lip` od 0.34 (otwarty) do −1.32 (zamknięty). */
export function frontPath(lip: number) {
  return `M${line((t) => C + half(t) * lip).join('L')}L${LEFT + LEN + 11} ${C - 3}L${line(belly, 1, 0).join('L')}Z`;
}

/** Połysk wzdłuż brzucha strąka. */
export const bottomPath = (u: number) => `M${line((t) => C + half(t) * (0.34 + 1.2 * u * 0.45), 0.12, 0.9).join('L')}`;
