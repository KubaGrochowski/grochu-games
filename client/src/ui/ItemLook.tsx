import { EYE_COLORS, type Item } from '@grochu/shared';
import { Pea } from '../pea/Pea';
import { equippedEmote } from '../pea/emote';
import { ItemArt } from './ItemArt';

/** Para oczu w danym kolorze — z bliska, bo na całym groszku koloru prawie nie widać. */
function EyePair({ color, size }: { color: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {[19, 45].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="32" rx="10.5" ry="15.5" fill={color} stroke="#0E0D12" strokeWidth="3" />
          <ellipse cx={x} cy="33" rx="5" ry="7.6" fill="#0E0D12" />
          <circle cx={x - 3} cy="26" r="2.6" fill="#fff" />
        </g>
      ))}
    </svg>
  );
}

/** Obrazek dowolnego przedmiotu: skin i mina na groszku, dodatek jako sama grafika. */
export function ItemLook({ item, size, live }: { item: Item; size: number; live?: boolean }) {
  if (item.slot === 'skin') return <Pea size={size} idle={false} blink={false} look={{ skin: item.id }} />;
  if (item.slot === 'emote') return <Pea size={size} idle={false} blink={false} emote={equippedEmote({ emote: item.id })} />;
  if (item.slot === 'eyes') return <EyePair color={EYE_COLORS[item.id]} size={size} />;
  return <ItemArt id={item.id} size={size} live={live} />;
}
