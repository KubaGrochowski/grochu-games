import type { CSSProperties, ReactNode } from 'react';
import { FREE_SLOTS, RARITY_LABELS, SLOT_LABELS, type Item, type Slot } from '@grochu/shared';
import { CheckIcon } from './icons';
import { sfx } from '../lib/sfx';

interface Props {
  item: Item;
  art?: ReactNode;
  onClick?: () => void;
  /** Założony (szafa). */
  equipped?: boolean;
  /** Niezdobyty — tajemnica: sam kształt, „???” i kłódka. */
  locked?: boolean;
  /** Stuknięty (niezdobyty). */
  selected?: boolean;
}

/** Sam kształt nic tu nie mówi (zawsze groszek) — dokładamy znak zapytania. */
const NO_SHAPE: Slot[] = ['skin', 'emote'];

const ORBIT_FLIES = [0, 72, 144, 216, 288];

/** Ciemna karta przedmiotu z ramką i poświatą w kolorze rzadkości; legendarne mają krążące świetliki. */
export function ItemCard({ item, art, onClick, equipped, locked, selected }: Props) {
  return (
    <button
      type="button"
      className={`item-card item-card--${item.rarity} ${equipped ? 'is-equipped' : ''} ${locked ? 'is-locked' : ''} ${selected ? 'is-selected' : ''}`}
      aria-pressed={equipped}
      onClick={() => {
        sfx.play('pop');
        onClick?.();
      }}
    >
      <span className="item-card__slot">{SLOT_LABELS[item.slot]}</span>
      <span className="item-card__art">
        {art}
        {locked && NO_SHAPE.includes(item.slot) && <span className="item-card__mystery t-display">?</span>}
        {item.rarity === 'legendary' && (
          <span className="orbit" aria-hidden="true">
            {ORBIT_FLIES.map((deg, i) => (
              <span
                key={deg}
                className="orbit__fly"
                style={{ '--start': `${deg}deg`, '--r': `${48 + (i % 2) * 6}px`, animationDuration: `${4.5 + i * 0.4}s` } as CSSProperties}
              />
            ))}
          </span>
        )}
      </span>
      <span className="item-card__name">{locked ? '???' : item.name}</span>
      <span className="item-card__rarity">{FREE_SLOTS.includes(item.slot) ? 'Darmowe' : RARITY_LABELS[item.rarity]}</span>
      {equipped && (
        <span className="item-card__check">
          <CheckIcon size={14} />
        </span>
      )}
      {locked && (
        <span className="item-card__lock" role="img" aria-label="Niezdobyty">
          <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M4 6V4.5a3 3 0 0 1 6 0V6" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <rect x="2.5" y="6" width="9" height="6.5" rx="1.6" fill="currentColor" />
          </svg>
        </span>
      )}
    </button>
  );
}
