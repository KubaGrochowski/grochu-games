import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { GAMES, mulberry32, type GameId } from '@grochu/shared';
import { GameIcon } from '../games/GameIcon';
import { Pea, type PeaEmote, type PeaLook } from '../pea/Pea';
import { sfx } from '../lib/sfx';
import { useReducedMotion } from '../lib/motion';

const ALL = Object.values(GAMES);
const N = ALL.length;
/** Promień bębna i kąt między żetonami — widać ±2 żetony, zakrzywione jak na walcu. */
const R = 104;
const STEP = 0.6;
const LOOPS = 3;

/** Oś czasu ruletki (ms od `spinAt`) — mieści się w TIMING.spinMs = 3000. */
const T_FAST = 1750; // szybkie kręcenie i zwalnianie
const T_HOLD = 2050; // fake-out: bęben „staje” na sąsiedzie…
export const T_REVEAL = 2350; // …i przeskakuje na wylosowaną grę

const easeOutCubic = (u: number) => 1 - Math.pow(1 - u, 3);
const easeOutBack = (u: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Plan obrotu z seeda rundy — u wszystkich graczy identyczny. */
function plan(seed: number, gameId: GameId) {
  const rng = mulberry32(seed ^ 0x5eed);
  const target = ALL.findIndex((g) => g.id === gameId);
  const start = Math.floor(rng() * N);
  const stop = start + LOOPS * N + (((target - start) % N) + N) % N;
  const fake = rng() < 0.75;
  return { start, stop, fake };
}

function posAt(t: number, p: ReturnType<typeof plan>): number {
  const { start, stop, fake } = p;
  if (t <= 0) return start;
  if (t >= T_REVEAL) return stop;
  if (!fake) return start + (stop - start) * easeOutBack(clamp01(t / T_REVEAL) ** 0.85);
  const near = stop - 1 + 0.06;
  if (t < T_FAST) return start + (near - start) * easeOutCubic(t / T_FAST);
  if (t < T_HOLD) return near + 0.12 * ((t - T_FAST) / (T_HOLD - T_FAST)) ** 2;
  return near + 0.12 + (stop - near - 0.12) * easeOutBack((t - T_HOLD) / (T_REVEAL - T_HOLD));
}

/** Rama z korzeni wokół okna bębna (sylwetki, rysowane w kodzie). */
function RootFrame() {
  const root = { fill: 'none', stroke: 'var(--outline)', strokeLinecap: 'round' } as const;
  const bark = { fill: 'none', stroke: 'var(--surface)', strokeLinecap: 'round' } as const;
  const strands = [
    'M14 30 C 6 90, 22 150, 12 214',
    'M24 14 C 90 2, 170 22, 252 10',
    'M262 26 C 274 90, 256 150, 266 214',
    'M18 226 C 90 236, 180 218, 258 230',
  ];
  return (
    <svg className="roul__frame" viewBox="0 0 276 240" preserveAspectRatio="none" aria-hidden="true">
      {strands.map((d) => (
        <g key={d}>
          <path {...root} d={d} strokeWidth={17} />
          <path {...bark} d={d} strokeWidth={10} />
          <path d={d} fill="none" stroke="rgba(233,230,238,0.08)" strokeWidth={3} strokeDasharray="14 22" />
        </g>
      ))}
      {/* korzonki */}
      {[
        'M10 60 q-8 6 -6 16',
        'M8 170 q-7 2 -6 12',
        'M80 8 q4 -6 12 -6',
        'M200 14 q6 -8 14 -6',
        'M268 80 q8 4 6 14',
        'M270 180 q7 -2 5 -12',
        'M70 232 q-4 7 -12 7',
        'M210 228 q4 8 12 8',
      ].map((d) => (
        <path key={d} {...root} d={d} strokeWidth={6} />
      ))}
      {/* wskaźnik środka: dwa listki */}
      <path d="M2 120 q20 -14 30 0 q-10 14 -30 0 z" fill="var(--pea)" stroke="var(--outline)" strokeWidth={3} />
      <path d="M274 120 q-20 -14 -30 0 q10 14 30 0 z" fill="var(--pea)" stroke="var(--outline)" strokeWidth={3} />
    </svg>
  );
}

/** Fala świetlików z wylosowanego żetonu. */
function FireflyWave() {
  const dots = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + (i % 2) * 0.17;
        const d = 120 + (i % 3) * 38;
        return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, s: 4 + (i % 3) * 2, delay: (i % 4) * 0.04 };
      }),
    [],
  );
  return (
    <div className="roul__wave" aria-hidden="true">
      <motion.span
        className="roul__flash"
        initial={{ opacity: 0.9, scale: 0.3 }}
        animate={{ opacity: 0, scale: 2.4 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      />
      {dots.map((d, i) => (
        <motion.span
          key={i}
          className="roul__spark"
          style={{ width: d.s, height: d.s }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1.4 }}
          animate={{ x: d.x, y: d.y, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.9, delay: d.delay, ease: [0.2, 0.7, 0.3, 1] }}
        />
      ))}
    </div>
  );
}

export interface RoulettePea {
  id: string;
  look: PeaLook;
}

