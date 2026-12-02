import { useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { CRATES, DUPLICATE_REFUND, RARITIES, RARITY_LABELS, type Crate, type CrateId } from '@grochu/shared';
import { Button } from '../../ui/Button';
import { FireflyIcon } from '../../ui/icons';
import { Pod } from '../../crates/Pod';
import { CrateOpening } from '../../crates/CrateOpening';
import { useAuth } from '../../auth/useAuth';
import '../../crates/crates.css';

/** Skrzynki (spec 1.7): strączek za Świetliki i jawne szanse. */
export function Skrzynki({ show }: { show: (t: string) => void }) {
  const { profile } = useAuth();
  const [opening, setOpening] = useState<{ crate: CrateId; n: number } | null>(null);
  // numer nigdy się nie powtarza — inaczej AnimatePresence wskrzesi zamykaną właśnie skrzynkę
  const count = useRef(0);
  const start = (crate: CrateId) => setOpening({ crate, n: ++count.current });
  const balance = profile?.swietliki ?? 0;

  const open = (c: Crate) => {
    if (balance < c.price) show(`Brakuje Ci ${c.price - balance} Świetlików — zdobędziesz je, wygrywając bitwy.`);
    else start(c.id);
  };

  return (
    <div className="crates">
      {Object.values(CRATES).map((c) => (
        <section key={c.id} className="crate" aria-label={c.name}>
          <div className="crate__main">
            <Pod crate={c.id} size={128} light={0.45} />
            <div className="crate__buy">
              <h2 className="crate__name t-display t-on-dark">{c.name}</h2>
              <Button
                variant={balance < c.price ? 'gray' : 'primary'}
                icon={<FireflyIcon size={22} />}
                aria-label={`Otwórz: ${c.name}, ${c.price} Świetlików`}
                onClick={() => open(c)}
              >
                <span className="num">{c.price}</span>
              </Button>
            </div>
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
      ))}

      <section className="crates__info">
        <p className="crates__dup">
          <span>Duplikat wraca jako Świetliki:</span>
          {RARITIES.map((r) => (
            <b key={r} className="num" style={{ color: `var(--r-${r})` }}>
              {DUPLICATE_REFUND[r]}
            </b>
          ))}
        </p>
      </section>

      <AnimatePresence>
        {opening && (
          <CrateOpening
            key={opening.n}
            crate={opening.crate}
            onClose={() => setOpening(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
