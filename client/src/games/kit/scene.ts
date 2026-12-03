import { useEffect, useRef } from 'react';
import { STEPS_PER_SEC, mulberry32 } from '@grochu/shared';
import { glowSprite } from '../../fx/glowSprite';

/** Wspólne dla gier na canvasie (Balans, Rzut): pętla klatek, zegar fizyki i nocny ogródek. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** performance.now() */
  now: number;
  /** Sekundy od poprzedniej klatki (najwyżej 0,05) — tylko do ozdób, nigdy do fizyki. */
  dt: number;
}

/** Canvas na cały rodzic, rysowany co klatkę. */
export function useScene(draw: (f: Frame) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    let last = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      if (w && h) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        drawRef.current({ ctx, w, h, now, dt: Math.min(0.05, (now - last) / 1000) });
      }
      last = now;
      raf = requestAnimationFrame(loop);
    });
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/** Ile kroków fizyki (z ułamkiem) minęło od startu. performance.now nie skacze przy korekcie zegara telefonu. */
export function stepClock(startAt: number) {
  const zero = performance.now() + (startAt - Date.now());
  return () => Math.max(0, ((performance.now() - zero) * STEPS_PER_SEC) / 1000);
}

const backs = new Map<string, HTMLCanvasElement>();

/** Nieruchome tło (niebo, księżyc za mgłą, sylwetki pędów) — namalowane raz na rozmiar. */
export function drawNight({ ctx, w, h }: Frame, ground: number) {
  const key = `${w}x${h}x${Math.round(ground)}`;
  let c = backs.get(key);
  if (!c) {
    backs.clear();
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1c1b24');
    sky.addColorStop(0.6, '#262a38');
    sky.addColorStop(1, '#1a1c22');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const moon = g.createRadialGradient(w * 0.72, h * 0.2, 10, w * 0.72, h * 0.2, w * 0.5);
    moon.addColorStop(0, 'rgba(214, 222, 226, 0.55)');
    moon.addColorStop(0.16, 'rgba(190, 204, 214, 0.28)');
    moon.addColorStop(1, 'rgba(110, 143, 174, 0)');
    g.fillStyle = moon;
    g.fillRect(0, 0, w, h);
    const rng = mulberry32(7);
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const x = (i / 6) * w + (rng() - 0.5) * 40;
      const top = h * (0.05 + rng() * 0.35);
      g.strokeStyle = g.fillStyle = i % 2 ? 'rgba(20, 20, 28, 0.75)' : 'rgba(38, 40, 54, 0.8)';
      g.lineWidth = 5 + rng() * 7;
      g.beginPath();
      g.moveTo(x, ground + 20);
      g.quadraticCurveTo(x + (rng() - 0.5) * 60, (ground + top) / 2, x + (rng() - 0.5) * 50, top);
      g.stroke();
      for (let k = 0; k < 3; k++) {
        const y = top + (ground - top) * (0.15 + k * 0.27);
        g.beginPath();
        g.ellipse(x + (k % 2 ? 24 : -24), y, 26, 9, k % 2 ? -0.4 : 0.4, 0, 7);
        g.fill();
      }
    }
    const mist = g.createLinearGradient(0, ground - 120, 0, ground + 10);
    mist.addColorStop(0, 'rgba(110, 143, 174, 0)');
    mist.addColorStop(1, 'rgba(110, 143, 174, 0.2)');
    g.fillStyle = mist;
    g.fillRect(0, ground - 120, w, 130);
    backs.set(key, c);
  }
  ctx.drawImage(c, 0, 0, w, h);
}

/** Trawa; `wind` −1…1 pochyla źdźbła. */
export function drawGrass({ ctx, w, h, now }: Frame, ground: number, wind: number, shift = 0) {
  ctx.fillStyle = '#17201a';
  ctx.fillRect(0, ground, w, h - ground);
  for (const [color, gap, tall, par] of [
    ['#223226', 11, 26, 0.6],
    ['#2c4230', 15, 18, 1],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    const off = (((shift * par) % gap) + gap) % gap;
    const first = Math.floor((shift * par) / gap);
    for (let i = -2; i * gap < w + 30; i++) {
      const id = i + first;
      const x = i * gap - off;
      const t = tall * (0.7 + 0.3 * Math.sin(id * 12.9));
      const tip = wind * 20 + Math.sin(now / 420 + id * 0.7) * (2 + Math.abs(wind) * 4);
      ctx.moveTo(x - 4, ground + 2);
      ctx.quadraticCurveTo(x + tip * 0.3, ground - t * 0.6, x + tip, ground - t);
      ctx.quadraticCurveTo(x + tip * 0.3 + 3, ground - t * 0.5, x + 5, ground + 2);
    }
    ctx.fill();
  }
}

/** Drobinki, listki i świetliki niesione wiatrem. */
export class Air {
  private bits = Array.from({ length: 26 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random(), p: Math.random() * 7, kind: i % 4 }));
  draw({ ctx, w, h, now, dt }: Frame, wind: number, shift = 0) {
    const fly = glowSprite('#F2D16B');
    for (const b of this.bits) {
      const firefly = b.kind === 0;
      b.x += ((wind * (firefly ? 40 : 260) * b.s + Math.sin(now / 900 + b.p) * 8) * dt - shift * b.s) / w;
      b.y += (Math.sin(now / 700 + b.p * 2) * 10 + (b.kind === 1 ? 14 : 0)) * (dt / h);
      b.x = ((((b.x + 0.05) % 1.1) + 1.1) % 1.1) - 0.05;
      b.y = ((b.y % 1) + 1) % 1;
      const x = b.x * w;
      const y = b.y * h * 0.85;
      if (firefly) {
        ctx.globalAlpha = 0.45 + 0.4 * Math.sin(now / 500 + b.p);
        ctx.drawImage(fly, x - 9, y - 9, 18, 18);
      } else if (b.kind === 1) {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#5f7f45';
        ctx.beginPath();
        ctx.ellipse(x, y, 6.5 * b.s, 2.6 * b.s, now / 400 + b.p, 0, 7);
        ctx.fill();
      } else {
        // smużka — im mocniej wieje, tym dłuższa
        ctx.globalAlpha = 0.14 + Math.min(0.4, Math.abs(wind) * 0.45);
        ctx.strokeStyle = '#c9d6e2';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - wind * 42 * b.s - 1.5, y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Ruch groszka (komponent <Pea>) nad canvasem: bezpośrednio w stylu, bez re-renderów. */
export function placePea(el: HTMLElement | null, x: number, y: number, rot: number, scale = 1, opacity = 1) {
  if (!el) return;
  el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}rad) scale(${scale.toFixed(3)})`;
  el.style.opacity = String(opacity);
}
