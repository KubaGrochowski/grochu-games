import { useEffect, useRef, useState } from 'react';
import {
  BALANS,
  GAMES,
  STEPS_PER_SEC,
  advanceBalans,
  balansScore,
  balansWind,
  formatScore,
  newBalans,
  pressBalans,
  releaseBalans,
  type BalansState,
  type Side,
} from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Air, drawGrass, drawNight, placePea, stepClock, useScene, type Frame } from '../kit/scene';
import { glowSprite } from '../../fx/glowSprite';
import { Pea, type PeaEmote } from '../../pea/Pea';
import { useAuth } from '../../auth/useAuth';
import { sfx } from '../../lib/sfx';
import './balans.css';

const DUR = GAMES.balans.durationMs;
const PEA = 66;
/** Stopy groszka w jego rysunku (ułamek wysokości). */
const FEET = 0.905;
/** Od tego miejsca groszek panikuje. */
const DANGER = 0.6;

/**
 * Balans na Liściu: liść kołysze się na wietrze, groszek zsuwa się w stronę przechyłu; tap = pchnięcie w tę stronę.
 * Cała fizyka w `shared/src/balans.ts` (stały krok), tu tylko rysowanie i dotyk.
 * Kto spadnie, czeka do końca paska — jak w każdej minigrze wynik idzie równo z końcem czasu.
 */
