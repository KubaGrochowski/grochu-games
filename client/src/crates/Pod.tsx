import { useId } from 'react';
import { motion } from 'motion/react';
import type { CrateId } from '@grochu/shared';

const SKIN: Record<CrateId, { light: string; mid: string; dark: string; rim: string }> = {
  strączek: { light: '#c7e39a', mid: '#8fbf5a', dark: '#4f7a34', rim: '#e8f5c8' },
  złoty_strąk: { light: '#ffe9a3', mid: '#e5b53c', dark: '#94661a', rim: '#fff8dc' },
};

interface Props {
  crate: CrateId;
  size?: number;
  /** 0–1: ile światła wychodzi przez szew. */
  light?: number;
  /** Kolor światła w szwie. */
  glow?: string;
  open?: boolean;
  reduced?: boolean;
}

/** Strąk-skrzynka: dwie połówki na szwie, środek świeci. */
export function Pod({ crate, size = 150, light = 0, glow = '#e8f5c8', open = false, reduced = false }: Props) {
  const id = useId().replace(/:/g, '');
  const c = SKIN[crate];
  const spring = reduced ? { duration: 0.01 } : ({ type: 'spring', stiffness: 170, damping: 15 } as const);
  return (
    <svg className="pod" width={size} height={size * 0.62} viewBox="0 0 240 149" aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.light} />
          <stop offset="1" stopColor={c.mid} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.mid} />
          <stop offset="1" stopColor={c.dark} />
        </linearGradient>
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor={glow} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={glow} stopOpacity="0.35" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>

      <motion.ellipse
        cx="120"
        cy="76"
        rx="150"
        ry="96"
        fill={`url(#${id}g)`}
        initial={false}
        animate={{ opacity: open ? 1 : light * 0.75 }}
        transition={{ duration: 0.3 }}
      />

      {/* dolna połówka z wypukłościami groszków */}
      <motion.g initial={false} animate={open ? { y: 34, rotate: 5 } : { y: 0, rotate: 0 }} transition={spring} style={{ originX: '50%', originY: '0%' }}>
        <path d="M14 82C80 86 170 78 224 62 204 122 78 152 14 82Z" fill={`url(#${id}b)`} stroke="#0e0d12" strokeWidth="5" strokeLinejoin="round" />
        {[66, 106, 146, 182].map((x, i) => (
          <path key={x} d={`M${x - 14} ${106 - i * 3}q14 12 28 -2`} fill="none" stroke={c.light} strokeWidth="4" strokeLinecap="round" opacity="0.45" />
        ))}
      </motion.g>

      {/* górna połówka z ogonkiem */}
      <motion.g initial={false} animate={open ? { y: -38, rotate: -7 } : { y: 0, rotate: 0 }} transition={spring} style={{ originX: '50%', originY: '100%' }}>
        <path d="M222 62c4-14 10-22 4-32-5-8-15-5-13 3" fill="none" stroke="#0e0d12" strokeWidth="11" strokeLinecap="round" />
        <path d="M222 62c4-14 10-22 4-32-5-8-15-5-13 3" fill="none" stroke={c.dark} strokeWidth="5" strokeLinecap="round" />
        <path d="M14 82C50 22 160 4 224 62 170 78 80 86 14 82Z" fill={`url(#${id}t)`} stroke="#0e0d12" strokeWidth="5" strokeLinejoin="round" />
        <path d="M52 58C82 34 128 26 168 36" fill="none" stroke={c.rim} strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      </motion.g>

      {/* światło przez szew */}
      <motion.path
        d="M20 82C80 86 170 78 220 63"
        fill="none"
        stroke={glow}
        strokeLinecap="round"
        initial={false}
        animate={{ strokeWidth: 2 + light * 8, opacity: open ? 0 : light }}
        transition={{ duration: 0.25 }}
        style={{ filter: `drop-shadow(0 0 6px ${glow})` }}
      />
    </svg>
  );
}
