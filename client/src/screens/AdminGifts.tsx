import { useCallback, useEffect, useState } from 'react';
import { REWARD_LABELS, REWARD_MAX, formatDay, formatReward, type Reward, type RewardType } from '@grochu/shared';
import { Button } from '../ui/Button';
import { Panel } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import { RewardIcon } from '../shop/GiftCalendar';
import { rpc } from '../lib/rpc';
import { sfx } from '../lib/sfx';
import '../shop/shop.css';

interface Day {
  date: string;
  rewards: Reward[] | null;
}

const TYPES = (Object.keys(REWARD_LABELS) as RewardType[]).map((id) => ({ id, label: REWARD_LABELS[id] }));

/** Edycja jednego dnia: rodzaj i ilość. */
function DayForm({ day, onSave }: { day: Day; onSave: (rewards: Reward[] | null) => Promise<void> }) {
  const [type, setType] = useState<RewardType>(day.rewards?.[0].type ?? 'swietliki');
  const [amount, setAmount] = useState(String(day.rewards?.[0].amount ?? 100));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const n = Number(amount);
  const ok = /^\d+$/.test(amount) && n >= 1 && n <= REWARD_MAX[type];

  const save = async (rewards: Reward[] | null) => {
    setBusy(true);
    setError(null);
    try {
      await onSave(rewards);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form
      className="adm__form"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok && !busy) void save([{ type, amount: n }]);
      }}
    >
      <Tabs<RewardType>
        label="Rodzaj prezentu"
        tabs={TYPES}
        value={type}
        onChange={(t) => {
          setType(t);
          // 100 Świetlików ma sens, 100 strąków nie
          if ((t === 'swietliki') !== (type === 'swietliki')) setAmount(t === 'swietliki' ? '100' : '1');
        }}
      />
      <label className="adm__amount">
        Ilość
        <input className="input num" inputMode="numeric" value={amount} maxLength={5} onChange={(e) => setAmount(e.target.value.trim())} />
      </label>
      {!ok && <p className="adm__err">Wpisz liczbę od 1 do {REWARD_MAX[type]}.</p>}
      {error && <p className="adm__err">{error}</p>}
      <div className="adm__btns">
        <Button type="submit" disabled={busy || !ok}>
          Zapisz
        </Button>
        {day.rewards && (
          <Button variant="light" disabled={busy} onClick={() => void save(null)}>
            Usuń
          </Button>
        )}
      </div>
    </form>
  );
}

/** Panel admina (`#/admin/prezenty`): prezenty na dziś i 13 następnych dni. Uprawnienia sprawdza baza. */
export function AdminGifts() {
  const [days, setDays] = useState<Day[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDays(await rpc<Day[]>('admin_gifts'));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <div className="adm">
      <div className="adm__in">
        <Button variant="light" size="sm" onClick={() => (location.hash = '#/sklep')}>
          ← Sklep
        </Button>
        <Panel title="Prezenty" pop={false}>
          {error ? (
            <>
              <p className="adm__err">{error}</p>
              <Button size="sm" onClick={() => void load()}>
                Spróbuj ponownie
              </Button>
            </>
          ) : !days ? (
            <p>Wczytuję…</p>
          ) : (
            <ul className="adm__list">
              {days.map((d, i) => (
                <li key={d.date} className={`adm__row ${open === d.date ? 'is-open' : ''}`}>
                  <button type="button" className="adm__day" aria-expanded={open === d.date} onClick={() => setOpen(open === d.date ? null : d.date)}>
                    <span>
                      {formatDay(d.date)}
                      {i === 0 && ' (dziś)'}
                    </span>
                    {d.rewards ? (
                      <span className="adm__gift num">
                        {d.rewards.map((r, k) => (
                          <span key={k} className="adm__gift">
                            <RewardIcon reward={r} size={26} />
                            {formatReward(r)}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="adm__gift adm__gift--none">brak — dodaj</span>
                    )}
                  </button>
                  {open === d.date && (
                    <DayForm
                      day={d}
                      onSave={async (rewards) => {
                        setDays(await rpc<Day[]>('admin_set_gift', { p_date: d.date, p_rewards: rewards }));
                        sfx.play('ding');
                        setOpen(null);
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
