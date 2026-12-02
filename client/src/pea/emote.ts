import { ITEMS_BY_ID } from '@grochu/shared';
import type { PeaEmote, PeaLook } from './Pea';

/** Mina założona w Szafie (slot „emote”) jako nazwa miny groszka. */
export function equippedEmote(look: PeaLook | undefined, fallback: PeaEmote = 'calm'): PeaEmote {
  const item = look?.emote ? ITEMS_BY_ID[look.emote] : undefined;
  return item?.slot === 'emote' && item.anim ? (item.anim as PeaEmote) : fallback;
}
