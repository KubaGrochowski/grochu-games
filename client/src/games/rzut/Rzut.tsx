import { useRef, useState } from 'react';
import {
  GAMES,
  RZUT,
  STEPS_PER_SEC,
  advanceRzut,
  newRzut,
  pullVelocity,
  rzutPath,
  rzutScore,
  shootRzut,
  windLevel,
  type RzutState,
  type RzutTarget,
} from '@grochu/shared';
import type { MiniGameProps } from '../types';
import { GameShell, useFinishOnce, useGameClock, type ShellHandle } from '../kit/GameShell';
import { Air, drawGrass, drawNight, placePea, stepClock, useScene, type Frame } from '../kit/scene';
import { glowSprite } from '../../fx/glowSprite';
import { Pea, type PeaEmote } from '../../pea/Pea';
import { useAuth } from '../../auth/useAuth';
import { sfx } from '../../lib/sfx';
import './rzut.css';

const DUR = GAMES.rzut.durationMs;
/** Widoczny kawałek świata: od procy w lewo i cała szerokość. */
const VIEW_LEFT = 72;
const VIEW_W = 392;
/** Odstęp między kolejnymi procami (tyle przejeżdża kamera). */
const GAP = 560;
/** Groszek w jednostkach świata (średnica rysunku) i wysokość środka ciała nad stopami. */
const PEA = 46;
const PEA_FEET = 20;
/** Jak daleko widać groszka odciągniętego w procy (ułamek naciągnięcia). */
const STRETCH = 0.45;

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp = (u: number) => Math.max(0, Math.min(1, u));

/**
 * Rzut do Strąka: odciągnij groszka palcem (w dowolnym miejscu ekranu), puść i traf do strąka; 5 rzutów.
 * Cała fizyka w `shared/src/rzut.ts` (stały krok), tu tylko rysowanie i dotyk.
 */
