import { useEffect, useRef } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { CRATES, RARITIES, RARITY_LABELS, type CrateId } from '@grochu/shared';
import { Button } from '../ui/Button';
import { FireflyIcon } from '../ui/icons';
import { CrateArt } from '../crates/CrateArt';
import { useReducedMotion } from '../lib/motion';

interface Props {
  id: CrateId;
  price: number;
  count: number;
  balance: number;
  busy: boolean;
  onOpen: () => void;
  onBuy: () => void;
}

/** Skrzynka w Sklepie: zapas gracza, otwieranie, kupno i jawne szanse. */
export function CratePanel({ id, price, count, balance, busy, onOpen, onBuy }: Props) {
  const c = CRATES[id];
  const reduced = useReducedMotion();
  const jump = useAnimationControls();
  const prev = useRef(count);
  useEffect(() => {
    if (count > prev.current && !reduced) void jump.start({ scale: [1, 1.35, 0.94, 1], transition: { duration: 0.45 } });
    prev.current = count;
  }, [count, jump, reduced]);

  return (
    <section className={`crate ${id === 'złoty_strąk' ? 'crate--gold' : ''}`} aria-label={c.name}>
      <h2 className="crate__name t-display t-on-dark">{c.name}</h2>
      <div className="crate__art">
        <CrateArt crate={id} size={170} light={0.45} />
      </div>
      <motion.p className="crate__count t-display" data-crate={id} animate={jump} aria-live="polite">
        Masz: <span className="num">{count}</span>
      </motion.p>
      <div className="crate__btns">
        <Button variant={count ? 'primary' : 'gray'} aria-disabled={!count} disabled={busy} onClick={onOpen}>
          Otwórz
        </Button>
        <Button
          variant={balance < price ? 'gray' : 'light'}
          aria-disabled={balance < price}
          aria-label={`Kup: ${c.name}, ${price} Świetlików`}
          disabled={busy}
          onClick={onBuy}
        >
          <span className="crate__price">
            Kup za <span className="num">{price}</span>
            <FireflyIcon size={20} />
          </span>
        </Button>
      </div>
      <div className="crate__bar" aria-hidden="true">
        {RARITIES.map((r) => (
          <i key={r} style={{ flexGrow: c.chances[r], background: `var(--r-${r})` }} />
        ))}
      </div>
      <ul className="crate__odds">
        {RARITIES.map((r) => (
          <li key={r}>
            <b className="num" style={{ color: `var(--r-${r})` }}>
              {c.chances[r]}%
            </b>
            {RARITY_LABELS[r]}
          </li>
        ))}
      </ul>
    </section>
  );
}