export function Balans({ seed, startAt, onFinish }: MiniGameProps) {
  const { look } = useAuth();
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('balans', onFinish);
  const [sim] = useState<BalansState>(() => newBalans(seed));
  const [steps] = useState(() => stepClock(startAt));
  const [air] = useState(() => new Air());
  const [emote, setEmote] = useState<PeaEmote>('calm');
  const [fell, setFell] = useState(false);
  const pea = useRef<HTMLDivElement>(null);
  const secs = useRef<HTMLSpanElement>(null);
  const waves = useRef<{ side: Side; t0: number }[]>([]);
  const pointers = useRef(new Map<number | string, Side>());
  const fall = useRef({ t0: 0, landed: false });
  const lastCreak = useRef(0);

  const stage = useGameClock(startAt, DUR, () => {
    advanceBalans(sim, BALANS.steps);
    if (sim.fellAt == null) {
      setEmote('happy');
      const r = shell.current?.rect();
      if (r) for (let i = 0; i < 5; i++) shell.current?.good(r.left + r.width * (0.2 + i * 0.15), r.top + r.height * 0.5, { count: 14, speed: 4.5, life: 1400, sound: i === 0 });
    }
    finish(balansScore(sim));
  });

  const press = (id: number | string, side: Side) => {
    if (stage !== 'run' || sim.fellAt != null) return;
    advanceBalans(sim, Math.floor(steps())); // najpierw fizyka do chwili dotknięcia
    pressBalans(sim, side);
    pointers.current.set(id, side);
    waves.current.push({ side, t0: performance.now() });
    sfx.play('clack');
  };
  const release = (id: number | string) => {
    if (!pointers.current.delete(id)) return;
    advanceBalans(sim, Math.floor(steps()));
    const rest = [...pointers.current.values()];
    if (rest.length) sim.hold = rest[rest.length - 1];
    else releaseBalans(sim);
  };

  const keys = useRef({ press, release });
  keys.current = { press, release };
  useEffect(() => {
    const sideOf = (e: KeyboardEvent): Side | null => (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : null);
    const down = (e: KeyboardEvent) => {
      const s = sideOf(e);
      if (s && !e.repeat) keys.current.press(e.key, s);
    };
    const up = (e: KeyboardEvent) => sideOf(e) && keys.current.release(e.key);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const canvas = useScene((f) => {
    const { ctx, w, h, now } = f;
    const at = Math.min(steps(), BALANS.steps);
    advanceBalans(sim, Math.floor(at));
    const t = at / STEPS_PER_SEC;
    // ułamek kroku: płynny ruch na ekranach szybszych i wolniejszych niż 120 Hz
    const rest = sim.fellAt == null && sim.step < BALANS.steps ? Math.min(1, at - sim.step) / STEPS_PER_SEC : 0;
    const a = sim.a + sim.w * rest;
    const x = sim.x + sim.v * rest;
    const wind = Math.max(-1, Math.min(1, balansWind(sim.plan, t) / 2.2));
    const L = Math.min(w * 0.42, 230);
    const cx = w / 2;
    const cy = h * 0.56;
    const ground = h * 0.88;

    drawNight(f, ground);
    air.draw(f, wind);

    // łodyga
    ctx.lineCap = 'round';
    for (const [color, width] of [
      ['#0e0d12', 15],
      ['#4f7a34', 10],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(cx - wind * 10, ground + 16);
      ctx.quadraticCurveTo(cx + wind * 14, (cy + ground) / 2, cx, cy + 6);
      ctx.stroke();
    }

    drawLeaf(f, cx, cy, a, L);
    for (const m of sim.plan.moths) drawMoth(f, t - m.at, m.side, cx, cy, a, L);
    drawGrass(f, ground, wind);

    // fala światła po stronie tapnięcia
    const wave = glowSprite('#8FA9C6');
    waves.current = waves.current.filter((s) => now - s.t0 < 420);
    for (const s of waves.current) {
      const u = (now - s.t0) / 420;
      const r = w * (0.25 + u * 0.45);
      ctx.globalAlpha = (1 - u) * 0.4;
      ctx.drawImage(wave, (s.side < 0 ? 0 : w) - r, cy - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;

    // groszek
    const px = cx + Math.cos(a) * x * L - Math.sin(a) * -bulge(x, L);
    const py = cy + Math.sin(a) * x * L - Math.cos(a) * bulge(x, L);
    if (sim.fellAt == null) {
      const panic = Math.abs(x) > DANGER;
      const wobble = panic ? Math.sin(now / 45) * 0.12 : 0;
      placePea(pea.current, px - PEA / 2, py - PEA * 1.2 * FEET, a * 0.5 - sim.v * 0.22 + wobble);
      if (stage === 'run') {
        setEmote(panic ? 'shocked' : 'calm'); // ta sama wartość = React nic nie robi
        if (panic && now - lastCreak.current > 800) {
          lastCreak.current = now;
          sfx.play('creak');
        }
      }
    } else {
      const fl = fall.current;
      if (!fl.t0) {
        fl.t0 = now;
        setEmote('shocked');
        setFell(true);
        sfx.play('whistle');
      }
      const s = (now - fl.t0) / 1000;
      const dir = sim.x > 0 ? 1 : -1;
      const y = py + 420 * s * s;
      const gone = y > ground + 30;
      placePea(pea.current, px + dir * s * 70 - PEA / 2, Math.min(y, ground + 30) - PEA * 1.2 * FEET, dir * s * 5, 1, gone ? 0 : 1);
      if (gone && !fl.landed) {
        fl.landed = true;
        const r = shell.current?.rect();
        if (r) shell.current?.good(r.left + Math.max(20, Math.min(w - 20, px + dir * s * 70)), r.top + ground, { count: 10, color: '#9FC3E6', sound: false });
        shell.current?.bad();
      }
    }
    const tendril = pea.current?.querySelector<SVGGElement>('[data-part=tendril]');
    if (tendril) tendril.style.transform = `rotate(${Math.round(wind * 24 + Math.sin(now / 300) * 4)}deg)`;

    if (secs.current) secs.current.textContent = ((sim.fellAt ?? sim.step) / STEPS_PER_SEC).toFixed(1).replace('.', ',');
  });

  return (
    <GameShell ref={shell} startAt={startAt} durationMs={DUR} stage={stage} score={<span ref={secs}>0,0</span>} scoreLabel="sekund" className="balans">
      <div
        className="balans__stage"
        onPointerDown={(e) => {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          press(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1);
        }}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onPointerLeave={(e) => release(e.pointerId)}
        role="application"
        aria-label="Tapuj lewą albo prawą stronę"
      >
        <canvas ref={canvas} className="balans__canvas" />
        <div ref={pea} className="balans__pea">
          <Pea size={PEA} look={look} emote={emote} idle={false} blink={false} />
        </div>
        {fell && (
          <p className="balans__msg t-display t-on-dark" role="status">
            {formatScore('balans', balansScore(sim))}
            <small>Groszek spadł — czekaj na koniec czasu</small>
          </p>
        )}
        {stage === 'pre' && (
          <>
            <span className="balans__side balans__side--l t-display t-on-dark">◀ TAP</span>
            <span className="balans__side balans__side--r t-display t-on-dark">TAP ▶</span>
          </>
        )}
      </div>
    </GameShell>
  );
}

/** Liść jest lekko wypukły. */
const bulge = (x: number, L: number) => L * 0.06 * (1 - Math.min(1, x * x));

function drawLeaf({ ctx }: Frame, cx: number, cy: number, a: number, L: number) {
  const e = L * 1.1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(-e, 1);
  ctx.quadraticCurveTo(0, -L * 0.13, e, 1);
  ctx.bezierCurveTo(L * 0.6, L * 0.2, -L * 0.6, L * 0.2, -e, 1);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -L * 0.07, 0, L * 0.15);
  g.addColorStop(0, '#a3cf6c');
  g.addColorStop(0.35, '#6f9a47');
  g.addColorStop(1, '#34522a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0e0d12';
  ctx.stroke();
  // żyłki
  ctx.strokeStyle = 'rgba(199, 227, 154, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-e * 0.94, 2);
  ctx.quadraticCurveTo(0, L * 0.02, e * 0.94, 2);
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    ctx.moveTo(i * L * 0.25, L * 0.012);
    ctx.lineTo(i * L * 0.25 + Math.sign(i) * L * 0.09, L * 0.07);
  }
  ctx.stroke();
  ctx.restore();
}

/** Ćma: nadlatuje (cień na liściu), siedzi na końcu, odlatuje. `u` = sekundy od lądowania. */
function drawMoth({ ctx, now }: Frame, u: number, side: Side, cx: number, cy: number, a: number, L: number) {
  if (u < -BALANS.mothWarn || u > BALANS.mothSit + 0.8) return;
  const sx = cx + Math.cos(a) * side * L * 0.97;
  const sy = cy + Math.sin(a) * side * L * 0.97 - 6;
  // 0 = na liściu, 1 = daleko
  const far = u < 0 ? -u / BALANS.mothWarn : Math.max(0, (u - BALANS.mothSit) / 0.8);
  if (u < 0) {
    ctx.save();
    ctx.translate(sx, sy + 6);
    ctx.rotate(a);
    ctx.globalAlpha = 0.5 * (1 - far);
    ctx.fillStyle = '#0e0d12';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 + 12 * (1 - far), 3.5, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  const x = sx + side * far * 70 + Math.sin(now / 90) * 9 * far;
  const y = sy - far * 190 + Math.cos(now / 70) * 8 * far;
  const flap = far > 0 ? Math.abs(Math.sin(now / 28)) : 0.75 + 0.2 * Math.sin(now / 260);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(1, (1 - far) * 3);
  ctx.strokeStyle = '#0e0d12';
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#d8cfc0';
    ctx.beginPath();
    ctx.ellipse(s * 9 * flap, -8, 10 * flap + 1, 9, s * 0.5, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8d7f9a';
    ctx.beginPath();
    ctx.arc(s * 10 * flap, -9, 2.6, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#6d6250';
  ctx.beginPath();
  ctx.ellipse(0, -5, 3.6, 8, 0, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
