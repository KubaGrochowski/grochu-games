import type { GameId } from '@grochu/shared';

/**
 * Ikony minigier rysowane w kodzie (żetony ruletki, instrukcje, historia).
 * Jasna kreska na ciemnym żetonie, akcent w kolorze świetlika.
 */
const S = { fill: 'none', stroke: 'var(--glow)', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const FF = 'var(--firefly)';

function Glow({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r * 2.2} fill="rgba(242,209,107,0.22)" />
      <circle cx={cx} cy={cy} r={r} fill={FF} />
    </>
  );
}

const ICONS: Record<GameId, () => JSX.Element> = {
  // Refleks — świetlik ze skrzydełkami i błyskiem
  refleks: () => (
    <>
      <path {...S} d="M20 26 q-10 -12 -2 -16 q8 -2 8 12 M28 26 q10 -12 2 -16 q-8 -2 -8 12" />
      <Glow cx={24} cy={30} r={6} />
      <path {...S} stroke={FF} d="M8 34 h-4 M40 34 h4 M24 44 v4" />
    </>
  ),
  // Celownik — pierścienie i świetlik w środku
  celownik: () => (
    <>
      <circle {...S} cx={24} cy={24} r={17} />
      <circle {...S} cx={24} cy={24} r={9} />
      <path {...S} d="M24 2 v7 M24 39 v7 M2 24 h7 M39 24 h7" />
      <Glow cx={24} cy={24} r={3.5} />
    </>
  ),
  // Simon — cztery grzybki
  simon: () => (
    <>
      {[
        [13, 15],
        [35, 15],
        [13, 37],
        [35, 37],
      ].map(([x, y], i) => (
        <g key={i}>
          <path {...S} fill={i === 1 ? FF : 'none'} stroke={i === 1 ? FF : S.stroke} d={`M${x - 8} ${y} q8 -12 16 0 z`} />
          <path {...S} d={`M${x} ${y} v6`} />
        </g>
      ))}
    </>
  ),
  // Matma — kamyki z plusem i minusem
  matma: () => (
    <>
      <path {...S} d="M6 30 q0 -12 12 -12 q10 0 10 12 q0 10 -11 10 q-11 0 -11 -10 z" />
      <path {...S} d="M17 23 v12 M11 29 h12" />
      <path {...S} stroke={FF} d="M26 16 q0 -10 9 -10 q9 0 9 10 q0 8 -9 8 q-9 0 -9 -8 z" />
      <path {...S} stroke={FF} d="M30 15 h10" />
      <path {...S} d="M30 34 h12 M30 40 h12" />
    </>
  ),
  // Ile ich? — rój świetlików
  ile: () => (
    <>
      {[
        [10, 14, 3],
        [24, 9, 4],
        [37, 16, 3],
        [16, 28, 4],
        [32, 30, 3.5],
        [22, 40, 3],
        [40, 40, 2.5],
      ].map(([x, y, r], i) => (
        <Glow key={i} cx={x} cy={y} r={r} />
      ))}
    </>
  ),
  // Stroop — krople w różnych kolorach
  stroop: () => (
    <>
      <path {...S} stroke="var(--rose)" fill="var(--rose)" d="M12 8 q-8 12 -8 18 a8 8 0 0 0 16 0 q0 -6 -8 -18 z" />
      <path {...S} stroke="var(--mist)" fill="var(--mist)" d="M34 6 q-7 10 -7 15 a7 7 0 0 0 14 0 q0 -5 -7 -15 z" />
      <path {...S} stroke={FF} fill={FF} d="M26 26 q-8 12 -8 17 a8 7 0 0 0 16 0 q0 -5 -8 -17 z" />
    </>
  ),
  // Klikacz — zakręcony wąs grochu ładujący światło
  klikacz: () => (
    <>
      <path {...S} d="M24 44 v-14 q0 -10 8 -12 q7 -1 7 6 q0 5 -5 5 q-4 0 -4 -4" />
      <path {...S} stroke={FF} d="M8 14 l5 3 M6 24 h6 M10 32 l4 -2" />
      <Glow cx={14} cy={42} r={3} />
    </>
  ),
  // Balans — przechylony liść na łodydze, na nim groszek
  balans: () => (
    <>
      <path {...S} d="M24 31 v15" />
      <path {...S} d="M4 25 q18 -6 40 11 q-24 5 -40 -11 z" />
      <circle {...S} stroke={FF} fill={FF} cx={17} cy={14} r={6.5} />
      <path {...S} stroke={FF} d="M32 10 h9 M36 17 h7" />
    </>
  ),
  // Rzut — łuk kropek do otwartego strąka
  rzut: () => (
    <>
      <path {...S} d="M22 32 q11 12 23 0 q-4 13 -12 13 q-8 0 -11 -13 z" />
      <path {...S} d="M4 44 v-13 M4 31 l-2 -6 M4 31 l4 -6" />
      <circle fill={FF} cx={10} cy={17} r={2.4} />
      <circle fill={FF} cx={18} cy={10} r={2.4} />
      <circle fill={FF} cx={27} cy={10} r={2.4} />
      <Glow cx={33} cy={20} r={4} />
    </>
  ),
};

/** PNG z assets/games/icon_<id>.png mają pierwszeństwo przed rysunkami. */
const PNG: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/games/icon_*.png', { eager: true, query: '?url', import: 'default' })).map(([p, url]) => [
    p.slice(p.lastIndexOf('icon_') + 5, -4),
    url,
  ]),
);

export function GameIcon({ id, size = 40 }: { id: GameId; size?: number }) {
  if (PNG[id]) return <img src={PNG[id]} width={size} height={size} alt="" draggable={false} />;
  const Icon = ICONS[id];
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" overflow="visible">
      <Icon />
    </svg>
  );
}
