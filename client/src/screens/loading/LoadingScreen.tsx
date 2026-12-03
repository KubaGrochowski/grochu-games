import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pea, type PeaEmote, type PeaLook } from '../../pea/Pea';
import { skinStyle } from '../../pea/skins';
import { Button } from '../../ui/Button';
import { useReducedMotion } from '../../lib/motion';
import { sfx } from '../../lib/sfx';
import { LoadingFx } from './fx';
import { C, SLOTS, VIEW, backPath, bottomPath, frontPath, rimY, slotAt } from './pod';
import './loading.css';

const TIPS = [
  'Tapnij swojego groszka na ekranie głównym — wkurzy się jeszcze bardziej!',
  'Przytrzymaj znajomego na liście, żeby zobaczyć Wasz bilans.',
  'Duplikat ze skrzynki zamienia się w Świetliki.',
  'W Balansie na Liściu liczy się też to, jak blisko środka stoisz.',
  'W Rzucie do Strąka wiatr widać po lecących liściach.',
  'Wygrana bitwa to 50 Świetlików.',
  'W Matmie pomyłka zabiera punkt — nie klikaj na ślepo.',
  'Nikogo nie ma? Po BATTLE możesz zagrać z botem.',
];

/** Scenki czekania, gdy ładowanie stoi. */
export const WAITS = ['Tupie nóżką', 'Ziewa', 'Robi pompki', 'Gwiżdże'];

type Pose = 'push' | 'up' | 'sit' | 'yawn' | 'pushups' | 'whistle' | 'sad' | 'end' | 'still';
const WAIT_POSES: Pose[] = ['sit', 'yawn', 'pushups', 'whistle'];
const EMOTE: Record<Pose, PeaEmote> = {
  push: 'strain',
  up: 'shocked',
  sit: 'smug',
  yawn: 'sleep',
  pushups: 'strain',
  whistle: 'calm',
  sad: 'sad',
  end: 'strain',
  still: 'calm',
};

/** Groszek: szerokość rysunku, punkt pod stopami w rysunku 100×120; kula: promień i odległość od groszka. */
const PEA = 74;
const FOOT = { x: 50, y: 109 };
const ORB = 26;
const REACH = 57;
const X0 = 36;
const X1 = 262;
/** Pasek nie idzie szybciej niż 0→1 w tyle sekund: najkrótszy czas na ekranie. */
const MIN_S = 1.5;
const STALL_S = 2;

const clamp = (u: number) => Math.max(0, Math.min(1, u));
const ease = (u: number) => u * u * (3 - 2 * u);

interface Props {
  /** Prawdziwy postęp 0–1; na ekranie tylko rośnie i dogania go płynnie. */
  progress: number;
  status: 'loading' | 'error';
  onRetry: () => void;
  /** Strąk się zamknął — można pokazać ogródek. */
  onDone?: () => void;
  look?: PeaLook;
  /** Tylko podgląd w katalogu: która scenka czekania (0–3) zamiast losowej. */
  wait?: number;
}

/**
 * Ekran ładowania: groszek pcha kulę-świetlika po strąku, a strąk za nim zapełnia się groszkami.
 * Wszystko rysowane w kodzie. Ruch liczony co klatkę i wpisywany prosto w style — React przerysowuje tylko zmianę pozy.
 */
