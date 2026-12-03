import { useEffect, useLayoutEffect, useRef } from 'react';
import { REWARD_CRATE, REWARD_LABELS, formatDay, formatReward, shortWeekday, type Gift, type GiftState, type Reward } from '@grochu/shared';
import { CrateArt } from '../crates/CrateArt';
import { CheckIcon, FireflyIcon, LockIcon } from '../ui/icons';

const STATE_TEXT: Record<GiftState, string> = { today: 'do odebrania', claimed: 'odebrany', missed: 'przepadł', future: 'wkrótce' };

export function RewardIcon({ reward, size }: { reward: Reward; size: number }) {
  const crate = REWARD_CRATE[reward.type];
  return crate ? <CrateArt crate={crate} size={size * 1.4} light={0.3} /> : <FireflyIcon size={size} />;
}

/** Pasek dni z prezentami, wyśrodkowany na dzisiaj. */
export function GiftCalendar({ gifts, today, active }: { gifts: Gift[]; today: string; active: boolean }) {
  const strip = useRef<HTMLUListElement>(null);
  // dziś, a gdy nie ma prezentu — najbliższy dzień
  const center = (gifts.find((g) => g.date >= today) ?? gifts[gifts.length - 1])?.date;

  useLayoutEffect(() => {
    const el = strip.current;
    const tile = el?.querySelector<HTMLElement>('[data-center]');
    if (el && tile) el.scrollLeft = tile.offsetLeft - (el.clientWidth - tile.offsetWidth) / 2;
  }, [center, active]);

  // Pasek przewija się sam, ale strona pod spodem też jest przesuwana palcem (Motion, natywne zdarzenia),
  // więc dotknięcie nie może do niej dojść. Myszą przeciąga się tak samo.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    let from: { x: number; left: number } | null = null;
    const down = (e: PointerEvent) => {
      e.stopPropagation();
      if (e.pointerType === 'mouse') from = { x: e.clientX, left: el.scrollLeft };
    };
    const move = (e: PointerEvent) => {
      if (from) el.scrollLeft = from.left - (e.clientX - from.x);
    };
    const up = () => {
      from = null;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, []);

  return (
    <ul className="gifts" ref={strip} tabIndex={0} aria-label="Prezenty na kolejne dni">
      {gifts.map((g) => (
        <li
          key={g.date}
          className={`gift gift--${g.state}`}
          data-center={g.date === center ? '' : undefined}
          data-today={g.date === today ? '' : undefined}
          aria-label={`${formatDay(g.date)}: ${g.rewards.map((r) => `${REWARD_LABELS[r.type]} ${formatReward(r)}`).join(', ')} — ${STATE_TEXT[g.state]}`}
        >
          <span className="gift__day">
            {shortWeekday(g.date)} <b className="num">{+g.date.slice(8)}</b>
          </span>
          {g.rewards.map((r, i) => (
            <span key={i} className="gift__reward">
              <RewardIcon reward={r} size={g.date === today ? 46 : 36} />
              <b className="num t-display">{formatReward(r)}</b>
            </span>
          ))}
          {g.state === 'claimed' && (
            <span className="gift__mark gift__mark--ok">
              <CheckIcon size={18} />
            </span>
          )}
          {g.state === 'future' && (
            <span className="gift__mark">
              <LockIcon size={14} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
