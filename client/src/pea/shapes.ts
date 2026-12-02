/**
 * Geometria groszka. Układ współrzędnych: viewBox 0 0 100 120, środek ciała (50, 64), promień 30.
 *
 * Każdy kształt oka to zamknięta ścieżka z dokładnie 4 krzywymi Béziera (13 punktów),
 * więc Motion może płynnie morfować `d` między minami.
 * Współrzędne lokalne oka: x dodatnie = strona WEWNĘTRZNA (w stronę środka twarzy).
 */

export const BODY = { cx: 50, cy: 64, r: 30 } as const;
export const EYES = { left: { cx: 40, cy: 60 }, right: { cx: 60, cy: 60 } } as const;

export type Pt = readonly [number, number];
export type EyeShape = readonly Pt[]; // 13 punktów: M + 4×(c1, c2, p)

const K = 0.5523;

function ell(rx: number, ry: number, dy = 0): EyeShape {
  const kx = rx * K;
  const ky = ry * K;
  return [
    [0, -ry + dy],
    [kx, -ry + dy], [rx, -ky + dy], [rx, dy],
    [rx, ky + dy], [kx, ry + dy], [0, ry + dy],
    [-kx, ry + dy], [-rx, ky + dy], [-rx, dy],
    [-rx, -ky + dy], [-kx, -ry + dy], [0, -ry + dy],
  ];
}

export const EYE_SHAPES = {
  /** Spokój — pełne owalne oczy. */
  calm: ell(5.5, 8),
  /** Mrugnięcie / zamknięte. */
  blink: ell(6, 0.9, 1.5),
  /** Śpiący (offline) — pozioma kreska. */
  sleep: ell(5.5, 0.8, 2.5),
  /** Szok — małe kółka. */
  shocked: ell(3, 3.6),
  /** Radość — łuki wygięte do góry. */
  happy: [
    [0, -5],
    [3.5, -5], [6, -2], [6, 2.5],
    [4, 0], [2, -1.5], [0, -1.5],
    [-2, -1.5], [-4, 0], [-6, 2.5],
    [-6, -2], [-3.5, -5], [0, -5],
  ],
  /** Smutek — górna część ścięta ukośnie w dół ku zewnętrznej stronie (opadnięte powieki). */
  sad: [
    [0, -2.6],
    [1.8, -4.0], [5.5, -4.2], [5.5, 0],
    [5.5, 4.42], [3.04, 8], [0, 8],
    [-3.04, 8], [-5.5, 5], [-5.5, 1.8],
    [-3.67, 0.33], [-1.83, -1.13], [0, -2.6],
  ],
  /** Złość — ścięte ukośnie od wewnętrznej strony. */
  angry: [
    [0, -2.75],
    [1.83, -1.5], [3.67, -0.25], [5.5, 1],
    [5.5, 4.8], [3.04, 8], [0, 8],
    [-3.04, 8], [-5.5, 4.42], [-5.5, 0],
    [-5.5, -4], [-5.5, -6.5], [0, -2.75],
  ],
  /** Pewniak — oko zmrużone do połowy (płaska powieka). */
  half: [
    [0, -0.5],
    [3, -0.5], [5.4, -0.5], [5.4, 2],
    [5.4, 5], [3, 8], [0, 8],
    [-3, 8], [-5.4, 5], [-5.4, 2],
    [-5.4, -0.5], [-3, -0.5], [0, -0.5],
  ],
} satisfies Record<string, EyeShape>;

export type EyeShapeName = keyof typeof EYE_SHAPES;

const f = (n: number) => +n.toFixed(2);

/** Zamienia kształt lokalny na ścieżkę SVG dla danego oka (lewe/prawe — lustrzane). */
export function eyePath(shape: EyeShape, side: 'left' | 'right'): string {
  const { cx, cy } = EYES[side];
  const sx = side === 'left' ? 1 : -1;
  const p = shape.map(([x, y]) => `${f(cx + sx * x)} ${f(cy + y)}`);
  return `M${p[0]} C${p[1]} ${p[2]} ${p[3]} C${p[4]} ${p[5]} ${p[6]} C${p[7]} ${p[8]} ${p[9]} C${p[10]} ${p[11]} ${p[12]} Z`;
}

/** Wąs grochu — zakręcony i wyprostowany (szok); ta sama struktura ścieżki. */
export const TENDRIL = {
  curly: 'M50 35 C49 27 51 20 57 17 C63 14 67 19 64 23 C62 26 58 24 59 21',
  straight: 'M50 35 C50 28 50 22 50 17 C50 14 51 11 52 9 C53 8 53 7 53 6',
} as const;

/**
 * Ciało: okrąg „rysowany ręką” — lekko nieregularny promień (stały, deterministyczny),
 * wygładzony Catmull-Rom → Bézier.
 */
const JITTER = [0.012, -0.008, 0.006, -0.012, 0.01, 0.004, -0.01, 0.008, -0.004, 0.012, -0.006, 0.002, -0.012, 0.007];

export const BODY_PATH = (() => {
  const n = JITTER.length;
  const pts: Pt[] = JITTER.map((j, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = BODY.r * (1 + j);
    return [BODY.cx + Math.cos(a) * r, BODY.cy + Math.sin(a) * r];
  });
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + ' Z';
})();
