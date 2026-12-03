import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import type { CrateId } from '@grochu/shared';
import { useAuth } from '../../auth/useAuth';
import { serverNow } from '../../battle/clock';
import { CrateOpening } from '../../crates/CrateOpening';
import { ShopView } from '../../shop/ShopView';
import type { Shop } from '../../shop/useShop';

const coins = () => document.querySelector('.home__top .counter');

/** Zakładka Sklep: kalendarz prezentów i skrzynki. */
export function Sklep({ state, active, show }: { state: Shop; active: boolean; show: (t: string) => void }) {
  const { profile } = useAuth();
  const [opening, setOpening] = useState<{ crate: CrateId; n: number } | null>(null);
  // numer nigdy się nie powtarza — inaczej AnimatePresence wskrzesi zamykaną właśnie skrzynkę
  const count = useRef(0);
  const { setHold } = state;
  useEffect(() => {
    if (!opening) return;
    setHold(true);
    return () => setHold(false);
  }, [opening, setHold]);

  return (
    <>
      <ShopView
        state={state}
        now={serverNow}
        balance={profile?.swietliki ?? 0}
        active={active}
        show={show}
        coins={coins}
        onOpen={(crate) => setOpening({ crate, n: ++count.current })}
      />
      <AnimatePresence>
        {opening && <CrateOpening key={opening.n} crate={opening.crate} onCrates={state.setCrates} onClose={() => setOpening(null)} />}
      </AnimatePresence>
    </>
  );
}
