import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { glowSprite } from './glowSprite';

export interface BurstOptions {
  count?: number;
  /** kolor rdzenia i poświaty, np. '#F2D16B' */
  color?: string;
  speed?: number;
  /** czas życia w ms */
  life?: number;
  /** promień rozrzutu startowego */
  spread?: number;
}

export interface ParticleLayerHandle {
  /** Rozsypuje świetliki w punkcie (współrzędne względem warstwy). */
  burst: (x: number, y: number, opts?: BurstOptions) => void;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  born: number;
  life: number;
  sprite: HTMLCanvasElement;
}

/**
 * Canvas z cząsteczkami-świetlikami do feedbacku w minigrach i nagrodach.
 * rAF działa tylko, gdy są żywe cząsteczki.
 */
export const ParticleLayer = forwardRef<ParticleLayerHandle>(function ParticleLayer(_, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const raf = useRef(0);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const loop = (now: number) => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
    ctx.globalCompositeOperation = 'lighter';
    parts.current = parts.current.filter((p) => now - p.born < p.life);
    for (const p of parts.current) {
      const t = (now - p.born) / p.life;
      p.vx *= 0.96;
      p.vy = p.vy * 0.96 - 0.03; // świetliki lekko unoszą się w górę
      p.x += p.vx;
      p.y += p.vy;
      const a = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      ctx.globalAlpha = a;
      ctx.drawImage(p.sprite, p.x - p.r * 5, p.y - p.r * 5, p.r * 10, p.r * 10);
    }
    ctx.globalAlpha = 1;
    raf.current = parts.current.length ? requestAnimationFrame(loop) : 0;
  };

  useImperativeHandle(ref, () => ({
    burst(x, y, { count = 14, color = '#F2D16B', speed = 3.2, life = 900, spread = 8 } = {}) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) count = Math.min(count, 4);
      const now = performance.now();
      const sprite = glowSprite(color);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.8);
        parts.current.push({
          x: x + Math.cos(a) * spread * Math.random(),
          y: y + Math.sin(a) * spread * Math.random(),
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 1.2 + Math.random() * 1.6,
          born: now,
          life: life * (0.7 + Math.random() * 0.6),
          sprite,
        });
      }
      if (!raf.current) raf.current = requestAnimationFrame(loop);
    },
  }));

  return <canvas ref={canvas} className="particle-layer" aria-hidden="true" />;
});
