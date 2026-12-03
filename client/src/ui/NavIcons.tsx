/**
 * Kolorowe, rysowane ikony zakładek (w stylu koła zębatego i świetlika z górnego paska).
 * Siatka 48×48, gruby obrys — muszą być czytelne przy ok. 34 px.
 */
import type { ReactNode, SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

const INK = 'var(--outline)';
const WOOD = '#a67a4b';
const WOOD_LIGHT = '#d8b07c';
const WOOD_DARK = '#6f4c2b';

function Svg({ size = 34, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

/** Groszek: kulka z odblaskiem i oczami. */
function MiniPea({ x, y, r, fill, shade, children }: { x: number; y: number; r: number; fill: string; shade: string; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={fill} stroke={INK} strokeWidth={2.6} />
      <path d={`M${-r * 0.55} ${r * 0.62}A${r * 0.83} ${r * 0.83} 0 0 0 ${r * 0.8} ${r * 0.15}`} stroke={shade} strokeWidth={2.4} />
      <path d={`M${-r * 0.62} ${-r * 0.2}A${r * 0.66} ${r * 0.66} 0 0 1 ${-r * 0.1} ${-r * 0.64}`} stroke="#fff" strokeOpacity={0.65} strokeWidth={2} />
      {children}
    </g>
  );
}

const SHOP_PNG = Object.values(import.meta.glob<string>('../assets/ui/tab_shop.png', { eager: true, query: '?url', import: 'default' }))[0];

/** Sklep: stragan z pasiastym daszkiem i groszkiem za ladą. Plik `assets/ui/tab_shop.png` ma pierwszeństwo. */
export function ShopNavIcon(p: P) {
  if (SHOP_PNG) return <img src={SHOP_PNG} width={p.size ?? 34} height={p.size ?? 34} alt="" draggable={false} />;
  const roof = 'M8 4h32l5.5 13a5.4 5.4 0 0 1-10.7 1 5.4 5.4 0 0 1-10.8 0 5.4 5.4 0 0 1-10.8 0 5.4 5.4 0 0 1-10.7-1Z';
  return (
    <Svg {...p}>
      <path d="M7 18h34v25H7Z" fill="#3b2a1b" stroke={INK} strokeWidth={2.6} />
      <path d="M10 18v16M38 18v16" stroke={WOOD} strokeWidth={3.2} />
      <MiniPea x={24} y={27} r={6.6} fill="var(--pea)" shade="var(--pea-shadow)">
        <ellipse cx="-2" cy="-0.4" rx="1.1" ry="1.9" fill={INK} />
        <ellipse cx="2.6" cy="-0.4" rx="1.1" ry="1.9" fill={INK} />
      </MiniPea>
      <path d="M4 32h40v12.5H4Z" fill={WOOD} stroke={INK} strokeWidth={2.6} />
      <path d="M7.5 35.6h33" stroke={WOOD_LIGHT} strokeWidth={2.2} />
      <path d="M7.5 40.6h33" stroke={WOOD_DARK} strokeWidth={1.8} />
      <path d={roof} fill="#f5f0de" />
      <path d="M16 4h8v14a5.4 5.4 0 0 1-10.8 0ZM32 4h8l5.5 13a5.4 5.4 0 0 1-10.7 1Z" fill="var(--pea)" />
      <path d={roof} stroke={INK} strokeWidth={2.6} />
    </Svg>
  );
}

/** Szafa: drewniana, jedno skrzydło otwarte — w środku listek na wieszaku. */
export function WardrobeNavIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M13 41v4M35 41v4" stroke={INK} strokeWidth={6} />
      <path d="M13 41v3M35 41v3" stroke={WOOD_DARK} strokeWidth={2.4} />
      <rect x="7" y="8" width="34" height="34" rx="4" fill={WOOD} stroke={INK} strokeWidth={2.6} />
      <rect x="11" y="13" width="14" height="25" rx="1.5" fill="#3b2a1c" stroke={INK} strokeWidth={1.8} />
      {/* listek na wieszaku */}
      <path d="M18 14v4" stroke={WOOD_LIGHT} strokeWidth={1.8} />
      <path d="M18 17.5c6 4.6 6 11.5 0 17-6-5.5-6-12.4 0-17Z" fill="var(--pea)" stroke={INK} strokeWidth={1.6} />
      <path d="M18 21.500v9.5" stroke="var(--pea-shadow)" strokeWidth={1.6} />
      {/* zamknięte skrzydło */}
      <rect x="25" y="13" width="12" height="25" rx="1.5" fill={WOOD_LIGHT} stroke={INK} strokeWidth={1.8} />
      <path d="M32.8 17.500v5M32.8 30v4" stroke={WOOD} strokeWidth={1.8} />
      <circle cx="29" cy="26" r="1.9" fill="var(--firefly)" stroke={INK} strokeWidth={1.2} />
      {/* gzyms */}
      <rect x="4" y="5" width="40" height="7" rx="3.5" fill={WOOD_LIGHT} stroke={INK} strokeWidth={2.6} />
    </Svg>
  );
}

/** Bitwa: skrzyżowane miecze z zielonymi rękojeściami. */
export function BattleNavIcon(p: P) {
  const sword = (
    <g transform="rotate(45 24 24)">
      <path d="M24 -3.5 28.4 3v25h-8.800V3Z" fill="#f5f0de" stroke={INK} strokeWidth={2.6} />
      <path d="M24 3v22" stroke="#b9b394" strokeWidth={2} />
      <path d="M24 33v10" stroke={INK} strokeWidth={7.6} />
      <path d="M24 33v10" stroke={WOOD} strokeWidth={3.6} />
      <rect x="14.5" y="27" width="19" height="6" rx="3" fill="var(--pea)" stroke={INK} strokeWidth={2.4} />
      <circle cx="24" cy="46" r="3.6" fill="var(--firefly)" stroke={INK} strokeWidth={2.2} />
    </g>
  );
  return (
    <Svg {...p}>
      <g transform="translate(24 24) scale(0.88) translate(-24 -22.5)">
        {sword}
        <g transform="translate(48 0) scale(-1 1)">{sword}</g>
      </g>
    </Svg>
  );
}

/** Znajomi: dwa groszki obok siebie. */
export function FriendsNavIcon(p: P) {
  const face = (s: number) => (
    <>
      <ellipse cx={-3.4 * s} cy={0} rx={1.5 * s} ry={2.3 * s} fill={INK} />
      <ellipse cx={3.4 * s} cy={0} rx={1.5 * s} ry={2.3 * s} fill={INK} />
      <path d={`M${-2 * s} ${4.6 * s}q${2 * s} ${1.9 * s} ${4 * s} 0`} stroke={INK} strokeWidth={1.7} />
    </>
  );
  return (
    <Svg {...p}>
      <path d="M33 15c-.5-4 1.5-6.5 5-7" stroke={INK} strokeWidth={3} />
      <MiniPea x={33.5} y={25.5} r={11} fill="#e3a3ad" shade="var(--rose)">
        <g transform="translate(2 0)">{face(0.9)}</g>
      </MiniPea>
      <path d="M15 16c-1-4.5 1-7.5 5-8.5" stroke={INK} strokeWidth={3} />
      <path d="M15.5 13c-5 .5-8.5-1.5-10-6 5-1 8.5 1 10 6Z" fill="var(--pea)" stroke={INK} strokeWidth={2} />
      <MiniPea x={16.5} y={28.5} r={13.5} fill="var(--pea)" shade="var(--pea-shadow)">
        {face(1.1)}
      </MiniPea>
    </Svg>
  );
}

/** Ranking: złoty puchar z listkami zamiast uszu i groszkiem na przodzie. */
export function RankingNavIcon(p: P) {
  const leaf = <path d="M13.5 21C5 21 2 15.5 2.5 8c7 0 11.5 4.5 11 13Z" fill="var(--pea)" stroke={INK} strokeWidth={2.4} />;
  return (
    <Svg {...p}>
      {leaf}
      <g transform="translate(48 0) scale(-1 1)">{leaf}</g>
      <path d="M24 30v8" stroke={INK} strokeWidth={9} />
      <path d="M24 30v8" stroke="#c99a2e" strokeWidth={4.2} />
      <rect x="13" y="37" width="22" height="7.5" rx="3" fill={WOOD} stroke={INK} strokeWidth={2.6} />
      <path d="M11 5h26v12c0 9-5.5 15-13 15S11 26 11 17Z" fill="var(--firefly)" stroke={INK} strokeWidth={2.6} />
      <path d="M33.5 9v8c0 5-2 8.5-5.5 10.5" stroke="#c99a2e" strokeWidth={2.6} />
      <path d="M14.8 9v7.5" stroke="#fff6d2" strokeWidth={2.4} />
      <circle cx="24" cy="16.5" r="5.6" fill="var(--pea)" stroke={INK} strokeWidth={2.2} />
      <path d="M22.3 15.300v2.400M25.7 15.300v2.4" stroke={INK} strokeWidth={1.9} />
    </Svg>
  );
}