export function LoadingScreen({ progress, status, onRetry, onDone, look = {}, wait }: Props) {
  const reduced = useReducedMotion();
  const [k, setK] = useState(0.9);
  const [pose, setPose] = useState<Pose>(reduced ? 'still' : 'push');
  const [filled, setFilled] = useState(0);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));

  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const walker = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLDivElement>(null);
  const shell = useRef<SVGPathElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const reps = useRef<SVGTextElement>(null);
  const live = useRef({ progress, status, onDone, wait });
  live.current = { progress, status, onDone, wait };

  useEffect(() => {
    const t = window.setInterval(() => setTip((i) => (i + 1 + Math.floor(Math.random() * (TIPS.length - 1))) % TIPS.length), 3000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const fit = () => setK(Math.min((window.innerWidth - 16) / VIEW.w, (window.innerHeight * 0.42) / VIEW.h, 1.25));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // stan animacji przeżywa zmianę rozmiaru ekranu
  const sim = useRef({ p: 0, target: 0, v: 0, still: 0, step: 0, filled: 0, shown: -1, pose, since: 0, end: 0, closed: false, done: false, lean: 0, drop: 0, legL: 0, legR: 0, trail: 0 });

  useEffect(() => {
    const s = sim.current;
    const w = walker.current!;
    const legs = ['leg-l', 'leg-r'].map((p) => w.querySelector<SVGPathElement>(`[data-part='${p}']`));
    const pushupArm = w.querySelector<SVGPathElement>('.load__arm--down path');
    const fx = new LoadingFx(canvas.current!, scene.current!, k, reduced);
    let raf = 0;
    let last = performance.now();
    if (!s.since) s.since = last;

    const become = (next: Pose, now: number) => {
      if (s.pose === next) return;
      s.pose = next;
      s.since = now;
      setPose(next);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { progress: real, status: st, onDone: finish, wait: force } = live.current;
      const age = (now - s.since) / 1000;

      // ── postęp: tylko w górę, płynnie, nie szybciej niż MIN_S ──
      s.target = Math.max(s.target, clamp(real));
      const gap = s.target - s.p;
      const walking = reduced || s.pose === 'push';
      const want = st === 'error' || !walking ? 0 : Math.min(1 / MIN_S, gap * 4 + 0.03);
      s.v += (want - s.v) * Math.min(1, dt * 9);
      const before = s.p;
      s.p = Math.min(s.target, s.p + s.v * dt);
      const moved = s.p - before;
      s.still = moved > 0.0002 || gap > 0.004 ? 0 : s.still + dt;

      // ── poza ──
      if (reduced) become(st === 'error' ? 'sad' : 'still', now);
      else if (s.end) become('end', now);
      else if (st === 'error') become('sad', now);
      else if (s.pose === 'up') {
        if (age > 0.34) become('push', now);
      } else if (s.pose === 'push') {
        if (s.still > STALL_S && s.p < 1) become(WAIT_POSES[force ?? Math.floor(Math.random() * 4)], now);
      } else if (gap > 0.004 || s.pose === 'sad') become('up', now);
      else if (force != null && s.pose !== WAIT_POSES[force]) become(WAIT_POSES[force], now);

      // ── groszki w strąku i procent ──
      const full = s.p >= 0.9995;
      const n = Math.min(SLOTS - 1, Math.floor(s.p * SLOTS + 0.001));
      if (n !== s.filled) {
        for (let i = s.filled; i < n; i++) {
          const q = slotAt(i);
          fx.spark(q.x, q.y, 5);
        }
        if (!reduced) sfx.play('pop');
        s.filled = n;
        setFilled(n);
      }
      const pct = full ? 100 : Math.floor(s.p * 100);
      if (pct !== s.shown) {
        s.shown = pct;
        if (percent.current) percent.current.textContent = `${pct}%`;
        root.current?.querySelector('[role=progressbar]')?.setAttribute('aria-valuenow', String(pct));
      }
      if (full && !s.end && st !== 'error') s.end = now;
      const e = s.end ? (now - s.end) / 1000 : 0;

      // ── kula i groszek ──
      const lastPush = ease(clamp(e / 0.4)) * 20;
      const base = reduced ? X0 : X0 + (X1 - X0) * s.p + lastPush;
      const ox = base + REACH;
      const oy = rimY(ox) - ORB;
      const gone = e > 0.4;
      if (orb.current) {
        orb.current.style.transform = `translate3d(${((ox - ORB) * k).toFixed(2)}px, ${((oy - ORB) * k).toFixed(2)}px, 0) rotate(${((ox - X0) / ORB).toFixed(3)}rad)`;
        orb.current.style.opacity = gone ? '0' : '1';
      }
      if (gone && e - dt <= 0.4 && !reduced) {
        fx.burst(ox, oy);
        sfx.play('reveal');
      }

      // cele ruchu ciała; `cur` dojeżdża do nich miękko
      let lean = 0;
      let drop = 0;
      let l = 0;
      let r = 0;
      let x = base;
      let hop = 0;
      let stretch = 1;
      let size = 1;
      const beat = now / 1000;
      const quick = s.pose === 'push' || s.pose === 'pushups';
      switch (s.pose) {
        case 'push': {
          lean = 9;
          // nóżki w rytmie drogi; gdy kula stoi, drobią w miejscu
          s.step += (moved * (X1 - X0)) / 5 + dt * 5;
          const a = Math.sin(s.step) * (moved > 0.0002 ? 34 : 12);
          l = a + 8;
          r = 8 - a;
          hop = Math.abs(Math.cos(s.step)) * 1.6;
          break;
        }
        case 'up':
          hop = Math.sin(clamp(age / 0.34) * Math.PI) * 16;
          break;
        case 'sit':
          drop = 10;
          l = -72;
          r = -72 - Math.max(0, Math.sin(beat * 16)) * 22 * (beat % 2.4 < 1.5 ? 1 : 0);
          break;
        case 'yawn':
          drop = 10;
          l = r = -72;
          lean = -6;
          stretch = 1 + Math.max(0, Math.sin(beat * 1.9)) * 0.13;
          break;
        case 'pushups': {
          const u = (age * 0.9) % 1;
          lean = -42 + Math.cos(u * Math.PI * 2) * 11;
          const count = Math.floor(age * 0.9 + 0.5);
          if (reps.current) {
            reps.current.textContent = count ? String(count) : '';
            reps.current.setAttribute('transform', `rotate(${(-s.lean).toFixed(1)} 50 4)`); // liczba stoi prosto
          }
          break;
        }
        case 'whistle':
          lean = 11;
          l = 16;
          r = -20;
          hop = Math.abs(Math.sin(beat * 3)) * 1.2;
          break;
        case 'sad':
          drop = 10;
          l = r = -72;
          break;
        case 'end': {
          const u = ease(clamp((e - 0.45) / 0.42));
          const q = slotAt(SLOTS - 1);
          lean = u > 0 ? 0 : 9;
          x = base + (q.x - base) * u;
          size = 1 - 0.5 * u;
          hop = Math.sin(u * Math.PI) * 44 - (q.y + 15 - rimY(x)) * u;
          const a = u > 0 ? 0 : Math.sin((s.step += dt * 24)) * 34;
          l = a;
          r = -a;
        }
      }
      const soft = Math.min(1, dt * (quick ? 18 : 11));
      s.lean += (lean - s.lean) * soft;
      s.drop += (drop - s.drop) * soft;
      s.legL += (l - s.legL) * (quick ? 1 : soft);
      s.legR += (r - s.legR) * (quick ? 1 : soft);
      const footX = x;
      const footY = rimY(x) + s.drop - hop;
      const px = (PEA / 100) * k;
      w.style.transform = `translate3d(${(footX * k - FOOT.x * px).toFixed(2)}px, ${(footY * k - FOOT.y * px).toFixed(2)}px, 0) rotate(${s.lean.toFixed(2)}deg) scale(${(size * (2 - stretch)).toFixed(3)}, ${(size * stretch).toFixed(3)})`;
      w.style.opacity = e > 1.1 ? '0' : '1';
      legs[0]?.setAttribute('transform', `rotate(${s.legL.toFixed(1)} 43.5 90)`);
      legs[1]?.setAttribute('transform', `rotate(${s.legR.toFixed(1)} 56.5 90)`);
      if (s.pose === 'pushups' && pushupArm) {
        // dłoń stoi na strąku, choć ciało się przechyla
        const a = (-s.lean * Math.PI) / 180;
        const hx = FOOT.x - 62 * Math.cos(a);
        const hy = FOOT.y - 62 * Math.sin(a);
        pushupArm.setAttribute('d', `M30 80 L${hx.toFixed(1)} ${hy.toFixed(1)}`);
      }

      // ── światło i cząsteczki ──
      if (!reduced && s.pose === 'push' && moved > 0 && (s.trail += moved * 90) > 1) {
        s.trail = 0;
        fx.spark(base - 20, rimY(base) - 8 - Math.random() * 18, 1);
      }
      fx.draw(now, dt, gone || st === 'error' ? null : { x: ox, y: oy });

      // ── koniec: strąk się zamyka ──
      if (e && shell.current) {
        const u = reduced ? 0 : ease(clamp((e - 0.9) / 0.26));
        if (u || s.closed) shell.current.setAttribute('d', frontPath(0.34 - 1.66 * u));
        if (u === 1 && !s.closed) {
          s.closed = true;
          sfx.play('sparkle');
          for (let i = 0; i < SLOTS; i += 2) fx.spark(slotAt(i).x, C - 14, 4);
          fx.flash();
        }
        if (e > (reduced ? 0.35 : 1.35) && !s.done) {
          s.done = true;
          finish?.();
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      fx.destroy();
    };
  }, [k, reduced]);

  const error = status === 'error';
  const skin = skinStyle(look.skin);
  const px = PEA * k;

  return (
    <motion.div
      ref={root}
      className={`load is-${pose} ${error ? 'is-error' : ''}`}
      initial={false}
      exit={{ opacity: 0, scale: reduced ? 1 : 1.12 }}
      transition={{ duration: reduced ? 0.2 : 0.45, ease: [0.45, 0, 0.25, 1] }}
    >
      <Stalks />
      <span className="load__mist" />
      <span className="load__mist load__mist--b" />

      <h1 className="load__logo t-display" aria-label="Grochu Games">
        <span className="load__logo-top">GROCHU</span>
        <span className="load__logo-ribbon t-on-forest">GAMES</span>
      </h1>

      <div ref={scene} className="load__scene" style={{ width: VIEW.w * k, height: VIEW.h * k }} role="progressbar" aria-label="Ładowanie" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
        <svg className="load__svg" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
          <PodBack />
        </svg>

        <div ref={orb} className="load__orb" style={{ width: ORB * 2 * k, height: ORB * 2 * k }}>
          <Orb />
        </div>

        <div ref={walker} className="load__pea" style={{ width: px, height: px * 1.2, transformOrigin: `${FOOT.x}% ${(FOOT.y / 120) * 100}%` }}>
          <Pea size={px} look={look} emote={EMOTE[pose]} idle={false} blink={false} />
          <svg className="load__extra" viewBox="0 0 100 120" aria-hidden="true">
            <Arms pose={pose} color={skin.base} />
            {(pose === 'push' || pose === 'pushups') && !reduced && (
              <g className="load__sweat">
                <path d="M30 26c0 0-3 4-3 6a3 3 0 0 0 6 0c0-2-3-6-3-6Z" />
                <path d="M70 22c0 0-3 4-3 6a3 3 0 0 0 6 0c0-2-3-6-3-6Z" />
              </g>
            )}
            {pose === 'yawn' && (
              <g className="load__cloud">
                <path d="M74 22a8 8 0 0 1 13-5 10 10 0 0 1 18 4 8 8 0 0 1-2 16H80a8 8 0 0 1-6-15Z" />
                <text x="90" y="33">
                  z
                </text>
              </g>
            )}
            {pose === 'whistle' && (
              <g className="load__notes">
                <text x="62" y="20">
                  ♪
                </text>
                <text x="80" y="14">
                  ♫
                </text>
                <text x="46" y="10">
                  ♪
                </text>
              </g>
            )}
          </svg>
          {pose === 'pushups' && (
            <svg className="load__extra load__reps" viewBox="0 0 100 120" aria-hidden="true">
              <text ref={reps} x="50" y="14" />
            </svg>
          )}
        </div>

        <svg className="load__svg" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
          {Array.from({ length: SLOTS - 1 }, (_, i) => {
            const q = slotAt(i);
            return (
              i < filled && (
                <g key={i} className="load__bean">
                  <circle cx={q.x} cy={q.y} r={q.r} fill="url(#load-bean)" stroke="#0e0d12" strokeWidth={2} />
                  <ellipse cx={q.x - q.r * 0.35} cy={q.y - q.r * 0.45} rx={q.r * 0.28} ry={q.r * 0.17} fill="#fff" opacity={0.45} />
                </g>
              )
            );
          })}
          <PodFront shell={shell} />
        </svg>
      </div>

      <div className="load__info">
        {error ? (
          <motion.div key="err" className="load__error" role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <p className="t-display t-on-dark">Nie mogę połączyć się z ogródkiem</p>
            <Button size="lg" onClick={onRetry}>
              Spróbuj ponownie
            </Button>
          </motion.div>
        ) : (
          <>
            <span ref={percent} className="load__percent num">
              {Math.max(0, sim.current.shown)}%
            </span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={tip} className="load__tip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                {TIPS[tip]}
              </motion.p>
            </AnimatePresence>
          </>
        )}
      </div>

      <canvas ref={canvas} className="load__canvas" aria-hidden="true" />
    </motion.div>
  );
}

/** Rączki są tylko tutaj — w grze groszek ich nie ma. */
function Arms({ pose, color }: { pose: Pose; color: string }) {
  const hand = (x: number, y: number) => <circle cx={x} cy={y} r={4.6} fill={color} stroke="#0e0d12" strokeWidth={2} />;
  if (pose === 'push' || pose === 'end')
    return (
      <g className="load__arm">
        <path d="M74 66 Q84 58 91 59" />
        <path d="M72 78 Q83 80 92 75" />
        {hand(92, 59)}
        {hand(93, 75)}
      </g>
    );
  if (pose === 'pushups')
    return (
      <g className="load__arm load__arm--down">
        <path d="" />
      </g>
    );
  if (pose === 'whistle')
    return (
      <g className="load__arm">
        <path d="M76 58 Q86 52 92 54" />
        {hand(93, 54)}
      </g>
    );
  if (pose === 'up' || pose === 'still') return null;
  return (
    <g className="load__arm">
      <path d="M24 76 Q20 84 26 90" />
      <path d="M76 76 Q80 84 74 90" />
      {hand(27, 90)}
      {hand(73, 90)}
    </g>
  );
}

function Orb() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" overflow="visible" aria-hidden="true">
      <defs>
        <radialGradient id="load-orb">
          <stop offset="0%" stopColor="#FFFBE6" />
          <stop offset="45%" stopColor="#FBE6A0" />
          <stop offset="100%" stopColor="#E0AE3E" />
        </radialGradient>
      </defs>
      <circle cx={50} cy={50} r={47} fill="url(#load-orb)" stroke="#0E0D12" strokeWidth={5} />
      <g fill="none" stroke="#B9822A" strokeWidth={5} strokeLinecap="round" opacity={0.75}>
        <path d="M50 50c0-9 12-10 15-1s-7 20-19 18-20-16-14-29" />
        <path d="M72 26c6 5 9 11 10 18" />
        <path d="M24 74c5 5 10 7 16 8" />
      </g>
      <circle className="load__orb-off" cx={50} cy={50} r={47} fill="#3A3845" />
    </svg>
  );
}

function PodBack() {
  return (
    <>
      <defs>
        <linearGradient id="load-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8fbf5a" />
          <stop offset="100%" stopColor="#3c5f2b" />
        </linearGradient>
      </defs>
      {/* ogonek */}
      <path d="M18 178C6 174 2 164 6 156c3-6 11-5 10 1" fill="none" stroke="#0e0d12" strokeWidth={7} strokeLinecap="round" />
      <path d="M18 178C6 174 2 164 6 156c3-6 11-5 10 1" fill="none" stroke="#6f9a47" strokeWidth={3.4} strokeLinecap="round" />
      <path d={backPath(5)} fill="url(#load-back)" stroke="#0e0d12" strokeWidth={3} strokeLinejoin="round" />
      <path d={backPath(0)} fill="#2a4224" />
      <path d={backPath(0)} fill="none" stroke="#1d2f1a" strokeWidth={2} />
    </>
  );
}

function PodFront({ shell }: { shell: React.Ref<SVGPathElement> }) {
  return (
    <>
      <defs>
        <radialGradient id="load-bean" cx="38%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#c7e39a" />
          <stop offset="50%" stopColor="#8fbf5a" />
          <stop offset="100%" stopColor="#4f7a34" />
        </radialGradient>
        <linearGradient id="load-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a3cf6c" />
          <stop offset="45%" stopColor="#6f9a47" />
          <stop offset="100%" stopColor="#3c5f2b" />
        </linearGradient>
      </defs>
      <path ref={shell} d={frontPath(0.34)} fill="url(#load-front)" stroke="#0e0d12" strokeWidth={3} strokeLinejoin="round" />
      <path d={bottomPath(0.62)} fill="none" stroke="#c7e39a" strokeWidth={2} strokeLinecap="round" opacity={0.35} />
      {/* szypułka */}
      <path d="M10 180c8-13 20-16 30-13-6 4-8 7-9 11 5 1 10 4 12 9-13 5-27 3-33-7Z" fill="#4f7a34" stroke="#0e0d12" strokeWidth={2.6} strokeLinejoin="round" />
    </>
  );
}

/** Bardzo ciemne łodygi grochu w tle (nieruchome). */
function Stalks() {
  return (
    <svg className="load__stalks" viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="none" stroke="#171620" strokeLinecap="round">
        <path d="M42 820C20 620 92 470 52 250S84 70 66-20" strokeWidth={16} />
        <path d="M352 820c30-170-38-320 2-520s-30-230-6-330" strokeWidth={18} />
        <path d="M138 820c-14-150 30-260 6-400" strokeWidth={9} />
        <path d="M268 820c16-120-22-200 0-330" strokeWidth={8} />
        <path d="M144 420c-4-30 22-44 34-28s-6 30-16 20M268 490c4-34-24-46-36-28s8 30 18 18" strokeWidth={5} />
      </g>
      <g fill="#171620">
        <path d="M58 300c40-44 92-40 112-22-26 40-74 50-112 22ZM46 470C4 430-34 446-50 466c26 34 64 36 96 4ZM66 600c34-40 80-38 100-18-24 36-66 44-100 18Z" />
        <path d="M352 260c-42-40-92-32-110-14 28 38 74 44 110 14ZM344 440c38-44 78-34 96-12-26 36-64 40-96 12ZM362 620c-36-40-80-34-98-16 24 36 66 42 98 16Z" />
        <path d="M60 110c18 34 20 92 4 124-18-30-20-90-4-124ZM346 90c-20 36-22 96-2 130 18-34 20-96 2-130Z" />
      </g>
    </svg>
  );
}
