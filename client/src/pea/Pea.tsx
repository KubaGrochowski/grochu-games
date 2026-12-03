import { useEffect, useId, useState, type ReactNode } from 'react';
import { motion, useAnimationControls, type TargetAndTransition } from 'motion/react';
import { EYE_COLORS, ITEMS_BY_ID } from '@grochu/shared';
import { BODY, BODY_PATH, EYE_SHAPES, TENDRIL, eyePath, type EyeShapeName } from './shapes';
import { skinStyle, type SkinStyle } from './skins';
import { ANCHORS, LAYER_FIT, SLOT_ANCHOR } from './anchors';
import { ItemArt } from '../ui/ItemArt';
import { useReducedMotion } from '../lib/motion';
import './pea.css';

export type PeaEmote = 'calm' | 'happy' | 'sad' | 'smug' | 'angry' | 'shocked' | 'sleep' | 'strain';

export const EMOTE_LABELS: Record<Exclude<PeaEmote, 'sleep' | 'strain'>, string> = {
  calm: 'Spokój',
  happy: 'Radość',
  sad: 'Smutek',
  smug: 'Pewniak',
  angry: 'Złość',
  shocked: 'Szok',
};

/** Założone przedmioty (id z /shared/items.ts). */
export interface PeaLook {
  skin?: string;
  /** Kolor oczu; brak = czarne. */
  eyes?: string;
  head?: string;
  face?: string;
  back?: string;
  /** Mina z Szafy — nie rysuje się sama; patrz `equippedEmote` w emote.ts. */
  emote?: string;
}

interface Props {
  look?: PeaLook;
  emote?: PeaEmote;
  /** Szerokość w px (wysokość = 1.2 × size). */
  size?: number;
  /** Unoszenie się i kołysanie wąsa. Wyłącz dla małych miniatur w listach. */
  idle?: boolean;
  /** Mruganie co 3–7 s. */
  blink?: boolean;
  /** Kierunek spojrzenia, -1..1 (np. groszki patrzą na bęben ruletki). */
  gaze?: { x: number; y: number };
  /** Zmiana wartości odpala animację miny ponownie (np. ta sama mina drugi raz). */
  replayKey?: number;
  /** Chwila specjalna dodatków (spec 1.8): `win` — okulary zjeżdżają na oczy; `podium` — skrzydła podlatują. */
  special?: 'win' | 'podium';
  title?: string;
  className?: string;
  onClick?: () => void;
}

const EYES_FOR: Record<PeaEmote, [EyeShapeName, EyeShapeName]> = {
  calm: ['calm', 'calm'],
  happy: ['happy', 'happy'],
  sad: ['sad', 'sad'],
  smug: ['half', 'calm'],
  angry: ['angry', 'angry'],
  shocked: ['shocked', 'shocked'],
  sleep: ['sleep', 'sleep'],
  strain: ['happy', 'happy'], // zaciśnięte z wysiłku (ekran ładowania)
};

const BLINKS: Record<PeaEmote, boolean> = {
  calm: true,
  happy: false,
  sad: true,
  smug: true,
  angry: true,
  shocked: false,
  sleep: false,
  strain: false,
};

const GLOW: Record<PeaEmote, number> = {
  calm: 0.5,
  happy: 0.95,
  sad: 0.18,
  smug: 0.55,
  angry: 0.7,
  shocked: 0.6,
  sleep: 0.12,
  strain: 0.5,
};

const REST = { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 };