interface Props {
  gameId: GameId;
  seed: number;
  /** Start kręcenia w czasie lokalnym (Date.now()). */
  spinAt: number;
  /** Gry z poprzednich rund — żetony przygaszone (bez powtórek w meczu). */
  played?: GameId[];
  peas?: RoulettePea[];
}

const REACT: PeaEmote[] = ['shocked', 'happy', 'smug', 'angry', 'shocked'];

/**
 * Ruletka minigier (spec 1.4, scena 4): bęben z żetonami w ramie z korzeni, podświetlony od środka;
 * szybkie przewijanie z efektem pędu, zwalnianie, fake-out na sąsiednim żetonie, stop z rozbłyskiem
 * i falą świetlików. Groszki patrzą na bęben. Pozycja liczona co klatkę z czasu bazy — u wszystkich ta sama.
 */
export function Roulette({ gameId, seed, spinAt, played = [], peas = [] }: Props) {
  const reduced = useReducedMotion();
  const p = useMemo(() => plan(seed, gameId), [seed, gameId]);
  const tokens = useRef<(HTMLDivElement | null)[]>([]);
  const [revealed, setRevealed] = useState(() => Date.now() - spinAt >= T_REVEAL);
  const [fresh, setFresh] = useState(false); // czy widzieliśmy moment zatrzymania (efekty + dźwięk)

  useEffect(() => {
    let raf = 0;
    let lastPos = NaN;
    let lastT = 0;
    let lastIdx = NaN;
    let lastClack = 0;
    let done = Date.now() - spinAt >= T_REVEAL;

    const frame = () => {
      const t = Date.now() - spinAt;
      const pos = reduced ? (t < T_REVEAL ? p.start : p.stop) : posAt(t, p);

      // pęd: im szybciej, tym bardziej żetony rozciągnięte i przygaszone (filtr blur co klatkę ciął telefony)
      const now = performance.now();
      const v = reduced || Number.isNaN(lastPos) ? 0 : Math.abs(pos - lastPos) / Math.max(1, now - lastT);
      const rush = v < 0.004 ? 0 : Math.min(1, v * 45);

      for (let i = 0; i < N; i++) {
        const el = tokens.current[i];
        if (!el) continue;
        let d = (((i - pos) % N) + N) % N;
        if (d >= N / 2) d -= N;
        const th = d * STEP;
        if (Math.abs(th) > 1.5) {
          el.style.visibility = 'hidden';
          continue;
        }
        const c = Math.cos(th);
        el.style.visibility = 'visible';
        el.style.transform = `translate(-50%, -50%) translateY(${(R * Math.sin(th)).toFixed(2)}px) scaleY(${(c * (1 + rush * 0.35)).toFixed(3)})`;
        el.style.opacity = (c * c * (1 - rush * 0.4)).toFixed(3);
      }

      lastPos = pos;
      lastT = now;

      // klik żetonu przechodzącego przez środek (nie częściej niż co 45 ms)
      const idx = Math.round(pos);
      if (!reduced && idx !== lastIdx && !Number.isNaN(lastIdx) && t < T_REVEAL && now - lastClack > 45) {
        sfx.play('clack');
        lastClack = now;
      }
      lastIdx = idx;

      if (!done && t >= T_REVEAL) {
        done = true;
        setRevealed(true);
        setFresh(true);
        sfx.play('reveal');
      }
      if (t < T_REVEAL + 200) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [spinAt, p, reduced]);

  const target = ALL.findIndex((g) => g.id === gameId);
  const n = peas.length;

  return (
    <div className="roul">
      <p className="roul__label t-on-dark" aria-live="polite">
        {revealed ? 'Gramy w:' : 'Losuję minigrę…'}
      </p>

      <div className="roul__machine">
        <div className="roul__window">
          <div className="roul__drum">
            {ALL.map((g, i) => (
              <div
                key={g.id}
                ref={(el) => {
                  tokens.current[i] = el;
                }}
                className={`roul__token ${revealed && i === target ? 'is-hit' : ''} ${
                  played.includes(g.id) && g.id !== gameId ? 'is-played' : ''
                }`}
                style={{ visibility: 'hidden' }}
              >
                <span className="roul__disc">
                  <GameIcon id={g.id} size={34} />
                </span>
                <span className="roul__name t-display">{g.name}</span>
              </div>
            ))}
          </div>
          <span className="roul__shade" aria-hidden="true" />
        </div>
        <RootFrame />
        {fresh && !reduced && <FireflyWave />}
      </div>

      <div className="roul__peas">
        {peas.map((pea, i) => {
          const x = n > 1 ? ((n - 1) / 2 - i) / ((n - 1) / 2) : 0;
          return (
            <motion.div
              key={pea.id}
              className="roul__pea"
              animate={revealed && !reduced ? { y: [0, -16, 0] } : { y: 0 }}
              transition={{ duration: 0.45, delay: i * 0.06 }}
            >
              <Pea
                size={50}
                look={pea.look}
                emote={revealed ? REACT[i % REACT.length] : 'calm'}
                gaze={{ x: x * 0.8, y: -1 }}
              />
            </motion.div>
          );
        })}
      </div>
      <span className="sr-only">{revealed ? `Wylosowano: ${GAMES[gameId].name}` : ''}</span>
    </div>
  );
}
