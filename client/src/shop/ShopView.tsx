import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  CRATES,
  DUPLICATE_REFUND,
  RARITIES,
  REWARD_CRATE,
  SHOP_REFRESH_HOUR,
  formatCountdown,
  formatDay,
  nextRefresh,
  warsaw,
  type CrateId,
  type Reward,
} from '@grochu/shared';
import { Button } from '../ui/Button';
import { Panel } from '../ui/Panel';
import { ClockIcon } from '../ui/icons';
import { ParticleLayer, type ParticleLayerHandle } from '../fx/ParticleLayer';
import { useReducedMotion } from '../lib/motion';
import { sfx } from '../lib/sfx';
import { CratePanel } from './CratePanel';
import { GiftCalendar, RewardIcon } from './GiftCalendar';
import type { Shop } from './useShop';
import '../crates/crates.css';
import './shop.css';

/** Data i odliczanie. Osobno, bo tylko to przerysowuje się co sekundę. */
function ShopClock({ now, active }: { now: () => number; active: boolean }) {
  const [t, setT] = useState(now);
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const tick = () => {
      const n = now();
      setT(n);
      id = window.setTimeout(tick, 1005 - (n % 1000));
    };
    tick();
    return () => window.clearTimeout(id);
  }, [now, active]);
  return (
    <header className="shop__head">
      <h1 className="shop__date t-display t-on-dark">{formatDay(warsaw(t).date)}</h1>
      <p className="shop__refresh">
        <ClockIcon size={18} />
        <span>
          Sklep odświeża się o {SHOP_REFRESH_HOUR}:00 <b className="num">za {formatCountdown(nextRefresh(t) - t)}</b>
        </span>
      </p>
    </header>
  );
}

interface Fly {
  key: string;
  reward: Reward;
  x: number;
  y: number;
  dx: number;
  dy: number;
  side: number;
  delay: number;
}

interface Props {
  state: Shop;
  now: () => number;
  balance: number;
  /** Strona jest na ekranie. */
  active: boolean;
  onOpen: (crate: CrateId) => void;
  show: (text: string) => void;
  /** Licznik Świetlików — tam lecą nagrody. */
  coins: () => Element | null | undefined;
}