function bodyMotion(emote: PeaEmote, reduced: boolean): TargetAndTransition {
  const still = { duration: reduced ? 0.15 : 0.5, ease: [0.45, 0, 0.25, 1] as const };
  switch (emote) {
    case 'happy':
      return reduced
        ? { ...REST, transition: still }
        : {
            x: 0,
            rotate: 0,
            y: [0, -16, 0, -6, 0],
            scaleX: [1, 0.93, 1.1, 0.98, 1],
            scaleY: [1, 1.09, 0.9, 1.03, 1],
            transition: { duration: 0.85, times: [0, 0.3, 0.55, 0.75, 1], ease: 'easeOut' },
          };
    case 'shocked':
      return reduced
        ? { ...REST, transition: still }
        : {
            x: 0,
            rotate: 0,
            y: [0, -9, 0, -4, 0],
            scaleX: [1, 0.95, 1.05, 1, 1],
            scaleY: [1, 1.08, 0.94, 1.02, 1],
            transition: { duration: 0.5 },
          };
    case 'sad':
      return { ...REST, y: 3, scaleX: 1.04, scaleY: 0.93, transition: still };
    case 'smug':
      return { ...REST, rotate: 8, transition: { type: 'spring', stiffness: 200, damping: 20 } };
    case 'angry':
      return reduced
        ? { ...REST, scaleY: 0.96, scaleX: 1.03, transition: still }
        : {
            y: 0,
            rotate: 0,
            scaleX: 1.03,
            scaleY: 0.96,
            x: [0, -1.3, 1.3, -1.3, 1.3, 0],
            transition: { x: { duration: 0.32, repeat: 3, repeatDelay: 0.3 }, default: still },
          };
    case 'sleep':
      return { ...REST, scaleY: 0.97, scaleX: 1.02, transition: still };
    default:
      return { ...REST, transition: { type: 'spring', stiffness: 200, damping: 20 } };
  }
}

/**
 * Groszek — postać 2D w warstwach SVG: cień → warstwy „za” → nóżki → wąs → ciało → oczy → dodatki.
 * Emocje wyłącznie kształtem oczu, ruchem ciała i cząsteczkami (bez ust).
 */
