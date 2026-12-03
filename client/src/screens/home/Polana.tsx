import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'motion/react';
import { BattleButton } from '../../ui/BattleButton';
import { sfx } from '../../lib/sfx';
import { BattlePicker, useFriendRows } from './BattlePicker';
import { Mascot } from './Mascot';
import { PlayerCard } from './PlayerCard';
import { useBattle } from '../../battle/useBattle';
import { InviteWait } from '../../battle/InviteWait';

interface Props {
  /** Ta strona jest teraz na ekranie. */
  active: boolean;
  show: (t: string) => void;
  goTo: (page: 'znajomi') => void;
}

/** Strona „Bitwa”: Twój wkurzony groszek i BATTLE. Znajomych wybiera się w okienku po kliknięciu. */
export function Polana({ active, show, goTo }: Props) {
  const rows = useFriendRows();
  const battle = useBattle();
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [card, setCard] = useState<string | null>(null);
  const [rageKey, setRageKey] = useState(0);

  // wyzwanie bez odzewu — wróć do przycisku BATTLE
  const cancelled = battle.battle?.status === 'cancelled' && battle.battle.hostId === battle.me?.id;
  useEffect(() => {
    if (!cancelled) return;
    sfx.play('thud');
    show('Nikt nie przyjął wyzwania — spróbuj za chwilę');
    battle.dismiss();
  }, [cancelled, battle, show]);

  // kto zszedł z „online”, wypada z wybranych
  useEffect(() => {
    setSelected((s) => {
      const next = s.filter((id) => rows.find((r) => r.id === id)?.status === 'online');
      return next.length === s.length ? s : next;
    });
  }, [rows]);

  const close = useCallback(() => {
    setPicking(false);
    setCard(null);
  }, []);

  // inna strona (np. „wstecz” w telefonie), wysłane albo przychodzące wyzwanie — okienko znika
  const busy = battle.hosting || battle.incoming;
  useEffect(() => {
    if (!active || busy) close();
  }, [active, busy, close]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? s : [...s, id]));

  const cardFriend = card ? rows.find((r) => r.id === card) : undefined;

  return (
    <div className="polana">
      <Mascot rageKey={rageKey} />
      {battle.hosting ? (
        <InviteWait show={show} />
      ) : (
        <BattleButton
          onPress={() => {
            setRageKey((k) => k + 1);
            setPicking(true);
          }}
        />
      )}

      {/* portal: przesuwany pasek stron „łapie” position: fixed */}
      {createPortal(
        <>
          <AnimatePresence>
            {picking && (
              <BattlePicker
                rows={rows}
                selected={selected}
                onToggle={toggle}
                onCard={setCard}
                covered={!!cardFriend}
                onSend={async () => {
                  const names = selected.map((id) => rows.find((r) => r.id === id)?.nick).filter(Boolean);
                  await battle.invite(selected);
                  close();
                  setSelected([]);
                  show(`Wyzwanie wysłane: ${names.join(', ')}`);
                }}
                onBot={(level) => {
                  sfx.play('ding');
                  close();
                  battle.playBot(level);
                }}
                onManage={() => {
                  close();
                  goTo('znajomi');
                }}
                onClose={close}
              />
            )}
          </AnimatePresence>
          <AnimatePresence>
            {cardFriend && (
              <PlayerCard
                friend={cardFriend}
                selected={selected.includes(cardFriend.id)}
                onClose={() => setCard(null)}
                onChallenge={() => {
                  if (!selected.includes(cardFriend.id)) toggle(cardFriend.id);
                  setCard(null);
                }}
              />
            )}
          </AnimatePresence>
        </>,
        document.body,
      )}
    </div>
  );
}
