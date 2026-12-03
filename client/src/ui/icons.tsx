/**
 * Proste, oryginalne ikony SVG (placeholdery do czasu grafik AI z etapu 13).
 * Kolor dziedziczą z `currentColor`.
 */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export function SwordsIcon(p: P) {
  return (
    <Svg {...p}>
      <g stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 3.5 14.5 14" />
        <path d="M20 3.5 9.5 14" />
        <path d="M3.5 3.5h3v3" fill="currentColor" />
        <path d="M20.5 3.5h-3v3" fill="currentColor" />
        <path d="m12 16.5 4-4" />
        <path d="m12 16.5-4-4" />
        <path d="m15.5 17.5 3 3" />
        <path d="m8.5 17.5-3 3" />
      </g>
    </Svg>
  );
}

export function FireflyIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="13" r="6.5" fill="var(--firefly)" opacity={0.28} />
      <ellipse cx="12" cy="14.5" rx="3.6" ry="4.2" fill="var(--firefly)" stroke="var(--outline)" strokeWidth={1.4} />
      <circle cx="12" cy="8.6" r="2.4" fill="var(--surface)" stroke="var(--outline)" strokeWidth={1.4} />
      <path d="M8.8 10.5c-2.6-1-3.6-3-3.2-4.6 1.6.2 3 1.4 3.9 3.4M15.2 10.5c2.6-1 3.6-3 3.2-4.6-1.6.2-3 1.4-3.9 3.4" fill="var(--glow)" opacity={0.85} stroke="var(--outline)" strokeWidth={1.1} />
      <path d="M11 6.4 10 4.4M13 6.4l1-2" stroke="var(--outline)" strokeWidth={1.2} strokeLinecap="round" />
    </Svg>
  );
}

/** Koło zębate: osiem zaokrąglonych zębów z drewna i groszek w środku. */
export function GearIcon(p: P) {
  const teeth = (fill: string, grow: number) =>
    Array.from({ length: 8 }, (_, i) => (
      <rect key={i} x={10 - grow} y={1.6 - grow} width={4 + grow * 2} height={6 + grow} rx={1.5 + grow * 0.6} fill={fill} transform={`rotate(${i * 45} 12 12)`} />
    ));
  return (
    <Svg {...p}>
      {teeth('var(--outline)', 1)}
      <circle cx="12" cy="12" r="8.4" fill="var(--outline)" />
      {teeth('#a67a4b', 0)}
      <circle cx="12" cy="12" r="7.4" fill="#a67a4b" />
      <path d="M6.9 10.4a5.6 5.6 0 0 1 4-3.7" stroke="#d8b07c" strokeWidth={1.5} strokeLinecap="round" />
      <circle cx="12" cy="12" r="3.9" fill="var(--pea)" stroke="var(--outline)" strokeWidth={1.3} />
      <ellipse cx="10.7" cy="12" rx="0.7" ry="1.1" fill="var(--outline)" />
      <ellipse cx="13.3" cy="12" rx="0.7" ry="1.1" fill="var(--outline)" />
    </Svg>
  );
}

export function PlusIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" />
    </Svg>
  );
}

export function LockIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" />
      <rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor" />
    </Svg>
  );
}

export function ClockIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" stroke="currentColor" strokeWidth={2.6} />
      <path d="M12 7.4V12l3 2" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CheckIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PadIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M7 7.5h10a4.5 4.5 0 0 1 4.3 5.8l-1 3.3a2.5 2.5 0 0 1-4.3.8L14.5 15h-5L8 17.4a2.5 2.5 0 0 1-4.3-.8l-1-3.3A4.5 4.5 0 0 1 7 7.5Z" fill="currentColor" opacity={0.25} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
      <path d="M7.5 10.5v3M6 12h3" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      <circle cx="16" cy="11" r="1" fill="currentColor" />
      <circle cx="17.5" cy="13" r="1" fill="currentColor" />
    </Svg>
  );
}

export function SearchIcon(p: P) {
  return (
    <Svg {...p}>
      <circle cx="10.5" cy="10.5" r="6" stroke="currentColor" strokeWidth={2.4} />
      <path d="m15 15 5 5" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}

export function LinkIcon(p: P) {
  return (
    <Svg {...p}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function SoundIcon({ muted, ...p }: P & { muted?: boolean }) {
  return (
    <Svg {...p}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" opacity={0.25} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
      {muted ? (
        <path d="m16 9.5 5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      ) : (
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      )}
    </Svg>
  );
}