export function Pea({
  look = {},
  emote = 'calm',
  size = 120,
  idle = true,
  blink = true,
  gaze,
  replayKey = 0,
  special,
  title,
  className,
  onClick,
}: Props) {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const skin = skinStyle(look.skin);
  const body = useAnimationControls();
  const [blinking, setBlinking] = useState(false);
  const [burst, setBurst] = useState(0);

  // animacja ciała dla miny
  useEffect(() => {
    void body.start(bodyMotion(emote, reduced));
    if (emote === 'happy' && !reduced) setBurst((b) => b + 1);
  }, [emote, replayKey, reduced, body]);

  // mruganie co losowe 3–7 s
  const canBlink = blink && BLINKS[emote];
  useEffect(() => {
    if (!canBlink) return;
    let t: number;
    const schedule = () => {
      t = window.setTimeout(() => {
        setBlinking(true);
        t = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 140);
      }, 3000 + Math.random() * 4000);
    };
    schedule();
    return () => {
      window.clearTimeout(t);
      setBlinking(false);
    };
  }, [canBlink]);

  const [l, r] = blinking ? (['blink', 'blink'] as const) : EYES_FOR[emote];
  const iris = look.eyes ? EYE_COLORS[look.eyes] : undefined;
  // zamknięte oczy i łuki radości to kreski — zostają ciemne
  const eyeFill = (s: EyeShapeName) => (iris && !['blink', 'sleep', 'happy'].includes(s) ? { fill: `url(#${uid}-iris)`, stroke: '#0E0D12', strokeWidth: 1.5 } : { fill: '#0E0D12' });
  const eyeTransition = { duration: blinking ? 0.07 : reduced ? 0.1 : 0.26, ease: [0.45, 0, 0.25, 1] as const };
  const floating = idle && !reduced;

  const flying = special === 'podium' && look.back === 'leaf_wings' && !reduced;

  const layers = (['back', 'face', 'head'] as const)
    .map((slot) => look[slot])
    .filter((id): id is string => !!id && !!ITEMS_BY_ID[id]);
  const behind = layers.filter((id) => LAYER_FIT[id]?.behind);
  const front = layers.filter((id) => !LAYER_FIT[id]?.behind);

  return (
    <svg
      viewBox="0 0 100 120"
      width={size}
      height={size * 1.2}
      overflow="visible"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : undefined, display: 'block', WebkitTapHighlightColor: 'transparent' }}
    >
      <defs>
        <radialGradient id={`${uid}-body`} cx="40%" cy="30%" r="75%">
          <stop offset="0%" stopColor={skin.light} />
          <stop offset="50%" stopColor={skin.base} />
          <stop offset="100%" stopColor={skin.shadow} />
        </radialGradient>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0%" stopColor={skin.glow} stopOpacity="0.55" />
          <stop offset="60%" stopColor={skin.glow} stopOpacity="0.12" />
          <stop offset="100%" stopColor={skin.glow} stopOpacity="0" />
        </radialGradient>
        {iris && (
          <radialGradient id={`${uid}-iris`} cx="50%" cy="52%" r="52%">
            <stop offset="0%" stopColor="#0E0D12" />
            <stop offset="40%" stopColor="#0E0D12" />
            <stop offset="47%" stopColor={iris} />
            <stop offset="100%" stopColor={iris} />
          </radialGradient>
        )}
        <clipPath id={`${uid}-clip`}>
          <path d={BODY_PATH} />
        </clipPath>
      </defs>

      {/* poświata wokół sylwetki */}
      <motion.circle
        cx={BODY.cx}
        cy={BODY.cy}
        r={48}
        fill={`url(#${uid}-glow)`}
        initial={false}
        animate={{ opacity: GLOW[emote] }}
        transition={{ duration: 0.6 }}
      />

      {/* cień pod spodem */}
      <ellipse cx={50} cy={112} rx={19} ry={3.4} fill="#0E0D12" opacity={0.55} className={floating ? 'pea-shadow' : undefined} />

      {/* `initial` jest konieczne: bez niego Motion 11 nie wypisuje transform na elementach SVG */}
      <motion.g initial={REST} animate={body} style={{ originX: 0.5, originY: 1 }}>
        <g className={flying ? 'pea-fly' : floating ? 'pea-float' : undefined}>
          {behind.map((id) => (
            <Layer key={id} id={id} live={floating} special={special} />
          ))}

          {/* nóżki */}
          <g stroke="#0E0D12" strokeWidth={2} strokeLinecap="round" fill="none">
            <path data-part="leg-l" d="M43.5 90 L42.5 108 L39 108.6" />
            <path data-part="leg-r" d="M56.5 90 L57.5 108 L61 108.6" />
          </g>

          {/* wąs grochu */}
          <g data-part="tendril" className={floating && emote !== 'shocked' ? 'pea-tendril' : undefined}>
            <motion.path
              d={TENDRIL.curly}
              initial={false}
              animate={{ d: emote === 'shocked' ? TENDRIL.straight : TENDRIL.curly }}
              transition={{ duration: 0.2 }}
              fill="none"
              stroke={skin.tendril}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>

          {/* ciało */}
          <path d={BODY_PATH} fill={`url(#${uid}-body)`} />
          {skin.pattern && <Pattern kind={skin.pattern} clip={`url(#${uid}-clip)`} />}
          <ellipse cx={39} cy={47} rx={9} ry={5} fill="#fff" opacity={0.22} transform="rotate(-25 39 47)" />
          <path d={BODY_PATH} fill="none" stroke="#0E0D12" strokeWidth={2.4} strokeLinejoin="round" />

          {/* oczy */}
          <motion.g
            initial={false}
            animate={{ x: (gaze?.x ?? 0) * 2.6, y: (gaze?.y ?? 0) * 2 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          >
            <motion.path
              initial={false}
              animate={{ d: eyePath(EYE_SHAPES[l], 'left') }}
              transition={eyeTransition}
              {...eyeFill(l)}
            />
            <motion.path
              initial={false}
              animate={{ d: eyePath(EYE_SHAPES[r], 'right') }}
              transition={eyeTransition}
              {...eyeFill(r)}
            />
          </motion.g>

          {front.map((id) => (
            <Layer key={id} id={id} live={floating} special={special} />
          ))}

          <EmoteFx emote={emote} reduced={reduced} />
        </g>
      </motion.g>

      {burst > 0 && !reduced && <HappyBurst key={burst} />}
    </svg>
  );
}

/** Warstwa dodatku w punkcie zaczepienia. */
function Layer({ id, live, special }: { id: string; live: boolean; special?: Props['special'] }) {
  const reduced = useReducedMotion();
  const item = ITEMS_BY_ID[id];
  const anchorName = SLOT_ANCHOR[item.slot];
  if (!anchorName) return null;
  const fit = LAYER_FIT[id] ?? { size: 30 };
  const a = ANCHORS[anchorName];
  const s = fit.size;
  const x = BODY.cx + a.x + (fit.dx ?? 0) - s / 2;
  const y = BODY.cy + a.y + (fit.dy ?? 0) - s / 2;
  const art = <ItemArt id={id} size={s} live={live} fast={special === 'podium'} />;
  const slides = special === 'win' && item.anim === 'slide_down_on_win' && !reduced;
  return (
    <g transform={`translate(${x} ${y}) rotate(${fit.rotate ?? 0} ${s / 2} ${s / 2})`} data-layer={id}>
      {slides ? (
        <motion.g initial={{ y: -46, opacity: 0 }} animate={{ y: [-46, -46, 0], opacity: [0, 1, 1] }} transition={{ duration: 1.5, delay: 0.5, times: [0, 0.15, 1], ease: 'linear' }}>
          {art}
        </motion.g>
      ) : (
        art
      )}
    </g>
  );
}

