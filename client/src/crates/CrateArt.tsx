import type { CrateId } from '@grochu/shared';
import { Pod } from './Pod';

const FILES = import.meta.glob<string>('../assets/battle/crate_*.png', { eager: true, query: '?url', import: 'default' });
const NAME: Record<CrateId, string> = { strączek: 'crate_basic', złoty_strąk: 'crate_gold' };

/** Zamknięta skrzynka: grafika z `assets/battle/`, a bez niej rysunek SVG. */
export function CrateArt({ crate, size, light = 0 }: { crate: CrateId; size: number; light?: number }) {
  const src = FILES[`../assets/battle/${NAME[crate]}.png`];
  if (!src) return <Pod crate={crate} size={size} light={light} />;
  return <img src={src} width={size} height={size * 0.62} style={{ objectFit: 'contain' }} alt="" draggable={false} />;
}
