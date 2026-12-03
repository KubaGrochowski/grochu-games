import { glowSprite } from '../../fx/glowSprite';

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  age: number;
}

/** Miękkie światło bez białego środka (rzuca je kula na groszka i strąk). */
function lamp() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(242, 209, 107, 0.6)');
  g.addColorStop(0.35, 'rgba(242, 190, 90, 0.26)');
  g.addColorStop(1, 'rgba(242, 180, 80, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

/** Świetliki ekranu ładowania: jeden canvas na cały ekran, współrzędne sceny przeliczane na piksele. */
export class LoadingFx {
  private ctx: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  private flies: { x: number; y: number; p: number; s: number }[];
  private w = 0;
  private h = 0;
  private ox = 0;
  private oy = 0;
  private light = lamp();
  private glow = glowSprite('#F2D16B');
  private bright = 0;
  private lit = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    private scene: HTMLElement,
    private k: number,
    private still: boolean,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.flies = Array.from({ length: 11 }, () => ({ x: Math.random(), y: 0.08 + Math.random() * 0.86, p: Math.random() * 7, s: 0.6 + Math.random() * 0.7 }));
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private resize = () => {
    // miękkie światło nie potrzebuje pełnej rozdzielczości ekranu
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = this.scene.getBoundingClientRect();
    this.ox = r.left;
    this.oy = r.top;
  };

  destroy() {
    window.removeEventListener('resize', this.resize);
  }

  spark(x: number, y: number, n: number) {
    if (this.still) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7;
      const v = n > 1 ? 20 + Math.random() * 40 : 6;
      this.bits.push({ x, y, vx: Math.cos(a) * v - (n > 1 ? 0 : 8), vy: Math.sin(a) * v - 14, r: 3 + Math.random() * 3, life: 0.5 + Math.random() * 0.6, age: 0 });
    }
  }

  burst(x: number, y: number) {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 7;
      const v = 40 + Math.random() * 190;
      this.bits.push({ x, y, vx: Math.cos(a) * v - 70, vy: Math.sin(a) * v - 60, r: 4 + Math.random() * 6, life: 0.7 + Math.random() * 0.9, age: 0 });
    }
    this.bright = 1;
  }

  flash() {
    this.bright = 1;
  }

  draw(now: number, dt: number, orb: { x: number; y: number } | null) {
    const { ctx, k } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'lighter';
    const dot = (x: number, y: number, r: number, a: number, img = this.glow) => {
      if (a <= 0.01) return;
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    };

    if (!this.still)
      for (const b of this.flies) {
        const t = (now / 1000) * b.s;
        dot(b.x * this.w + Math.sin(t * 0.5 + b.p) * 26, b.y * this.h + Math.cos(t * 0.37 + b.p * 2) * 20, 7, 0.25 + 0.4 * Math.sin(t * 1.3 + b.p));
      }

    // kula zapala się i gaśnie miękko
    this.lit += ((orb ? 1 : 0) - this.lit) * Math.min(1, dt * 6);
    if (orb) {
      const pulse = this.still ? 1 : 1 + Math.sin(now / 320) * 0.05;
      dot(this.ox + orb.x * k, this.oy + orb.y * k, 125 * k * pulse, this.lit * 0.85, this.light);
    }

    this.bits = this.bits.filter((b) => (b.age += dt) < b.life);
    for (const b of this.bits) {
      const drag = Math.exp(-2.2 * dt);
      b.vx *= drag;
      b.vy = b.vy * drag - 5 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const u = 1 - b.age / b.life;
      dot(this.ox + b.x * k, this.oy + b.y * k, b.r * (0.5 + u) * k, u);
    }

    if (this.bright > 0.01) {
      dot(this.ox + 180 * k, this.oy + 165 * k, 260 * k, this.bright * 0.9, this.light);
      this.bright *= Math.exp(-4 * dt);
    }
    ctx.globalAlpha = 1;
  }
}