function Pattern({ kind, clip }: { kind: NonNullable<SkinStyle['pattern']>; clip: string }) {
  let content: ReactNode = null;
  if (kind === 'stars') {
    const stars: [number, number, number][] = [[34, 52, 1.2], [62, 46, 0.9], [70, 70, 1.3], [46, 80, 1], [30, 72, 0.8], [56, 86, 0.9], [74, 56, 0.7], [42, 42, 0.7]];
    content = stars.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#E8EEF8" opacity={0.85} />);
  } else if (kind === 'petals') {
    const petals: [number, number, number][] = [[32, 54, 20], [68, 50, -30], [62, 82, 60], [38, 80, -10], [74, 68, 15]];
    content = petals.map(([x, y, rot], i) => (
      <ellipse key={i} cx={x} cy={y} rx={3.2} ry={1.8} fill="#FFF3F7" opacity={0.75} transform={`rotate(${rot} ${x} ${y})`} />
    ));
  } else if (kind === 'leaves') {
    const leaves: [number, number, number][] = [[30, 66, -30], [70, 58, 30], [52, 86, 80], [62, 40, -60]];
    content = leaves.map(([x, y, rot], i) => (
      <path key={i} d={`M${x} ${y}c3-4 7-4 9-2-3 4-6 4-9 2Z`} fill="#A8C96A" opacity={0.8} transform={`rotate(${rot} ${x} ${y})`} />
    ));
  } else if (kind === 'sheen') {
    content = <path d="M20 80 L60 30 L70 34 L30 86Z" fill="#fff" opacity={0.28} />;
  }
  return <g clipPath={clip}>{content}</g>;
}

/** Cząsteczki i dodatki ruchu przypisane do miny. */
function EmoteFx({ emote, reduced }: { emote: PeaEmote; reduced: boolean }) {
  if (emote === 'sad') {
    return (
      <path
        d="M66 64 c0 0 -2.6 3.4 -2.6 5 a2.6 2.6 0 0 0 5.2 0 c0 -1.6 -2.6 -5 -2.6 -5Z"
        fill="#9FC3E6"
        stroke="#0E0D12"
        strokeWidth={0.8}
        className={reduced ? undefined : 'pea-tear'}
      />
    );
  }
  if (emote === 'angry') {
    return (
      <g className={reduced ? undefined : 'pea-steam'}>
        <circle cx={72} cy={28} r={4.2} fill="#8D8A99" />
        <circle cx={77} cy={25} r={5} fill="#8D8A99" />
        <circle cx={82} cy={29} r={3.8} fill="#8D8A99" />
        <rect x={71} y={28} width={13} height={4.2} rx={2} fill="#8D8A99" />
      </g>
    );
  }
  if (emote === 'sleep') {
    return (
      <text
        x={70}
        y={36}
        fontFamily="var(--font-display)"
        fontSize={11}
        fill="#8D8A99"
        className={reduced ? undefined : 'pea-zzz'}
      >
        z
      </text>
    );
  }
  return null;
}

/** Radość: kilka świetlików rozsypujących się z groszka. */
function HappyBurst() {
  const flies = [
    { x: 30, y: 50, dx: -10, dy: -26 },
    { x: 70, y: 48, dx: 12, dy: -24 },
    { x: 26, y: 72, dx: -16, dy: -14 },
    { x: 74, y: 70, dx: 16, dy: -16 },
    { x: 50, y: 36, dx: 2, dy: -30 },
    { x: 60, y: 40, dx: 8, dy: -32 },
  ];
  return (
    <g>
      {flies.map((f, i) => (
        <motion.circle
          key={i}
          cx={f.x}
          cy={f.y}
          r={2}
          fill="#FFF4C8"
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
          animate={{ opacity: [0, 1, 0], x: f.dx, y: f.dy, scale: [0.4, 1.2, 0.6] }}
          transition={{ duration: 1.1, delay: 0.15 + i * 0.05, ease: 'easeOut' }}
        />
      ))}
    </g>
  );
}