/** Ekran Sklep: data, odliczanie do 18:00, kalendarz prezentów, skrzynki. */
export function ShopView({ state, now, balance, active, onOpen, show, coins }: Props) {
  const { shop, busy, error, refreshed } = state;
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const fx = useRef<ParticleLayerHandle>(null);
  const [flies, setFlies] = useState<Fly[]>([]);
  const [flash, setFlash] = useState(0);
  const gift = shop?.gifts.find((g) => g.date === shop.today);

  // ekran zniknął, zanim nagroda doleciała (zaczęła się bitwa) → dolicz od razu
  const land = useRef<() => void>();
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      land.current?.();
    },
    [],
  );
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  // 18:00 → rozbłysk i świetliki
  useEffect(() => {
    if (!refreshed || !active) return;
    sfx.play('reveal');
    if (reduced) return;
    setFlash(refreshed);
    for (let i = 0; i < 5; i++)
      later(() => fx.current?.burst(innerWidth * (0.15 + i * 0.175), innerHeight * (i % 2 ? 0.35 : 0.6), { count: 18, speed: 4.5, life: 1400, spread: 30 }), i * 90);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshed]);

  const claim = async () => {
    if (!gift || busy) return;
    let got: Awaited<ReturnType<Shop['claim']>>;
    try {
      got = await state.claim(gift.date);
    } catch (e) {
      show((e as Error).message);
      return;
    }
    land.current = got.land;
    sfx.play('reveal');
    const tile = root.current?.querySelector('[data-today]');
    if (reduced || !tile) return got.land();

    const target = (r: Reward) => {
      const crate = REWARD_CRATE[r.type];
      return crate ? root.current?.querySelector(`[data-crate="${crate}"]`) : coins();
    };
    const a = tile.getBoundingClientRect();
    fx.current?.burst(a.left + a.width / 2, a.top + a.height / 2, { count: 30, speed: 5, life: 1200, spread: 20 });
    // licznik strąków może być pod dolnym paskiem — podjedź do niego, zanim nagroda wyleci
    const pod = got.rewards.filter((r) => REWARD_CRATE[r.type]).map(target)[0];
    const page = root.current?.parentElement;
    const hidden = pod && page ? pod.getBoundingClientRect().bottom + 16 - page.getBoundingClientRect().bottom : 0;
    if (hidden > 0) page?.scrollBy({ top: hidden, behavior: 'smooth' });

    later(() => {
      const from = tile.getBoundingClientRect();
      const x = from.left + from.width / 2;
      const y = from.top + from.height / 2;
      setFlies(
        got.rewards.flatMap((reward, k) => {
          const to = target(reward)?.getBoundingClientRect();
          if (!to) return [];
          const n = REWARD_CRATE[reward.type] ? Math.min(reward.amount, 5) : 10;
          return Array.from({ length: n }, (_, i) => ({
            key: `${k}-${i}`,
            reward,
            x,
            y,
            dx: to.left + to.width / 2 - x,
            dy: to.top + to.height / 2 - y,
            side: n > 1 ? (i / (n - 1) - 0.5) * 120 : 0,
            delay: i * 0.05,
          }));
        }),
      );
      sfx.play('sparkle');
      later(() => {
        sfx.play('ding');
        got.land();
      }, 950);
      later(() => setFlies([]), 1600);
    }, hidden > 0 ? 500 : 200);
  };

  const buy = async (id: CrateId, price: number) => {
    if (balance < price) return show(`Brakuje Ci ${price - balance} Świetlików — zdobędziesz je, wygrywając bitwy.`);
    try {
      await state.buy(id);
      sfx.play('ding');
    } catch (e) {
      show((e as Error).message);
    }
  };

  return (
    <div className="shop" ref={root}>
      <ShopClock now={now} active={active} />

      {!shop ? (
        <section className="crates__info" aria-live="polite">
          <p>{error ?? 'Otwieramy sklep…'}</p>
          {error && (
            <Button size="sm" className="shop__retry" onClick={() => void state.reload()}>
              Spróbuj ponownie
            </Button>
          )}
        </section>
      ) : (
        <div key={flash} className={`shop__body ${flash ? 'is-fresh' : ''}`}>
          <Panel title="Kalendarz prezentów" pop={false} className="shop__calendar">
            {shop.gifts.length > 0 && <GiftCalendar gifts={shop.gifts} today={shop.today} active={active} />}
            {gift?.state === 'today' ? (
              <Button size="lg" block disabled={busy} onClick={() => void claim()}>
                Odbierz
              </Button>
            ) : (
              <p className="shop__note">
                {gift ? 'Odebrane!' : 'Dziś bez prezentu.'}
                {shop.gifts.some((g) => g.state === 'future') && ' Wróć po następny.'}
              </p>
            )}
          </Panel>

          {shop.offers.map((o) =>
            o.type === 'crate' && CRATES[o.id] ? (
              <CratePanel
                key={o.id}
                id={o.id}
                price={o.price}
                count={shop.crates[o.id] ?? 0}
                balance={balance}
                busy={busy}
                onOpen={() => (shop.crates[o.id] ? onOpen(o.id) : show('Nie masz tego strąka — kup go albo odbierz z kalendarza.'))}
                onBuy={() => void buy(o.id, o.price)}
              />
            ) : null,
          )}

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
        </div>
      )}

      {active &&
        createPortal(
          <div className="shopfx" aria-hidden="true">
            {flash > 0 && <i key={flash} className="shopfx__flash" />}
            <ParticleLayer ref={fx} />
            {flies.map((f) => (
              <motion.span
                key={f.key}
                className="shopfx__fly"
                style={{ left: f.x, top: f.y }}
                initial={{ x: 0, y: 0, opacity: 0, scale: 0.6 }}
                animate={{ x: [0, f.side, f.dx], y: [0, -70, f.dy], opacity: [0, 1, 1], scale: [0.6, 1.2, 0.6] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, delay: f.delay, times: [0, 0.35, 1], ease: 'easeInOut' }}
              >
                <RewardIcon reward={f.reward} size={34} />
              </motion.span>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
