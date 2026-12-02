import { useEffect, useRef, useState } from 'react';
import { Fireflies } from './Fireflies';
import { useReducedMotion } from '../lib/motion';
import { useWorldCalm } from './calm';

/** Przesunięcie warstw (px) przy skrajnym wychyleniu: [klasa, x, y]. */
const DEPTH: [string, number, number][] = [
  ['.world__layer--far', -6, -4],
  ['.world__layer--mid', -14, -8],
  ['.world__layer--front', -24, -12],
];
import './world.css';

/**
 * Tło świata gry — „Polana Pojedynków” w nocnym ogródku.
 * 3 warstwy parallaxy (myszka / przechylenie telefonu), snop księżycowego światła,
 * mgła przy ziemi, świetliki (canvas) i co jakiś czas spadający liść.
 * Duże warstwy SVG są nieruchome w środku: animacja czegokolwiek w nich przerysowuje cały ekran.
 * W trakcie gry (`calm`) tło zupełnie stoi.
 * Wszystko w SVG/CSS — do podmiany na grafiki AI w etapie 13 (te same 3 warstwy).
 */
export function GameBackground() {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const calm = useWorldCalm();

  useEffect(() => {
    const el = root.current;
    if (!el || reduced || calm) return;
    const layers = DEPTH.map(([sel, dx, dy]) => ({ node: el.querySelector<SVGElement>(sel), dx, dy }));
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;

    // pętla działa tylko, dopóki warstwy dojeżdżają do celu
    const aim = (nx: number, ny: number) => {
      if (Math.abs(nx - tx) + Math.abs(ny - ty) < 0.03) return; // drżenie ręki
      tx = nx;
      ty = ny;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      aim(Math.max(-1, Math.min(1, e.gamma / 25)), Math.max(-1, Math.min(1, (e.beta - 40) / 25)));
    };
    const tick = () => {
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      for (const l of layers) if (l.node) l.node.style.transform = `translate3d(${(x * l.dx).toFixed(2)}px, ${(y * l.dy).toFixed(2)}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.004 ? requestAnimationFrame(tick) : 0;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('deviceorientation', onTilt, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, [reduced, calm]);

  return (
    <div className={`world ${calm ? 'is-calm' : ''}`} ref={root} aria-hidden="true">
      <FarLayer />
      <div className="world__beam" />
      <MidLayer />
      {!calm && <Fireflies />}
      <FrontLayer />
      <div className="world__mist world__mist--a" />
      <div className="world__mist world__mist--b" />
      {!reduced && !calm && <FallingLeaves />}
      <div className="world__vignette" />
    </div>
  );
}

const VB = '0 0 400 800';

function FarLayer() {
  return (
    <svg className="world__layer world__layer--far" viewBox={VB} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#121119" />
          <stop offset="0.55" stopColor="#1C1B24" />
          <stop offset="1" stopColor="#262531" />
        </linearGradient>
        <radialGradient id="moonHalo">
          <stop offset="0" stopColor="#E8F5C8" stopOpacity="0.32" />
          <stop offset="0.45" stopColor="#6E8FAE" stopOpacity="0.12" />
          <stop offset="1" stopColor="#6E8FAE" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moon" cx="40%" cy="38%">
          <stop offset="0" stopColor="#F4F7E6" />
          <stop offset="1" stopColor="#C9D3C4" />
        </radialGradient>
      </defs>
      <rect width="400" height="800" fill="url(#sky)" />
      {[
        [40, 60], [90, 130], [150, 40], [300, 70], [350, 150], [260, 30], [30, 220], [370, 260], [120, 250],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 1.4 : 0.9} fill="#E9E6EE" opacity={0.5} />
      ))}
      <circle cx="210" cy="190" r="170" fill="url(#moonHalo)" />
      <circle cx="210" cy="190" r="62" fill="url(#moon)" opacity="0.92" />
      <circle cx="190" cy="175" r="9" fill="#B9C3B6" opacity="0.5" />
      <circle cx="228" cy="208" r="6" fill="#B9C3B6" opacity="0.45" />
      {/* mgła na księżycu */}
      <path d="M110 215c40-12 80-8 110-2s70 6 100-2v22c-40 8-80 4-110-2s-70-6-100 6Z" fill="#6E8FAE" opacity="0.18" />
      {/* odległe łodygi */}
      <g fill="none" stroke="#2A2935" strokeWidth="7" strokeLinecap="round">
        <path d="M70 800C60 640 90 520 75 360" />
        <path d="M130 800c8-140-10-240 8-380" />
        <path d="M285 800c-10-150 12-260-6-410" />
        <path d="M340 800c6-130-14-230 2-350" />
      </g>
      <g fill="#2A2935">
        <path d="M75 400c-30-10-48-32-50-58 28 4 46 24 50 58Z" />
        <path d="M138 470c26-14 50-14 70 0-22 14-46 14-70 0Z" />
        <path d="M280 430c-26-6-44-26-48-50 26 4 44 22 48 50Z" />
        <path d="M342 500c22-20 46-24 64-14-16 20-40 24-64 14Z" />
      </g>
    </svg>
  );
}

function Leaf({ d, fill = '#14131B' }: { d: string; fill?: string }) {
  return <path d={d} fill={fill} />;
}

function MidLayer() {
  return (
    <svg className="world__layer world__layer--mid" viewBox={VB} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="lanternGlow">
          <stop offset="0" stopColor="#F2D16B" stopOpacity="0.55" />
          <stop offset="1" stopColor="#F2D16B" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* lewa gigantyczna łodyga grochu */}
      <path d="M-10 800C30 650 10 520 40 380S30 160 70 60" fill="none" stroke="#14131B" strokeWidth="16" strokeLinecap="round" />
      <path d="M70 60c14-20 34-26 44-14-12 4-18 14-16 26" fill="none" stroke="#14131B" strokeWidth="5" strokeLinecap="round" />
      <Leaf d="M38 300c-40-14-70-50-62-100 40 10 62 50 62 100Z" />
      <Leaf d="M42 420c50-30 100-26 128 6-36 26-90 26-128-6Z" />
      <Leaf d="M28 560c-30-4-56-28-60-60 34 2 56 28 60 60Z" />
      <Leaf d="M52 180c34-28 76-30 102-8-30 24-70 28-102 8Z" />
      {/* prawa łodyga */}
      <path d="M410 800c-36-170-12-300-40-440s4-230-30-330" fill="none" stroke="#14131B" strokeWidth="16" strokeLinecap="round" />
      <path d="M340 30c-16-14-36-14-44 0 12 2 18 12 14 22" fill="none" stroke="#14131B" strokeWidth="5" strokeLinecap="round" />
      <Leaf d="M372 340c44-10 76-46 72-96-42 8-68 46-72 96Z" />
      <Leaf d="M368 470c-48-34-100-34-130-4 34 28 88 30 130 4Z" />
      <Leaf d="M362 200c-30-30-72-36-100-16 28 26 68 32 100 16Z" />
      <Leaf d="M382 600c30-6 54-32 56-64-34 4-54 32-56 64Z" />
      {/* zakręcone wąsy */}
      <path d="M170 426c10-16 30-18 34-4 3 10-8 16-14 10" fill="none" stroke="#14131B" strokeWidth="3" strokeLinecap="round" />
      <path d="M238 466c-12-14-32-14-34 0-2 10 10 14 15 8" fill="none" stroke="#14131B" strokeWidth="3" strokeLinecap="round" />
      {/* latarenki ze świetlikami */}
      <Lantern x={62} y={520} />
      <Lantern x={338} y={505} />
    </svg>
  );
}

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y + 12} r="46" fill="url(#lanternGlow)" opacity="0.85" />
      <path d={`M${x} ${y - 60}v44`} stroke="#14131B" strokeWidth="2.4" />
      <rect x={x - 11} y={y - 16} width="22" height="6" rx="2" fill="#14131B" />
      <path
        d={`M${x - 13} ${y - 10}h26c3 10 3 34 0 44h-26c-3-10-3-34 0-44Z`}
        fill="#F2D16B"
        fillOpacity="0.28"
        stroke="#14131B"
        strokeWidth="2.4"
      />
      <path d={`M${x - 4} ${y - 10}c-2 14-2 30 0 44M${x + 4} ${y - 10}c2 14 2 30 0 44`} stroke="#14131B" strokeWidth="1.2" opacity="0.6" fill="none" />
      <circle cx={x} cy={y + 12} r="4.5" fill="#FFF4C8" />
      <rect x={x - 9} y={y + 34} width="18" height="5" rx="2" fill="#14131B" />
    </g>
  );
}

function FrontLayer() {
  return (
    <svg className="world__layer world__layer--front" viewBox={VB} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="arenaLight" cx="50%" cy="40%">
          <stop offset="0" stopColor="#E8F5C8" stopOpacity="0.22" />
          <stop offset="1" stopColor="#E8F5C8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="shroomGlow">
          <stop offset="0" stopColor="#C7E39A" stopOpacity="0.55" />
          <stop offset="1" stopColor="#C7E39A" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* ziemia */}
      <path d="M-20 600c90-30 160-36 220-36s140 8 220 38v220H-20Z" fill="#15141C" />
      {/* arena z płaskich kamieni */}
      <ellipse cx="200" cy="640" rx="150" ry="40" fill="#22212B" stroke="#0E0D12" strokeWidth="3" />
      <g fill="#2B2A36" stroke="#0E0D12" strokeWidth="2.2">
        <path d="M80 640c6-14 30-20 52-16 10 10 6 24-10 28-20 4-38 0-42-12Z" />
        <path d="M140 618c12-10 40-12 58-6 6 10-2 20-22 22-20 2-36-4-36-16Z" />
        <path d="M206 616c14-8 42-8 58 2 2 10-10 18-30 18-18 0-30-8-28-20Z" />
        <path d="M268 630c14-6 36-4 50 8 0 12-14 18-32 16-14-2-22-12-18-24Z" />
        <path d="M120 662c14-10 44-12 64-4 4 12-8 20-30 22-22 0-36-6-34-18Z" />
        <path d="M196 660c16-8 48-8 66 2 2 12-12 20-34 20-20 0-34-8-32-22Z" />
      </g>
      <ellipse cx="200" cy="634" rx="120" ry="34" fill="url(#arenaLight)" />
      {/* kamyki */}
      <g fill="#1E1D26" stroke="#0E0D12" strokeWidth="2">
        <ellipse cx="30" cy="700" rx="22" ry="11" />
        <ellipse cx="372" cy="690" rx="18" ry="9" />
        <ellipse cx="350" cy="740" rx="12" ry="6" />
      </g>
      {/* świecące grzybki */}
      <Shroom x={46} y={688} s={1} />
      <Shroom x={64} y={696} s={0.7} />
      <Shroom x={356} y={680} s={0.9} />
      <Shroom x={336} y={694} s={0.6} />
      <Shroom x={110} y={730} s={0.55} />
      {/* trawa */}
      <g stroke="#0E0D12" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M10 720c4-20 2-34-4-44M18 722c2-18 8-30 16-36M160 720c0-12-4-20-10-26M168 720c2-10 6-16 12-20" />
        <path d="M250 724c-2-14 2-26 10-32M390 716c-4-18-2-32 6-42M380 720c-4-14-10-24-18-28" />
      </g>
      {/* korzenie */}
      <path d="M-10 760c40-10 70-6 96 10M410 770c-50-14-80-8-106 8" stroke="#0E0D12" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Shroom({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cx="0" cy="-12" r="26" fill="url(#shroomGlow)" opacity="0.85" />
      <path d="M-3 0c0-6 1-10 1-14h4c0 4 1 8 1 14Z" fill="#C9CFC0" stroke="#0E0D12" strokeWidth="1.6" />
      <path d="M-12-12c0-8 6-13 12-13s12 5 12 13Z" fill="#C7E39A" stroke="#0E0D12" strokeWidth="1.8" />
      <circle cx="-4" cy="-18" r="1.6" fill="#E8F5C8" />
      <circle cx="4" cy="-15" r="1.2" fill="#E8F5C8" />
    </g>
  );
}

/** Pojedynczy liść spadający przez ekran co kilka sekund. */
function FallingLeaves() {
  const [leaves, setLeaves] = useState<{ id: number; left: number; dur: number; flip: boolean }[]>([]);

  useEffect(() => {
    let n = 0;
    const spawn = () => {
      const id = n++;
      const dur = 9 + Math.random() * 5;
      setLeaves((l) => [...l.slice(-3), { id, left: 10 + Math.random() * 80, dur, flip: Math.random() > 0.5 }]);
      window.setTimeout(() => setLeaves((l) => l.filter((x) => x.id !== id)), dur * 1000);
    };
    const first = window.setTimeout(spawn, 1500);
    const iv = window.setInterval(spawn, 7000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(iv);
    };
  }, []);

  return (
    <>
      {leaves.map((l) => (
        <svg
          key={l.id}
          className="world__leaf"
          viewBox="0 0 24 24"
          style={{ left: `${l.left}%`, animationDuration: `${l.dur}s`, scale: l.flip ? '-1 1' : undefined }}
        >
          <path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16Z" fill="#4F7A34" stroke="#0E0D12" strokeWidth="1.6" />
          <path d="M5 19 16 8" stroke="#0E0D12" strokeWidth="1.2" />
        </svg>
      ))}
    </>
  );
}
