import { useId } from 'react';
import { ITEMS_BY_ID } from '@grochu/shared';
import './itemart.css';

const INK = '#0E0D12';

/** PNG z client/src/assets/items/<id>.png mają pierwszeństwo przed rysunkami SVG. */
const PNG: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/items/*.png', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -4),
    url,
  ]),
);

/** Ruch całego PNG wg `anim` przedmiotu (SVG poruszają swoimi częściami). */
const PNG_MOTION: Record<string, string> = { sway: 'ia-sway', flutter: 'ia-wings', warm_light: 'ia-warm' };

interface Props {
  id: string;
  size?: number;
  /** Animacja spoczynkowa (trzepot, kołysanie) — dla dużych groszków. */
  live?: boolean;
  /** Skrzydła w locie (podium). */
  fast?: boolean;
}

/** Grafika dodatku 64×64 (spec 1.8): PNG, jeśli jest w assets/items, inaczej SVG. */
export function ItemArt({ id, size = 64, live = false, fast = false }: Props) {
  const uid = useId().replace(/:/g, '');
  const url = (n: string) => `url(#${uid}${n})`;
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 64 64',
    'aria-hidden': true,
    className: `ia ${live ? 'ia--live' : ''} ${live && fast ? 'ia--fast' : ''}`,
  } as const;

  if (PNG[id]) {
    return (
      <svg {...common}>
        <g className={PNG_MOTION[ITEMS_BY_ID[id]?.anim ?? '']}>
          <image href={PNG[id]} width="64" height="64" />
        </g>
      </svg>
    );
  }

  switch (id) {
    case 'hat_acorn':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id={`${uid}a`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#A67A4B" />
              <stop offset="1" stopColor="#75502C" />
            </linearGradient>
          </defs>
          <path d="M8 44c0-16 11-26 24-26s24 10 24 26c-8 3-16 4-24 4s-16-1-24-4Z" fill={url('a')} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M13 37c6 2 12 3 19 3s13-1 19-3M18 28c5 2 9 2 14 2s9 0 14-2" stroke="#573A20" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M20 30l-3 9M32 31v10M44 30l3 9M26 21l-2 7M38 21l2 7" stroke="#573A20" strokeWidth="1.5" opacity="0.7" strokeLinecap="round" />
          <path d="M32 18c0-5 2-9 6-11" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M32 18c0-5 2-9 6-11" stroke="#75502C" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M16 31c2-4 5-7 9-9" stroke="#D8B07C" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.7" />
        </svg>
      );

    case 'hat_leaf':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id={`${uid}a`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#C7E39A" />
              <stop offset="1" stopColor="#6E9E40" />
            </linearGradient>
          </defs>
          <g className="ia-sway-leaf">
            <path d="M30 56C14 48 10 26 26 8c16 14 18 36 4 48Z" fill={url('a')} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M30 56c-2-14-2-28-4-40M27 26l-6 5M28 26l7 6M28 36l-7 5M29 37l6 5" stroke="#4F7A34" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'glasses_pixel':
      return (
        <svg {...common} shapeRendering="crispEdges">
          {/* jasna obwódka — czarne okulary muszą być widoczne na ciemnej karcie */}
          <path d="M3 19h58v7h-2v7h-3v5h-3v4H36v-4h-2v-7h-4v7h-2v4H11v-4H8v-5H5v-7H3Z" fill="#55535F" />
          <path d="M4 20h56v5h-2v7h-3v5h-3v4H37v-4h-2v-7h-6v7h-2v4H12v-4H9v-5H6v-7H4Z" fill={INK} />
          <path d="M11 25h4v3h-4ZM14 28h4v3h-4ZM17 31h4v3h-4ZM38 25h4v3h-4ZM41 28h4v3h-4ZM44 31h4v3h-4Z" fill="#fff" opacity="0.9" />
          <path d="M19 25h3v3h-3ZM22 28h3v3h-3ZM46 25h3v3h-3ZM49 28h3v3h-3Z" fill="#fff" opacity="0.4" />
        </svg>
      );

    case 'lantern':
      return (
        <svg {...common}>
          <defs>
            <radialGradient id={`${uid}h`}>
              <stop offset="0" stopColor="#FFDF85" stopOpacity="0.75" />
              <stop offset="0.5" stopColor="#F2B84B" stopOpacity="0.25" />
              <stop offset="1" stopColor="#F2B84B" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}g`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFE9A6" />
              <stop offset="1" stopColor="#E7A23C" />
            </linearGradient>
          </defs>
          <path d="M7 61C6 40 8 22 15 12c6-8 17-8 23 3" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M7 61C6 40 8 22 15 12c6-8 17-8 23 3" fill="none" stroke="#8A6239" strokeWidth="3" strokeLinecap="round" />
          <g className="ia-hang">
            <g className="ia-warm">
              <circle cx="38" cy="39" r="27" fill={url('h')} />
            </g>
            <path d="M38 15v6" stroke={INK} strokeWidth="2.2" />
            <path d="M28 29h20c3 7 3 15 0 22H28c-3-7-3-15 0-22Z" fill={url('g')} fillOpacity="0.85" stroke={INK} strokeWidth="2.4" />
            <path d="M26 30c2-6 6-9 12-9s10 3 12 9Z" fill="#5A5566" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            <rect x="26" y="49.5" width="24" height="5.5" rx="2" fill="#5A5566" stroke={INK} strokeWidth="2.4" />
            <g className="ia-bug">
              <circle cx="38" cy="41" r="6" fill="#FFF8DE" opacity="0.7" />
              <ellipse cx="34.8" cy="38" rx="3" ry="1.7" fill="#fff" stroke={INK} strokeWidth="0.9" transform="rotate(28 34.8 38)" />
              <ellipse cx="41.2" cy="38" rx="3" ry="1.7" fill="#fff" stroke={INK} strokeWidth="0.9" transform="rotate(-28 41.2 38)" />
              <ellipse cx="38" cy="41.5" rx="2.2" ry="3.2" fill="#F2D16B" stroke={INK} strokeWidth="1.2" />
              <circle cx="38" cy="38" r="1.7" fill={INK} />
            </g>
            <path d="M31 34c-1.5 4-1.5 8 0 12" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.7" />
          </g>
        </svg>
      );

    case 'leaf_wings': {
      const wing = (
        <>
          <path d="M31 40C20 45 11 45 6 54c9 5 20 1 25-10Z" fill={url('b')} fillOpacity="0.72" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M28 42c-7 3-12 5-18 10" stroke="#4F7A34" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          <path d="M31 38C18 40 4 30 2 8c17 1 29 13 29 30Z" fill={url('a')} fillOpacity="0.72" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M29 36C21 28 13 20 6 12M22 28.5l-9-.5M16 22l-8-2M23 29l-2-12M17 23l-1-9" stroke="#4F7A34" strokeWidth="1.1" fill="none" strokeLinecap="round" />
          <path d="M7 11c7 1 13 5 17 11" stroke="#F3FBDD" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.65" />
        </>
      );
      return (
        <svg {...common}>
          <defs>
            <linearGradient id={`${uid}a`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#DCF2B4" />
              <stop offset="1" stopColor="#6E9E40" />
            </linearGradient>
            <linearGradient id={`${uid}b`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#B9DC83" />
              <stop offset="1" stopColor="#4F7A34" />
            </linearGradient>
          </defs>
          <g className="ia-wing-l">{wing}</g>
          <g className="ia-wing-r">
            <g transform="translate(64 0) scale(-1 1)">{wing}</g>
          </g>
        </svg>
      );
    }

    default:
      return null;
  }
}
