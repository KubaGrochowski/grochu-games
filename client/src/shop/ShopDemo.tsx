import { useMemo, useRef, useState } from 'react';
import { warsaw, warsawMs } from '@grochu/shared';
import { authErrorMessage } from '../auth/useAuth';
import { Button } from '../ui/Button';
import { ResourceCounter } from '../ui/ResourceCounter';
import { FireflyIcon } from '../ui/icons';
import { FakeShop } from './fakeShop';
import { ShopView } from './ShopView';
import { useShop, type ShopCall } from './useShop';

const two = (n: number) => String(n).padStart(2, '0');

function Demo({ from, show }: { from: number; show: (t: string) => void }) {
  const env = useMemo(() => {
    const t0 = Date.now();
    const now = () => from + Date.now() - t0;
    const fake = new FakeShop(now, { swietliki: 500 });
    const call: ShopCall = async <T,>(fn: string, args?: Record<string, unknown>) => {
      try {
        return fake.call(fn, args) as T;
      } catch (e) {
        throw new Error(authErrorMessage(e));
      }
    };
    return { now, fake, call };
  }, [from]);
  const [balance, setBalance] = useState(500);
  const coins = useRef<HTMLDivElement>(null);
  const state = useShop(env.call, env.now, setBalance);
  return (
    <>
      <div className="shopdemo__bar" ref={coins}>
        <ResourceCounter icon={<FireflyIcon size={30} />} value={balance} label="Świetliki" />
      </div>
      <ShopView
        state={state}
        now={env.now}
        balance={balance}
        active
        show={show}
        coins={() => coins.current?.firstElementChild}
        onOpen={(id) => {
          state.setCrates(env.fake.takeCrate(id));
          show('W grze otwiera się tu strąk.');
        }}
      />
    </>
  );
}

/** Katalog: Sklep na udawanych danych, z dowolną datą i godziną (czas polski, płynie dalej). */
export function ShopDemo({ show }: { show: (t: string) => void }) {
  const [run, setRun] = useState(() => ({ from: Date.now(), n: 0 }));
  const set = (from: number) => setRun((r) => ({ from, n: r.n + 1 }));
  const w = warsaw(run.from);
  return (
    <div className="shopdemo">
      <div className="shopdemo__bar">
        <input
          type="datetime-local"
          aria-label="Data i godzina"
          value={`${w.date}T${two(w.h)}:${two(w.m)}`}
          onChange={(e) => {
            const [d, t] = e.target.value.split('T');
            if (d && t) set(warsawMs(d, +t.slice(0, 2), +t.slice(3, 5)));
          }}
        />
        <Button size="sm" variant="light" onClick={() => set(warsawMs(w.date, 17, 59, 50))}>
          10 s do 18:00
        </Button>
        <Button size="sm" variant="light" onClick={() => set(warsawMs(w.date, 23, 59, 50))}>
          10 s do północy
        </Button>
        <Button size="sm" variant="light" onClick={() => set(Date.now())}>
          Teraz
        </Button>
      </div>
      <Demo key={run.n} from={run.from} show={show} />
    </div>
  );
}