export function Rzut({ seed, startAt, onFinish }: MiniGameProps) {
  const { look } = useAuth();
  const shell = useRef<ShellHandle>(null);
  const finish = useFinishOnce('rzut', onFinish);
  const [sim] = useState<RzutState>(() => newRzut(seed));
  const [steps] = useState(() => stepClock(startAt));
  const [air] = useState(() => new Air());
  const [emote, setEmote] = useState<PeaEmote>('calm');
  /** Do paska: numer rzutu i suma. */
  const [view, setView] = useState({ n: 0, score: 0, over: false });
  const [pop, setPop] = useState<{ id: number; text: string; x: number; y: number; kind: string } | null>(null);
  const pea = useRef<HTMLDivElement>(null);
  const scale = useRef(1);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; dy: number; path: { x: number; y: number }[] } | null>(null);
  const trail = useRef<{ x: number; y: number; t: number }[]>([]);
  /** Ile rzutów już pokazaliśmy (dźwięk, napis) i skąd wystrzelił ostatni. */
  const shown = useRef(0);
  const from = useRef({ x: 0, y: 0 });
  const lastCam = useRef(0);
  const creaked = useRef(0);

  const stage = useGameClock(startAt, DUR, () => {
    advanceRzut(sim, RZUT.steps);
    const score = rzutScore(sim);
    setEmote(score >= 5 ? 'happy' : 'sad');
    finish(score);
  });

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = (e.clientX - d.x) / scale.current;
    d.dy = (e.clientY - d.y) / scale.current;
    const len = pullVelocity(d.dx, d.dy).len;
    d.path = len >= RZUT.minPull && sim.phase === 'aim' ? rzutPath(sim.targets[sim.n], d.dx, d.dy) : [];
    const notch = Math.floor(len / 30);
    if (notch > creaked.current && sim.phase === 'aim') sfx.play('creak');
    creaked.current = notch;
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    move(e);
    drag.current = null;
    if (stage !== 'run') return;
    advanceRzut(sim, Math.floor(steps())); // najpierw fizyka do chwili puszczenia
    const p = pullVelocity(d.dx, d.dy);
    if (!shootRzut(sim, d.dx, d.dy)) return;
    from.current = { x: p.px * STRETCH, y: p.py * STRETCH };
    trail.current = [];
    sfx.play('whoosh');
  };

  const canvas = useScene((f) => {
    const { ctx, w, h, now } = f;
    const at = Math.min(steps(), RZUT.steps);
    advanceRzut(sim, Math.floor(at));
    const frac = sim.phase === 'fly' ? Math.min(1, at - sim.step) / STEPS_PER_SEC : 0;
    const age = (at - sim.since) / STEPS_PER_SEC;

    const k = Math.min(w / VIEW_W, h / 430);
    scale.current = k;
    const left = VIEW_LEFT * k + (w - VIEW_W * k) / 2;
    const ground = h * 0.8;

    // przejazd do następnego strąka w drugiej połowie przerwy
    const last = sim.points.length >= RZUT.throws;
    const ride = sim.phase === 'rest' && !last ? ease(clamp((age / (RZUT.restSteps / STEPS_PER_SEC) - 0.5) * 2)) : 0;
    const cam = (sim.n + ride) * GAP * k;
    const X = (n: number, x: number) => left + (n * GAP + x) * k - cam;
    const Y = (y: number) => ground + y * k;

    const target = sim.targets[Math.min(sim.targets.length - 1, sim.n + (ride > 0.5 ? 1 : 0))];
    const wind = target.wind / RZUT.maxWind;
    drawNight(f, ground);
    air.draw(f, wind, cam - lastCam.current);
    lastCam.current = cam;
    drawGrass(f, ground, wind, cam);

    // ── naciągnięcie ──
    const d = sim.phase === 'aim' && stage === 'run' ? drag.current : null;
    const pull = d ? pullVelocity(d.dx, d.dy) : null;
    const pulled = !!pull && pull.len >= 4;

    // pozycja groszka (środek ciała), w świecie rzutu `n`
    let n = sim.n;
    let x = 0;
    let y: number = RZUT.slingY;
    let rot = 0;
    let size = 1;
    let opacity = 1;
    let inSling = sim.phase === 'aim';
    let closed = 0;
    if (sim.phase === 'aim' && pull) {
      x = pull.px * STRETCH;
      y += pull.py * STRETCH;
      rot = pulled ? Math.atan2(-pull.py, -pull.px) * 0.35 : 0;
    } else if (sim.phase === 'fly') {
      // pierwsze chwile: dogania tor lotu z miejsca odciągnięcia
      const catchUp = 1 - clamp(age / 0.09);
      x = sim.x + sim.vx * frac + from.current.x * catchUp;
      y = sim.y + sim.vy * frac + from.current.y * catchUp;
      rot = age * 9 * (sim.vx < 0 ? -1 : 1);
      trail.current.push({ x, y, t: now });
    } else if (sim.phase === 'rest' || sim.phase === 'over') {
      const dist = sim.targets[sim.n].dist;
      if (ride > 0) {
        // nowy groszek wskakuje do następnej procy
        n = sim.n + 1;
        x = -70 * (1 - ride);
        y = RZUT.slingY - Math.sin(ride * Math.PI) * 46;
        rot = (ride - 1) * 4;
        inSling = ride > 0.97;
        closed = sim.end === 'inner' ? 1 : 0;
      } else if (sim.end === 'inner') {
        const u = clamp(age / 0.22);
        x = sim.x + (dist - sim.x) * u;
        y = sim.y + u * 16;
        size = 1 - u * 0.45;
        opacity = u < 1 ? 1 : 0;
        closed = ease(clamp((age - 0.18) / 0.2));
      } else if (sim.end === 'edge') {
        // odbija się od brzegu i siada na strąku
        const u = clamp(age / 0.45);
        x = sim.x + (dist - sim.x) * 0.55 * u;
        y = RZUT.podY - PEA_FEET * 0.7 - Math.sin(u * Math.PI) * 26 + u * 4;
        rot = (1 - u) * 5;
      } else if (sim.end === 'ground') {
        x = sim.x;
        y = -PEA_FEET;
      } else if (sim.end === 'out') opacity = 0;
      else inSling = true;
    }
    if (sim.phase === 'over' && sim.end !== 'ground' && sim.end !== 'edge') opacity = sim.end === 'late' ? 1 : 0;

    for (const i of ride > 0 ? [sim.n, sim.n + 1] : [sim.n]) {
      const here = i === n;
      drawSling(f, X(i, 0), ground, k, here && inSling ? { x: X(n, x), y: Y(y) } : null, i === sim.n && pull ? pull.px / RZUT.maxPull : 0);
      drawPod(f, X(i, sim.targets[i].dist), ground, k, i === sim.n ? closed : 0);
      drawWind(f, X(i, sim.targets[i].dist), Y(-128), sim.targets[i]);
    }

    // smuga świetlików za groszkiem
    const glow = glowSprite('#F2D16B');
    trail.current = trail.current.filter((p) => now - p.t < 480);
    for (const p of trail.current) {
      const u = 1 - (now - p.t) / 480;
      ctx.globalAlpha = u * 0.7;
      const r = (3 + 8 * u) * k;
      ctx.drawImage(glow, X(sim.n, p.x) - r, Y(p.y) - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;

    // podgląd: tylko pierwsze 25% łuku
    if (d && pulled && d.path.length) {
      const end = d.path.length * 0.25;
      ctx.fillStyle = '#e8f5c8';
      for (let i = 1; i <= 6; i++) {
        const p = d.path[Math.floor((i / 6) * end)];
        if (!p) break;
        ctx.globalAlpha = 1 - i * 0.12;
        ctx.beginPath();
        ctx.arc(X(sim.n, p.x), Y(p.y), (4.6 - i * 0.4) * k, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // ile czasu na ten rzut
    if (sim.phase === 'aim' && stage === 'run') {
      const u = 1 - clamp((at - sim.since) / RZUT.aimSteps);
      ctx.strokeStyle = u < 0.35 ? '#c46a7a' : 'rgba(232, 245, 200, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(X(n, x), Y(y), 30 * k, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2);
      ctx.stroke();
    }

    // środek ciała w rysunku 100×120 to (50, 64) — tam jest też punkt obrotu i skalowania
    placePea(pea.current, X(n, x) - 50, Y(y) - 64, rot, (PEA * k * size) / 100, opacity);

    if (stage !== 'end') {
      const sad = sim.end === 'ground' || sim.end === 'out' || sim.end === 'late';
      setEmote(sim.phase === 'aim' ? (pulled ? 'angry' : 'calm') : sim.phase === 'fly' ? 'shocked' : ride > 0 ? 'calm' : sad ? 'sad' : 'happy');
    }

    // ── koniec rzutu: napis, dźwięk, licznik ──
    if (sim.points.length > shown.current) {
      shown.current = sim.points.length;
      const pts = sim.points[sim.points.length - 1];
      const dist = sim.targets[sim.n].dist;
      const px = clamp((pts ? X(sim.n, dist) : X(sim.n, sim.x)) / w) * w;
      const py = Y(pts ? RZUT.podY : -10);
      const r = shell.current?.rect();
      if (pts === 3) {
        if (r) shell.current?.good(r.left + px, r.top + py, { count: 42, speed: 5, life: 1300, sound: false });
        sfx.play('reveal');
      } else if (pts === 1) {
        if (r) shell.current?.good(r.left + px, r.top + py, { count: 12 });
      } else {
        if (r && sim.end === 'ground') shell.current?.good(r.left + px, r.top + py, { count: 10, color: '#8D8A99', speed: 2, life: 600, sound: false });
        shell.current?.bad();
      }
      setPop({
        id: shown.current,
        text: pts ? `+${pts}` : sim.end === 'late' ? 'Za późno!' : 'Pudło',
        x: Math.max(84, Math.min(w - 84, px)),
        y: Math.max(40, py - 60),
        kind: pts === 3 ? 'gold' : pts ? 'one' : 'miss',
      });
      drag.current = null;
    }
    const nn = Math.min(RZUT.throws, sim.points.length + (sim.phase === 'rest' || sim.phase === 'over' ? 0 : 1));
    const score = rzutScore(sim);
    const over = sim.phase === 'over';
    setView((v) => (v.n === nn && v.score === score && v.over === over ? v : { n: nn, score, over }));
  });

  return (
    <GameShell
      ref={shell}
      startAt={startAt}
      durationMs={DUR}
      stage={stage}
      score={view.score}
      scoreLabel="punkty"
      extra={
        <span className="gshell__extra num">
          rzut {Math.max(1, view.n)}/{RZUT.throws}
        </span>
      }
      className="rzut"
    >
      <div
        className="rzut__stage"
        onPointerDown={(e) => {
          e.preventDefault();
          if (drag.current || stage !== 'run') return;
          e.currentTarget.setPointerCapture(e.pointerId);
          creaked.current = 0;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, path: [] };
        }}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => (drag.current = null)}
        role="application"
        aria-label="Przeciągnij do tyłu, wyceluj i puść"
      >
        <canvas ref={canvas} className="rzut__canvas" />
        <div ref={pea} className="rzut__pea">
          <Pea size={100} look={look} emote={emote} idle={false} blink={false} />
        </div>
        {pop && (
          <span key={pop.id} className={`rzut__pop rzut__pop--${pop.kind} t-display needs-motion`} style={{ left: pop.x, top: pop.y }}>
            {pop.text}
          </span>
        )}
        {view.over && stage === 'run' && (
          <p className="rzut__msg t-display t-on-dark" role="status">
            {view.score}/15
            <small>Wszystkie rzuty za Tobą — czekaj na koniec czasu</small>
          </p>
        )}
        {(stage === 'pre' || (view.n <= 1 && view.score === 0 && !pop)) && <p className="rzut__hint t-display t-on-dark">Odciągnij palcem w lewo i w dół</p>}
      </div>
    </GameShell>
  );
}

/** Proca: dwa źdźbła i elastyczny pęd grochu. */
function drawSling({ ctx }: Frame, x: number, ground: number, k: number, pea: { x: number; y: number } | null, lean: number) {
  const tips = [-17, 17].map((dx) => ({ x: x + (dx + lean * 7) * k, y: ground - 82 * k }));
  ctx.lineCap = 'round';
  const band = (tip: { x: number; y: number }) => {
    ctx.strokeStyle = '#0e0d12';
    ctx.lineWidth = 6 * k;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    if (pea) ctx.lineTo(pea.x, pea.y + 5 * k);
    else ctx.quadraticCurveTo(x, ground - 58 * k, x, ground - 64 * k);
    ctx.stroke();
    ctx.strokeStyle = '#a3cf6c';
    ctx.lineWidth = 3 * k;
    ctx.stroke();
  };
  tips.forEach(band);
  for (const [i, tip] of tips.entries()) {
    for (const [color, width] of [
      ['#0e0d12', 10],
      [i ? '#6f9a47' : '#4f7a34', 6],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * k;
      ctx.beginPath();
      ctx.moveTo(x + (i ? 5 : -5) * k, ground + 6 * k);
      ctx.quadraticCurveTo(x + (i ? 20 : -20) * k, ground - 34 * k, tip.x, tip.y);
      ctx.stroke();
    }
  }
}

/** Otwarty strąk na kamyku; `closed` 0…1 = zamyka się po trafieniu w środek. */
function drawPod({ ctx, now }: Frame, x: number, ground: number, k: number, closed: number) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0e0d12';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#4a4958';
  ctx.beginPath();
  ctx.ellipse(0, 0, 40, 13, 0, 0, 7);
  ctx.fill();
  ctx.stroke();

  const top = RZUT.podY - 2;
  const out = RZUT.podOuter + 3;
  // światło ze środka
  const r = 62 + Math.sin(now / 500) * 4;
  ctx.globalAlpha = 0.5 * (1 - closed * 0.6);
  ctx.drawImage(glowSprite('#E8F5C8'), -r, top - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  // tylna ścianka z wnętrzem
  ctx.fillStyle = '#35512b';
  ctx.beginPath();
  ctx.ellipse(0, top, out, 10, 0, 0, 7);
  ctx.fill();
  ctx.stroke();
  // środek = 3 pkt
  ctx.fillStyle = '#f2d16b';
  ctx.beginPath();
  ctx.ellipse(0, top + 1, RZUT.podInner, 6, 0, 0, 7);
  ctx.fill();
  // przednia ścianka
  const g = ctx.createLinearGradient(0, top, 0, 0);
  g.addColorStop(0, '#a3cf6c');
  g.addColorStop(1, '#4f7a34');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-out - 7, top - 5);
  ctx.quadraticCurveTo(-out, top + 6, -out * 0.7, top + 8);
  ctx.quadraticCurveTo(0, top + 14, out * 0.7, top + 8);
  ctx.quadraticCurveTo(out, top + 6, out + 7, top - 5);
  ctx.bezierCurveTo(out * 0.8, 3, -out * 0.8, 3, -out - 7, top - 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (closed > 0) {
    ctx.beginPath();
    ctx.moveTo(-out - 7, top - 5);
    ctx.bezierCurveTo(-out * 0.7, top - 34 * closed, out * 0.7, top - 34 * closed, out + 7, top - 5);
    ctx.quadraticCurveTo(0, top + 16, -out - 7, top - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Strzałka wiatru i jego siła (0–10) nad strąkiem. */
function drawWind({ ctx, now }: Frame, x: number, y: number, t: RzutTarget) {
  const power = windLevel(t.wind);
  ctx.save();
  ctx.translate(x, y);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = ctx.lineCap = 'round';
  const text = (s: string, size: number, dy: number) => {
    ctx.font = `800 ${size}px "Baloo 2", sans-serif`;
    ctx.strokeStyle = '#0e0d12';
    ctx.lineWidth = 5;
    ctx.strokeText(s, 0, dy);
    ctx.fillStyle = '#fffdf2';
    ctx.fillText(s, 0, dy);
  };
  if (!power) text('bez wiatru', 15, 0);
  else {
    text(String(power), 22, -14);
    const dir = Math.sign(t.wind);
    const len = 12 + power * 2.2;
    const push = Math.sin(now / 220) * 2 * dir;
    ctx.beginPath();
    ctx.moveTo(-dir * len + push, 8);
    ctx.lineTo(dir * len + push, 8);
    ctx.moveTo(dir * (len - 8) + push, 1);
    ctx.lineTo(dir * len + push, 8);
    ctx.lineTo(dir * (len - 8) + push, 15);
    ctx.strokeStyle = '#0e0d12';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#9fc3e6';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.restore();
}
