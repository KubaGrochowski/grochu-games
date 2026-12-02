import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../lib/motion';
import { glowSprite } from '../fx/glowSprite';

/** Świetliki płyną powoli — 30 klatek na sekundę w zupełności wystarcza. */
const FRAME_MS = 1000 / 30;

interface Fly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  speed: number;
}

/**
 * Unoszące się świetliki na canvasie: gotowa kropka światła kopiowana w ok. 30 kl./s,
 * bez podwójnej rozdzielczości (i tak są rozmyte), pauza gdy karta jest ukryta.
 */
export function Fireflies({ count = 18 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    const sprite = glowSprite('#f2d16b');
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w;
      canvas.height = h;
    };
    resize();
    window.addEventListener('resize', resize);

    const flies: Fly[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: h * 0.25 + Math.random() * h * 0.75,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.2,
      r: 1.2 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 1.2,
    }));

    let raf = 0;
    let last = 0;

    const draw = (now: number) => {
      if (!reduced) raf = requestAnimationFrame(draw);
      if (now - last < FRAME_MS - 4) return;
      const dt = Math.min(48, now - last) / 16.67;
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const f of flies) {
        if (!reduced) {
          f.phase += 0.02 * f.speed * dt;
          f.vx += (Math.random() - 0.5) * 0.02 * dt;
          f.vy += (Math.random() - 0.5) * 0.02 * dt;
          f.vx = Math.max(-0.4, Math.min(0.4, f.vx));
          f.vy = Math.max(-0.3, Math.min(0.3, f.vy));
          f.x += f.vx * dt;
          f.y += f.vy * dt - 0.05 * dt;
          if (f.x < -10) f.x = w + 10;
          if (f.x > w + 10) f.x = -10;
          if (f.y < h * 0.15) f.vy += 0.02;
          if (f.y > h + 10) f.y = h * 0.4;
        }
        const a = 0.35 + 0.65 * Math.max(0, Math.sin(f.phase));
        ctx.globalAlpha = a;
        ctx.drawImage(sprite, f.x - f.r * 6, f.y - f.r * 6, f.r * 12, f.r * 12);
      }
    };

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [count, reduced]);

  return <canvas ref={ref} className="world__fireflies" aria-hidden="true" />;
}
