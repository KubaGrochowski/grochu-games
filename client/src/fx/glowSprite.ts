const cache = new Map<string, HTMLCanvasElement>();
const SIZE = 64;

/** Miękka kropka światła narysowana raz; potem tylko kopiowana (gradient co klatkę jest drogi). */
export function glowSprite(color: string): HTMLCanvasElement {
  let c = cache.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const ctx = c.getContext('2d')!;
  const h = SIZE / 2;
  const glow = ctx.createRadialGradient(h, h, 0, h, h, h);
  glow.addColorStop(0, color);
  glow.addColorStop(0.3, color);
  glow.addColorStop(1, 'transparent');
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const core = ctx.createRadialGradient(h, h, 0, h, h, h * 0.35);
  core.addColorStop(0, 'rgba(255, 250, 230, 1)');
  core.addColorStop(1, 'rgba(255, 250, 230, 0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, SIZE, SIZE);
  cache.set(color, c);
  return c;
}
