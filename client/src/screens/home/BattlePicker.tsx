import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Panel } from '../../ui/Panel';
import { Button } from '../../ui/Button';
import { FriendRow, type FriendRowData } from '../../ui/FriendRow';
import { SwordsIcon } from '../../ui/icons';
import { Pea } from '../../pea/Pea';
import { equippedEmote } from '../../pea/emote';
import { BOTS, BOT_LEVELS } from '../../battle/bot';
import type { BotLevel } from '../../battle/types';
import { useConnections } from '../../social/useConnections';
import { usePresence, type PresenceStatus } from '../../social/usePresence';

const ORDER: Record<PresenceStatus, number> = { online: 0, ingame: 1, offline: 2 };
const MAX_RIVALS = 4;

/** Znajomi połączeni ze statusem obecności, posortowani: online → w grze → offline. */
export function useFriendRows(): FriendRowData[] {
  const { friends } = useConnections();
  const { statusOf } = usePresence();
  return useMemo(
    () =>
      friends
        .map((f) => ({ id: f.id, nick: f.nick, tag: f.tag, look: f.look, status: statusOf(f.id) }))
        .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.nick.localeCompare(b.nick, 'pl')),
    [friends, statusOf],
  );
}

interface Props {
  rows: FriendRowData[];
  selected: string[];
  onToggle: (id: string) => void;
  onCard: (id: string) => void;
  /** Karta gracza leży na wierzchu — Escape zamyka najpierw ją. */
  covered: boolean;
  /** Wysyła wyzwanie; odrzucona obietnica = komunikat pokazany w okienku. */
  onSend: () => Promise<void>;
  /** Trening z botem — rusza od razu. */
  onBot: (level: BotLevel) => void;
  onManage: () => void;
  onClose: () => void;
}

/** Okienko po kliknięciu BATTLE: kto jest aktywny i z kim można zagrać. */
export function BattlePicker({ rows, selected, onToggle, onCard, covered, onSend, onBot, onManage, onClose }: Props) {
  const { loading } = useConnections();
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const active = rows.filter((r) => r.status !== 'offline');

  useEffect(() => {
    if (covered) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [covered, onClose]);

  return (
    <motion.div
      className="pcard-backdrop picker-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Z kim walczysz?"
    >
      <div className="picker" onClick={(e) => e.stopPropagation()}>
        <Panel title="Z kim walczysz?">
          {active.length > 0 ? (
            <>
              <div className="friend-list picker__list">
                {active.map((f) => (
                  <motion.div key={f.id} layout="position" transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
                    <FriendRow
                      friend={f}
                      selected={selected.includes(f.id)}
                      onToggle={(id) => {
                        const full = !selected.includes(id) && selected.length >= MAX_RIVALS;
                        setNote(full ? 'Bitwa to maks. 5 graczy — Ty + 4 znajomych' : null);
                        if (!full) onToggle(id);
                      }}
                      onLongPress={onCard}
                    />
                  </motion.div>
                ))}
              </div>
              <p className={`fpanel__hint ${note ? 'picker__note' : ''}`} role="status">
                {note ?? 'Dotknij — wybierz · przytrzymaj — karta'}
              </p>
            </>
          ) : loading ? (
            <p className="fpanel__empty-text">Ładuję…</p>
          ) : (
            <div className="picker__empty">
              <Pea size={56} idle={false} emote={rows.length ? 'sleep' : 'sad'} />
              <p className="fpanel__empty-text">
                {rows.length ? 'Nikt ze znajomych nie jest teraz online.' : 'Nie masz jeszcze znajomych.'}
              </p>
            </div>
          )}
          <section className="picker__bots" aria-label="Gra z botem">
            <h3 className="picker__bots-title t-display">Albo zagraj z botem</h3>
            <div className="picker__levels">
              {BOT_LEVELS.map((id) => (
                <button key={id} type="button" className="picker__bot" onClick={() => onBot(id)}>
                  <Pea size={34} idle={false} look={BOTS[id].look} emote={equippedEmote(BOTS[id].look)} />
                  <span>{BOTS[id].label}</span>
                </button>
              ))}
            </div>
            <p className="fpanel__hint">Bez rankingu i bez Świetlików</p>
          </section>
          <div className="pcard__actions picker__actions">
            <Button variant="light" onClick={onClose}>
              Zamknij
            </Button>
            {active.length > 0 || loading ? (
              <Button
                icon={<SwordsIcon size={20} />}
                disabled={!selected.length || sending}
                onClick={() => {
                  setSending(true);
                  setNote(null);
                  onSend()
                    .catch((e: Error) => setNote(e.message))
                    .finally(() => setSending(false));
                }}
              >
                {selected.length ? `Wyzwij (${selected.length})` : 'Wyzwij'}
              </Button>
            ) : (
              <Button onClick={onManage}>{rows.length ? 'Znajomi' : 'Dodaj'}</Button>
            )}
          </div>
        </Panel>
      </div>
    </motion.div>
  );
}
